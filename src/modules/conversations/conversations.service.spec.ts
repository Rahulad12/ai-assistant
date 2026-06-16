import { Test, TestingModule } from '@nestjs/testing';
import { ConversationsService } from './conversations.service';
import { PrismaService } from '../../database/prisma.service';

describe('ConversationsService', () => {
  let service: ConversationsService;
  const mockPrisma = {
    conversation: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    message: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
    organizationMember: {
      findUnique: jest.fn(),
    },
    assistant: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<ConversationsService>(ConversationsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should find conversation by id with membership check', async () => {
    const conversation = {
      id: 'conv1',
      assistantId: 'asst1',
      userId: 'user1',
      assistant: { id: 'asst1', organizationId: 'org1' },
      messages: [],
    };
    mockPrisma.conversation.findUnique.mockResolvedValue(conversation);
    mockPrisma.organizationMember.findUnique.mockResolvedValue({
      userId: 'user1',
      organizationId: 'org1',
    });

    const result = await service.findById('conv1', 'user1');
    expect(result).toEqual(conversation);
  });

  it('should throw on conversation not found', async () => {
    mockPrisma.conversation.findUnique.mockResolvedValue(null);
    await expect(service.findById('conv1', 'user1')).rejects.toThrow(
      'Conversation not found',
    );
  });

  it('should throw when user is not a member', async () => {
    const conversation = {
      id: 'conv1',
      assistantId: 'asst1',
      userId: 'user1',
      assistant: { id: 'asst1', organizationId: 'org1' },
      messages: [],
    };
    mockPrisma.conversation.findUnique.mockResolvedValue(conversation);
    mockPrisma.organizationMember.findUnique.mockResolvedValue(null);
    await expect(service.findById('conv1', 'user1')).rejects.toThrow(
      'Access denied',
    );
  });

  it('should create a conversation', async () => {
    mockPrisma.assistant.findUnique.mockResolvedValue({
      id: 'asst1',
      status: 'ACTIVE',
    });
    const created = { id: 'conv1', assistantId: 'asst1', userId: 'user1' };
    mockPrisma.conversation.create.mockResolvedValue(created);
    const result = await service.create('asst1', 'user1', 'Chat');
    expect(result).toEqual(created);
  });

  it('should throw when assistant is inactive', async () => {
    mockPrisma.assistant.findUnique.mockResolvedValue({
      id: 'asst1',
      status: 'INACTIVE',
    });
    await expect(service.create('asst1', 'user1')).rejects.toThrow(
      'Assistant is inactive',
    );
  });

  it('should add a message', async () => {
    const msg = {
      id: 'msg1',
      conversationId: 'conv1',
      role: 'USER',
      content: 'hello',
    };
    mockPrisma.message.create.mockResolvedValue(msg);
    const result = await service.addMessage('conv1', 'USER', 'hello');
    expect(result).toEqual(msg);
  });

  it('should get messages ordered by createdAt', async () => {
    const msgs = [{ id: 'msg1', content: 'hi' }];
    mockPrisma.message.findMany.mockResolvedValue(msgs);
    const result = await service.getMessages('conv1');
    expect(result).toEqual(msgs);
    expect(mockPrisma.message.findMany).toHaveBeenCalledWith({
      where: { conversationId: 'conv1' },
      orderBy: { createdAt: 'asc' },
    });
  });
});
