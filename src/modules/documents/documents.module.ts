import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { LocalStorageProvider } from './providers/local-storage.provider';
import { PdfParserService } from './providers/pdf-parser.service';
import { ChunkerService } from './providers/chunker.service';
import { GeminiEmbeddingProvider } from '../rag/providers/gemini-embedding.provider';
import { VectorSearchService } from '../rag/providers/vector-search.service';

@Module({
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    { provide: 'StorageProvider', useClass: LocalStorageProvider },
    PdfParserService,
    ChunkerService,
    { provide: 'EmbeddingProvider', useClass: GeminiEmbeddingProvider },
    VectorSearchService,
  ],
  exports: [DocumentsService],
})
export class DocumentsModule {}
