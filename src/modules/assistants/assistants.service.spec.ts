import { Test, TestingModule } from '@nestjs/testing';
import { AssistantsService } from './assistants.service';
import { PrismaService } from '../../database/prisma.service';

describe('AssistantsService', () => {
  let service: AssistantsService;
  const mockPrisma = {
    assistant: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    organizationMember: {
      findUnique: jest.fn(),
    },
    role: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssistantsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<AssistantsService>(AssistantsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should list assistants by org', async () => {
    const assistants = [
      { id: 'asst1', name: 'Sales Bot', organizationId: 'org1' },
    ];
    mockPrisma.assistant.findMany.mockResolvedValue(assistants);
    const result = await service.findAll('org1');
    expect(result).toEqual(assistants);
    expect(mockPrisma.assistant.findMany).toHaveBeenCalledWith({
      where: { organizationId: 'org1' },
    });
  });

  it('should find assistant by id', async () => {
    const assistant = { id: 'asst1', name: 'Sales Bot' };
    mockPrisma.assistant.findUnique.mockResolvedValue(assistant);
    const result = await service.findById('asst1');
    expect(result).toEqual(assistant);
  });

  it('should throw on assistant not found', async () => {
    mockPrisma.assistant.findUnique.mockResolvedValue(null);
    await expect(service.findById('asst1')).rejects.toThrow(
      'Assistant not found',
    );
  });

  it('should create an assistant', async () => {
    const dto = {
      name: 'Support Bot',
      model: 'gemini-2.5-flash',
      organizationId: 'org1',
    };
    const created = { id: 'asst1', ...dto };
    mockPrisma.organizationMember.findUnique.mockResolvedValue({
      userId: 'user1',
      organizationId: 'org1',
      roleId: 'role1',
    });
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role1',
      permissions: { 'assistant:manage': true },
    });
    mockPrisma.assistant.create.mockResolvedValue(created);
    const result = await service.create('user1', dto);
    expect(result).toEqual(created);
  });

  it('should throw on create when user lacks manage permission', async () => {
    mockPrisma.organizationMember.findUnique.mockResolvedValue({
      userId: 'user1',
      organizationId: 'org1',
      roleId: 'role1',
    });
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role1',
      permissions: { 'assistant:chat': true },
    });
    await expect(
      service.create('user1', {
        name: 'Bot',
        model: 'x',
        organizationId: 'org1',
      }),
    ).rejects.toThrow('Insufficient permissions');
  });

  it('should update an assistant', async () => {
    const existing = { id: 'asst1', name: 'Old Name', organizationId: 'org1' };
    mockPrisma.assistant.findUnique.mockResolvedValue(existing);
    mockPrisma.organizationMember.findUnique.mockResolvedValue({
      userId: 'user1',
      organizationId: 'org1',
      roleId: 'role1',
    });
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role1',
      permissions: { 'assistant:manage': true },
    });
    mockPrisma.assistant.update.mockResolvedValue({
      ...existing,
      name: 'New Name',
    });
    const result = await service.update('asst1', 'user1', { name: 'New Name' });
    expect(result.name).toBe('New Name');
  });

  it('should soft-delete by setting status to INACTIVE', async () => {
    const existing = { id: 'asst1', name: 'Bot', organizationId: 'org1' };
    mockPrisma.assistant.findUnique.mockResolvedValue(existing);
    mockPrisma.organizationMember.findUnique.mockResolvedValue({
      userId: 'user1',
      organizationId: 'org1',
      roleId: 'role1',
    });
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role1',
      permissions: { 'assistant:manage': true },
    });
    mockPrisma.assistant.update.mockResolvedValue({
      ...existing,
      status: 'INACTIVE',
    });
    const result = await service.remove('asst1', 'user1');
    expect(result.status).toBe('INACTIVE');
    expect(mockPrisma.assistant.update).toHaveBeenCalledWith({
      where: { id: 'asst1' },
      data: { status: 'INACTIVE' },
    });
  });
});
