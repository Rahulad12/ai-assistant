import { Test, TestingModule } from '@nestjs/testing';
import { VectorSearchService } from './vector-search.service';
import { PrismaService } from '../../../database/prisma.service';

describe('VectorSearchService', () => {
  let service: VectorSearchService;
  const mockPrisma = {
    $queryRawUnsafe: jest.fn(),
    $executeRawUnsafe: jest.fn(),
    $transaction: jest.fn((arg: any) => (Array.isArray(arg) ? Promise.all(arg) : arg(mockPrisma))),
    documentChunk: { deleteMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VectorSearchService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<VectorSearchService>(VectorSearchService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should store chunks', async () => {
    mockPrisma.$executeRawUnsafe.mockResolvedValue(undefined);
    await service.store('doc1', ['chunk1', 'chunk2'], [[0.1, 0.2], [0.3, 0.4]]);
    expect(mockPrisma.$executeRawUnsafe).toHaveBeenCalledTimes(2);
  });

  it('should search for similar chunks', async () => {
    const mockResults = [{ content: 'relevant text', documentId: 'doc1', similarity: 0.95 }];
    mockPrisma.$queryRawUnsafe.mockResolvedValue(mockResults);
    const results = await service.search([0.1, 0.2], 'asst1', 5);
    expect(results).toEqual(mockResults);
  });
});
