import { Injectable, Inject, Logger } from '@nestjs/common';
import type { EmbeddingProvider } from './providers/embedding-provider.interface';
import { VectorSearchService } from './providers/vector-search.service';

interface RetrievedChunk {
  content: string;
  documentId: string;
  similarity: number;
}

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);
  private readonly similarityThreshold = 0.5;

  constructor(
    @Inject('EmbeddingProvider') private readonly embedder: EmbeddingProvider,
    private readonly vectorSearch: VectorSearchService,
  ) {}

  async retrieve(query: string, assistantId: string): Promise<RetrievedChunk[]> {
    try {
      const [embedding] = await this.embedder.embed([query]);
      const results = await this.vectorSearch.search(embedding, assistantId, 5);
      return results.filter(r => r.similarity >= this.similarityThreshold);
    } catch (error) {
      this.logger.error('RAG retrieval failed', error);
      return [];
    }
  }
}
