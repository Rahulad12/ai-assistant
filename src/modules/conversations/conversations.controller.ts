import {
  Controller,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ConversationsService } from './conversations.service';
import { FirewallService } from '../security/firewall.service';
import { AiService } from '../ai/ai.service';
import { RagService } from '../rag/rag.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';
import type { AiRequest } from '../ai/providers/ai-providers.interface';

interface JwtPayload {
  sub: string;
  email: string;
}

@ApiTags('Conversations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('conversations')
export class ConversationsController {
  constructor(
    private readonly conversationsService: ConversationsService,
    private readonly firewallService: FirewallService,
    private readonly aiService: AiService,
    private readonly ragService: RagService,
  ) {}

  @Post()
  async create(
    @Body() dto: CreateConversationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.conversationsService.create(
      dto.assistantId,
      user.sub,
      dto.title,
    );
  }

  @Post(':id/messages')
  async sendMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const conversation =
      await this.conversationsService.findById(id, user.sub);

    const firewallResult = await this.firewallService.validate({
      conversation,
      user,
      messageContent: dto.content,
    });
    if (!firewallResult.allowed) {
      if (
        firewallResult.reason === 'Access denied' ||
        firewallResult.reason === 'Insufficient permissions'
      ) {
        throw new ForbiddenException(firewallResult.reason);
      }
      throw new BadRequestException(firewallResult.reason);
    }

    const relevantDocs = await this.ragService.retrieve(dto.content, conversation.assistant.id);
    const systemPrompt = conversation.assistant.systemPrompt
      ? conversation.assistant.systemPrompt +
        (relevantDocs.length
          ? '\n\n--- RELEVANT DOCUMENTS ---\n' + relevantDocs.map(c => c.content).join('\n\n---\n\n')
          : '')
      : undefined;

    const request: AiRequest = {
      systemPrompt,
      model: conversation.assistant.model,
      messages: [
        ...conversation.messages.map((m) => ({
          role: m.role.toLowerCase() as 'user' | 'assistant',
          content: m.content,
        })),
        { role: 'user', content: dto.content },
      ],
    };

    const response = await this.aiService.chat(
      request,
      conversation.assistant.provider,
    );

    await this.conversationsService.addMessage(id, 'USER', dto.content);
    await this.conversationsService.addMessage(
      id,
      'ASSISTANT',
      response.content,
    );

    return { role: 'assistant', content: response.content };
  }
}
