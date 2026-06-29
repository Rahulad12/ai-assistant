import { Test, TestingModule } from '@nestjs/testing';
import { DocumentsService } from './documents.service';
import { PrismaService } from '../../database/prisma.service';
import { StorageProvider } from './providers/storage-provider.interface';
import { PdfParserService } from './providers/pdf-parser.service';
import { ChunkerService } from './providers/chunker.service';
import { EmbeddingProvider } from '../rag/providers/embedding-provider.interface';
import { VectorSearchService } from '../rag/providers/vector-search.service';

describe('DocumentsService', () => {
  let service: DocumentsService;
  const mockPrisma = {
    document: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn(), delete: jest.fn() },
    documentChunk: { createMany: jest.fn(), deleteMany: jest.fn() },
    documentAssistant: { create: jest.fn(), delete: jest.fn(), findMany: jest.fn() },
  };
  const mockStorage: jest.Mocked<StorageProvider> = { save: jest.fn(), delete: jest.fn(), getUrl: jest.fn() };
  const mockParser: jest.Mocked<PdfParserService> = { parse: jest.fn() };
  const mockChunker = { chunk: jest.fn() } as any;
  const mockEmbedder: jest.Mocked<EmbeddingProvider> = { embed: jest.fn(), dimensions: 768 };
  const mockVectorSearch = { store: jest.fn(), removeByDocument: jest.fn() } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: 'StorageProvider', useValue: mockStorage },
        { provide: PdfParserService, useValue: mockParser },
        { provide: ChunkerService, useValue: mockChunker },
        { provide: 'EmbeddingProvider', useValue: mockEmbedder },
        { provide: VectorSearchService, useValue: mockVectorSearch },
      ],
    }).compile();
    service = module.get<DocumentsService>(DocumentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should upload and process a document', async () => {
    const buffer = Buffer.from('fake pdf content');
    mockStorage.save.mockResolvedValue('org1/uuid-test.pdf');
    mockPrisma.document.create.mockResolvedValue({ id: 'doc1', status: 'PROCESSING' });
    mockParser.parse.mockResolvedValue('parsed text content');
    mockChunker.chunk.mockReturnValue(['chunk1', 'chunk2']);
    mockEmbedder.embed.mockResolvedValue([[0.1, 0.2], [0.3, 0.4]]);
    mockPrisma.document.update.mockResolvedValue({ id: 'doc1', status: 'READY' });

    const result = await service.upload('user1', 'org1', 'test.pdf', buffer);
    expect(result.status).toBe('PROCESSING');
  });

  it('should list documents by org', async () => {
    mockPrisma.document.findMany.mockResolvedValue([{ id: 'doc1' }]);
    const result = await service.findAll('org1');
    expect(result).toHaveLength(1);
  });

  it('should assign document to assistant', async () => {
    mockPrisma.document.findUnique.mockResolvedValue({ id: 'doc1', organizationId: 'org1' });
    mockPrisma.documentAssistant.create.mockResolvedValue({ documentId: 'doc1', assistantId: 'asst1' });
    const result = await service.assignToAssistant('doc1', 'asst1');
    expect(result).toBeDefined();
  });

  it('should delete a document', async () => {
    mockPrisma.document.findUnique.mockResolvedValue({ id: 'doc1', storageKey: 'org1/key.pdf' });
    mockPrisma.document.delete.mockResolvedValue({ id: 'doc1' });
    await service.remove('doc1');
    expect(mockStorage.delete).toHaveBeenCalled();
  });
});
