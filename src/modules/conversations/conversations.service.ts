import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ConversationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string, userId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
      include: {
        assistant: true,
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');

    const membership = await this.prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId: conversation.assistant.organizationId,
        },
      },
    });
    if (!membership) throw new ForbiddenException('Access denied');

    return conversation;
  }

  async create(assistantId: string, userId: string, title?: string) {
    const assistant = await this.prisma.assistant.findUnique({
      where: { id: assistantId },
    });
    if (!assistant) throw new NotFoundException('Assistant not found');
    if (assistant.status !== 'ACTIVE') {
      throw new BadRequestException('Assistant is inactive');
    }

    return this.prisma.conversation.create({
      data: { assistantId, userId, title },
      include: { assistant: true },
    });
  }

  async addMessage(
    conversationId: string,
    role: 'USER' | 'ASSISTANT',
    content: string,
  ) {
    return this.prisma.message.create({
      data: { conversationId, role, content },
    });
  }

  async getMessages(conversationId: string) {
    return this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });
  }
}
