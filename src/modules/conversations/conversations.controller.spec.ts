import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { FirewallService } from '../security/firewall.service';
import { AiService } from '../ai/ai.service';
import { RagService } from '../rag/rag.service';

describe('ConversationsController', () => {
  let controller: ConversationsController;
  const mockConversationsService = {
    findById: jest.fn(),
    create: jest.fn(),
    addMessage: jest.fn(),
  };
  const mockFirewallService = {
    validate: jest.fn(),
  };
  const mockAiService = {
    chat: jest.fn(),
  };
  const mockRagService = {
    retrieve: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConversationsController],
      providers: [
        { provide: ConversationsService, useValue: mockConversationsService },
        { provide: FirewallService, useValue: mockFirewallService },
        { provide: AiService, useValue: mockAiService },
        { provide: RagService, useValue: mockRagService },
      ],
    }).compile();
    controller = module.get<ConversationsController>(ConversationsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should create a conversation', async () => {
    const created = { id: 'conv1', assistantId: 'asst1' };
    mockConversationsService.create.mockResolvedValue(created);
    const result = await controller.create(
      { assistantId: 'asst1', title: 'Chat' },
      { sub: 'user1', email: 'a@b.com' },
    );
    expect(result).toEqual(created);
  });

  it('should send a message and return AI response', async () => {
    const conversation = {
      id: 'conv1',
      assistant: {
        id: 'asst1',
        organizationId: 'org1',
        status: 'ACTIVE',
        systemPrompt: 'Be helpful',
        model: 'gemini-2.5-flash',
        provider: 'gemini',
      },
      messages: [],
    };
    mockConversationsService.findById.mockResolvedValue(conversation);
    mockFirewallService.validate.mockResolvedValue({ allowed: true });
    mockRagService.retrieve.mockResolvedValue([]);
    mockAiService.chat.mockResolvedValue({ content: 'Hello back' });
    mockConversationsService.addMessage.mockResolvedValue({});

    const result = await controller.sendMessage(
      'conv1',
      { content: 'Hello' },
      { sub: 'user1', email: 'a@b.com' },
    );
    expect(result).toEqual({ role: 'assistant', content: 'Hello back' });
    expect(mockConversationsService.addMessage).toHaveBeenCalledTimes(2);
  });

  it('should throw ForbiddenException when firewall blocks access', async () => {
    mockConversationsService.findById.mockResolvedValue({
      id: 'conv1',
      assistant: {},
      messages: [],
    });
    mockFirewallService.validate.mockResolvedValue({
      allowed: false,
      reason: 'Access denied',
    });
    await expect(
      controller.sendMessage(
        'conv1',
        { content: 'Hello' },
        { sub: 'user1', email: 'a@b.com' },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should throw BadRequestException when firewall blocks inactive', async () => {
    mockConversationsService.findById.mockResolvedValue({
      id: 'conv1',
      assistant: {},
      messages: [],
    });
    mockFirewallService.validate.mockResolvedValue({
      allowed: false,
      reason: 'Assistant is inactive',
    });
    await expect(
      controller.sendMessage(
        'conv1',
        { content: 'Hello' },
        { sub: 'user1', email: 'a@b.com' },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
