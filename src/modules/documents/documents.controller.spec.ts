import { Test, TestingModule } from '@nestjs/testing';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';

describe('DocumentsController', () => {
  let controller: DocumentsController;
  const mockService = {
    upload: jest.fn(),
    findAll: jest.fn(),
    findById: jest.fn(),
    assignToAssistant: jest.fn(),
    unassignFromAssistant: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DocumentsController],
      providers: [{ provide: DocumentsService, useValue: mockService }],
    }).compile();
    controller = module.get<DocumentsController>(DocumentsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should list documents', async () => {
    mockService.findAll.mockResolvedValue([{ id: 'doc1' }]);
    const result = await controller.findAll('org1');
    expect(result).toHaveLength(1);
  });

  it('should get document by id', async () => {
    mockService.findById.mockResolvedValue({ id: 'doc1' });
    const result = await controller.findById('doc1');
    expect(result.id).toBe('doc1');
  });

  it('should assign document to assistant', async () => {
    mockService.assignToAssistant.mockResolvedValue({ documentId: 'doc1', assistantId: 'asst1' });
    const result = await controller.assign('doc1', { assistantId: 'asst1' });
    expect(result).toBeDefined();
  });
});
