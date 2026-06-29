import { Module } from '@nestjs/common';
import { RagService } from './rag.service';
import { GeminiEmbeddingProvider } from './providers/gemini-embedding.provider';
import { VectorSearchService } from './providers/vector-search.service';

@Module({
  providers: [
    RagService,
    { provide: 'EmbeddingProvider', useClass: GeminiEmbeddingProvider },
    VectorSearchService,
  ],
  exports: [RagService],
})
export class RagModule {}
