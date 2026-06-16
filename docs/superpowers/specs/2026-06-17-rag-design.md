# RAG (Retrieval-Augmented Generation) Design

**Date:** 2026-06-17
**Status:** Draft

## Overview

Add RAG to the chat pipeline so assistants can answer questions based on uploaded PDF documents. Documents belong to an organization and can be shared across multiple assistants via a join table. File storage, embeddings, and vector search are all abstracted behind provider interfaces for global scalability.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                  Chat Pipeline (existing)                 │
│                                                          │
│  POST /conversations/:id/messages                        │
│       │                                                  │
│       ▼                                                  │
│  FirewallService.validate()                               │
│       │                                                  │
│       ▼                                                  │
│  RagService.retrieve(userMessage, assistantId)  ← NEW    │
│       │                                                  │
│       ▼                                                  │
│  Build AiRequest (inject retrieved chunks into prompt)    │
│       │                                                  │
│       ▼                                                  │
│  AiService.chat()                                         │
│       │                                                  │
│       ▼                                                  │
│  Persist & respond                                       │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                   Document Ingestion                      │
│                                                          │
│  POST /documents (multipart, JWT-guarded)                 │
│       │                                                  │
│       ▼                                                  │
│  StorageProvider.save(filename, buffer)   → storageKey    │
│       │                                                  │
│       ▼                                                  │
│  PdfParserService.parse(buffer)          → plain text     │
│       │                                                  │
│       ▼                                                  │
│  ChunkerService.chunk(text, 800, 150)    → string[]       │
│       │                                                  │
│       ▼                                                  │
│  EmbeddingProvider.embed(chunks)         → number[][]     │
│       │                                                  │
│       ▼                                                  │
│  VectorSearchService.store(chunks, embeddings, docId)     │
│       │                                                  │
│       ▼                                                  │
│  Document status → READY                                  │
└─────────────────────────────────────────────────────────┘
```

## Data Model

### Prisma additions

```prisma
enum DocStatus {
  PROCESSING
  READY
  FAILED
}

model Document {
  id             String   @id @default(uuid())
  organizationId String
  uploadedById   String
  filename       String
  storageKey     String
  mimeType       String    @default("application/pdf")
  status         DocStatus @default(PROCESSING)
  chunkCount     Int       @default(0)
  createdAt      DateTime  @default(now())

  organization   Organization       @relation(fields: [organizationId], references: [id])
  uploadedBy     User               @relation(fields: [uploadedById], references: [id])
  chunks         DocumentChunk[]
  assignments    DocumentAssistant[]

  @@index([organizationId])
}

model DocumentChunk {
  id         String   @id @default(uuid())
  documentId String
  content    String
  embedding  Unsupported("vector(768)")
  chunkIndex Int

  document Document @relation(fields: [documentId], references: [id], onDelete: Cascade)
}

model DocumentAssistant {
  documentId  String
  assistantId String

  document   Document   @relation(fields: [documentId], references: [id], onDelete: Cascade)
  assistant  Assistant  @relation(fields: [assistantId], references: [id], onDelete: Cascade)

  @@id([documentId, assistantId])
}
```

### Key decisions
- **DocumentAssistant join table** — documents can be shared across assistants within an org. Foundation for "knowledge base per org" global product pattern.
- **vector(768)** — Gemini `text-embedding-004` outputs 768 dimensions
- **Cascade delete** — deleting a document removes its chunks and assignments automatically
- **No embedding index in MVP** — pgvector IVFFlat index can be added in a later migration when volume demands it

## Document Ingestion (DocumentsModule)

### API Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | /documents | JWT | Upload PDF (multipart) |
| GET | /documents | JWT | List org's documents |
| GET | /documents/:id | JWT | Get doc status/details |
| DELETE | /documents/:id | JWT | Delete doc + chunks |
| POST | /documents/:id/assign | JWT | Assign doc to assistant |
| POST | /documents/:id/unassign | JWT | Remove doc from assistant |

### Ingestion Flow (async, in-process for MVP)

1. **POST /documents** receives multipart with `file`
2. Controller saves file via `StorageProvider.save()` → `storageKey`
3. Controller creates `Document` row with `status: PROCESSING`
4. Returns `{ id, status: "PROCESSING" }` immediately
5. Client assigns document to assistant(s) via `POST /documents/:id/assign` (separate call, can happen before or after processing completes)
5. Background processing:
   - `PdfParserService.parse(buffer)` → plain text
   - `ChunkerService.chunk(text, 800, 150)` → string[]
   - `EmbeddingProvider.embed(chunks)` → number[][]
   - `VectorSearchService.store(chunks, embeddings, docId)` → inserts DocumentChunk rows
   - Update `Document`: `status: READY, chunkCount: N`
   - If any step fails: `status: FAILED`
6. Client polls `GET /documents/:id` until `status === "READY"`

### Chunking strategy

- Target size: 800 characters per chunk
- Overlap: 150 characters between consecutive chunks
- Split on word boundaries (last space before limit)
- If a chunk has < 100 chars (tail end), merge with previous chunk
- All configurable via `ChunkerService` constructor options

### Providers

**StorageProvider interface:**
```typescript
interface StorageProvider {
  save(filename: string, buffer: Buffer): Promise<string>;  // returns storageKey
  delete(storageKey: string): Promise<void>;
  getUrl(storageKey: string): Promise<string>;
}
```
- **LocalStorageProvider (MVP):** writes to `./uploads/{orgId}/{uuid}-{filename}`
- **Future:** S3StorageProvider, CloudflareR2StorageProvider

**EmbeddingProvider interface:**
```typescript
interface EmbeddingProvider {
  embed(texts: string[]): Promise<number[][]>;
  readonly dimensions: number;
}
```
- **GeminiEmbeddingProvider:** uses `models/text-embedding-004` via `@google/genai` SDK (already installed). 768-dim output.

## Retrieval Pipeline (RagModule)

### RagService.retrieve()

```typescript
async retrieve(query: string, assistantId: string): Promise<RetrievedChunk[]>
```

1. **Embed query** via `EmbeddingProvider.embed([query])`
2. **Vector search** via `VectorSearchService.search(embedding, assistantId, topK)`

   ```sql
   SELECT dc.content, dc.documentId,
          1 - (dc.embedding <=> $queryEmbedding) AS similarity
   FROM "DocumentChunk" dc
   JOIN "Document" d ON d.id = dc.documentId
   WHERE d."organizationId" = (
     SELECT a."organizationId" FROM "Assistant" a WHERE a.id = $assistantId
   )
   AND dc."documentId" IN (
     SELECT da."documentId" FROM "DocumentAssistant" da
     WHERE da."assistantId" = $assistantId
   )
   ORDER BY similarity DESC
   LIMIT 5
   ```

3. **Filter by threshold**: skip chunks with `similarity < 0.5`
4. **Return** top chunks sorted by similarity descending

### Context Injection (in ConversationsController)

After firewall passes, before building AiRequest:

```typescript
const relevantDocs = await this.ragService.retrieve(dto.content, conversation.assistantId);

const systemPrompt = conversation.assistant.systemPrompt
  ? conversation.assistant.systemPrompt +
    (relevantDocs.length
      ? '\n\n--- RELEVANT DOCUMENTS ---\n' + relevantDocs.map(c => c.content).join('\n\n---\n\n')
      : '')
  : undefined;
```

If no relevant chunks (empty array), systemPrompt stays unchanged.

### Behavior

- **No relevant documents found** → LLM gets original system prompt, answers from its own knowledge
- **Documents exist but irrelevant** → similarity filter prevents noise injection
- **No documents assigned to assistant** → query returns empty, pipeline unchanged

## File Layout

```
src/modules/
├── documents/
│   ├── documents.module.ts
│   ├── documents.controller.ts
│   ├── documents.controller.spec.ts
│   ├── documents.service.ts
│   ├── documents.service.spec.ts
│   ├── dto/
│   │   ├── upload-document.dto.ts
│   │   ├── assign-document.dto.ts
│   │   └── document-query.dto.ts
│   └── providers/
│       ├── storage-provider.interface.ts
│       ├── local-storage.provider.ts
│       ├── pdf-parser.service.ts
│       ├── chunker.service.ts
│       └── chunker.service.spec.ts
├── rag/
│   ├── rag.module.ts
│   ├── rag.service.ts
│   ├── rag.service.spec.ts
│   └── providers/
│       ├── embedding-provider.interface.ts
│       ├── gemini-embedding.provider.ts
│       └── vector-search.service.ts
```

## Module Dependencies

```
AppModule
├── DocumentsModule
│   └── DatabaseModule (PrismaService)
├── RagModule
│   └── DatabaseModule (PrismaService)
└── ConversationsModule (existing)
    └── RagModule (RagService)
```

- `DocumentsModule` is independent — only depends on `DatabaseModule`
- `RagModule` is independent — only depends on `DatabaseModule`
- `ConversationsModule` imports `RagModule` for retrieval at chat time
- No circular dependencies

## Migration Steps

1. `CREATE EXTENSION vector;` (requires superuser)
2. Prisma migration: create Document, DocumentChunk, DocumentAssistant tables
3. Seed default chunks for testing

## Error Handling

| Scenario | Behavior |
|----------|----------|
| PDF parsing fails | Document status → FAILED, storage cleaned up |
| Embedding API down | Document status → FAILED, retry via re-upload |
| Storage write fails | Document status → FAILED |
| Query embedding fails | RagService returns empty, pipeline continues without RAG |
| pgvector query fails | RagService returns empty, pipeline continues without RAG |
| Invalid file type | Rejected at controller with 400 |
| File too large | Rejected with configurable limit (default 20MB) |

## Security

- All document endpoints are JWT-guarded
- Multi-tenant isolation: every query scoped to `organizationId`
- Document assignment requires `document:manage` permission (new permission key)
- Document listing only shows org's own documents
- File upload type is validated (only PDF allowed in MVP, extensible via mimeType check)
- File size limited at NestJS multipart config level

## Testing Strategy

| Unit | Files | Approach |
|------|-------|----------|
| ChunkerService | chunker.service.spec.ts | Pure function tests: exact splits, overlap, tail merging |
| DocumentsService | documents.service.spec.ts | Mock all providers, test orchestration logic |
| RagService | rag.service.spec.ts | Mock embedding + vector search, test threshold/sorting |
| DocumentsController | documents.controller.spec.ts | Mock service, test HTTP mapping |
| VectorSearchService | (in spec) | Test raw pgvector query construction |

## Future Considerations

- **Bull/BullMQ queue** — when async processing needs retries, priorities, and multiple workers
- **Re-ranking** — add cross-encoder re-ranker (e.g., Cohere rerank) between vector search and context injection
- **Hybrid search** — combine vector similarity with BM25 keyword search for better recall
- **Multiple file types** — add parsers for .docx, .txt, .csv, markdown behind a `ParserProvider` interface
- **Document versioning** — re-upload same filename creates new version, old chunks archived
- **Streaming ingestion** — chunk + embed in a stream rather than batch (reduces memory for large docs)
- **Vector index** — add IVFFlat index when chunk count exceeds 10K per org
