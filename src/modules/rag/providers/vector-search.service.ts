import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';

interface SearchResult {
  content: string;
  documentId: string;
  similarity: number;
}

@Injectable()
export class VectorSearchService {
  constructor(private readonly prisma: PrismaService) {}

  async store(documentId: string, chunks: string[], embeddings: number[][]) {
    await this.prisma.$transaction(
      chunks.map((content, i) =>
        this.prisma.$executeRawUnsafe(
          `INSERT INTO "DocumentChunk" ("id", "documentId", "content", "embedding", "chunkIndex")
           VALUES (gen_random_uuid(), $1, $2, $3::vector, $4)`,
          documentId,
          content,
          `[${embeddings[i].join(',')}]`,
          i,
        ),
      ),
    );
  }

  async search(queryEmbedding: number[], assistantId: string, topK = 5): Promise<SearchResult[]> {
    const embeddingStr = `[${queryEmbedding.join(',')}]`;
    const results = await this.prisma.$queryRawUnsafe<SearchResult[]>(
      `SELECT dc.content, dc."documentId",
              1 - (dc.embedding <=> $1::vector) AS similarity
       FROM "DocumentChunk" dc
       JOIN "Document" d ON d.id = dc."documentId"
       WHERE d."organizationId" = (
         SELECT a."organizationId" FROM "Assistant" a WHERE a.id = $2
       )
       AND dc."documentId" IN (
         SELECT da."documentId" FROM "DocumentAssistant" da
         WHERE da."assistantId" = $2
       )
       ORDER BY similarity DESC
       LIMIT $3`,
      embeddingStr,
      assistantId,
      topK,
    );
    return results;
  }

  async removeByDocument(documentId: string) {
    await this.prisma.documentChunk.deleteMany({ where: { documentId } });
  }
}
