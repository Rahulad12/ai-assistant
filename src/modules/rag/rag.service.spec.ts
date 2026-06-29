import { Test, TestingModule } from '@nestjs/testing';
import { RagService } from './rag.service';
import { EmbeddingProvider } from './providers/embedding-provider.interface';
import { VectorSearchService } from './providers/vector-search.service';

describe('RagService', () => {
  let service: RagService;
  const mockEmbedder: jest.Mocked<EmbeddingProvider> = { embed: jest.fn(), dimensions: 768 };
  const mockVectorSearch = { search: jest.fn() } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RagService,
        { provide: 'EmbeddingProvider', useValue: mockEmbedder },
        { provide: VectorSearchService, useValue: mockVectorSearch },
      ],
    }).compile();
    service = module.get<RagService>(RagService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should retrieve relevant chunks', async () => {
    mockEmbedder.embed.mockResolvedValue([[0.1, 0.2]]);
    mockVectorSearch.search.mockResolvedValue([
      { content: 'relevant text', documentId: 'doc1', similarity: 0.92 },
    ]);
    const results = await service.retrieve('what is RAG?', 'asst1');
    expect(results).toHaveLength(1);
    expect(results[0].content).toBe('relevant text');
  });

  it('should filter out low-similarity results', async () => {
    mockEmbedder.embed.mockResolvedValue([[0.1, 0.2]]);
    mockVectorSearch.search.mockResolvedValue([
      { content: 'low relevance', documentId: 'doc1', similarity: 0.3 },
    ]);
    const results = await service.retrieve('what is RAG?', 'asst1');
    expect(results).toHaveLength(0);
  });

  it('should return empty on embed failure', async () => {
    mockEmbedder.embed.mockRejectedValue(new Error('API down'));
    const results = await service.retrieve('what is RAG?', 'asst1');
    expect(results).toEqual([]);
  });
});
