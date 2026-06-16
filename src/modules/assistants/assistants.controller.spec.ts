import { Test, TestingModule } from '@nestjs/testing';
import { AssistantsController } from './assistants.controller';
import { AssistantsService } from './assistants.service';

describe('AssistantsController', () => {
  let controller: AssistantsController;
  const mockService = {
    findAll: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssistantsController],
      providers: [{ provide: AssistantsService, useValue: mockService }],
    }).compile();
    controller = module.get<AssistantsController>(AssistantsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should list assistants', async () => {
    const list = [{ id: 'asst1', name: 'Bot' }];
    mockService.findAll.mockResolvedValue(list);
    const result = await controller.findAll('org1');
    expect(result).toEqual(list);
  });

  it('should get assistant by id', async () => {
    const asst = { id: 'asst1', name: 'Bot' };
    mockService.findById.mockResolvedValue(asst);
    const result = await controller.findById('asst1');
    expect(result).toEqual(asst);
  });

  it('should create an assistant', async () => {
    const dto = {
      name: 'Bot',
      model: 'gemini-2.5-flash',
      organizationId: 'org1',
    };
    const created = { id: 'asst1', ...dto };
    mockService.create.mockResolvedValue(created);
    const result = await controller.create(dto, {
      sub: 'user1',
      email: 'a@b.com',
    });
    expect(result).toEqual(created);
  });

  it('should update an assistant', async () => {
    const updated = { id: 'asst1', name: 'New' };
    mockService.update.mockResolvedValue(updated);
    const result = await controller.update(
      'asst1',
      { name: 'New' },
      { sub: 'user1', email: 'a@b.com' },
    );
    expect(result).toEqual(updated);
  });

  it('should delete an assistant', async () => {
    const deleted = { id: 'asst1', status: 'INACTIVE' };
    mockService.remove.mockResolvedValue(deleted);
    const result = await controller.remove('asst1', {
      sub: 'user1',
      email: 'a@b.com',
    });
    expect(result).toEqual(deleted);
  });
});
