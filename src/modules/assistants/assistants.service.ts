import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateAssistantDto } from './dto/create-assistant.dto';
import { UpdateAssistantDto } from './dto/update-assistant.dto';

@Injectable()
export class AssistantsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(organizationId: string) {
    return this.prisma.assistant.findMany({
      where: { organizationId },
    });
  }

  async findById(id: string) {
    const assistant = await this.prisma.assistant.findUnique({
      where: { id },
    });
    if (!assistant) throw new NotFoundException('Assistant not found');
    return assistant;
  }

  async create(userId: string, dto: CreateAssistantDto) {
    await this.requirePermission(
      userId,
      dto.organizationId,
      'assistant:manage',
    );
    return this.prisma.assistant.create({
      data: {
        name: dto.name,
        description: dto.description,
        systemPrompt: dto.systemPrompt,
        provider: dto.provider ?? 'gemini',
        model: dto.model,
        organizationId: dto.organizationId,
      },
    });
  }

  async update(id: string, userId: string, dto: UpdateAssistantDto) {
    const assistant = await this.findById(id);
    await this.requirePermission(
      userId,
      assistant.organizationId,
      'assistant:manage',
    );
    return this.prisma.assistant.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string, userId: string) {
    const assistant = await this.findById(id);
    await this.requirePermission(
      userId,
      assistant.organizationId,
      'assistant:manage',
    );
    return this.prisma.assistant.update({
      where: { id },
      data: { status: 'INACTIVE' },
    });
  }

  private async requirePermission(
    userId: string,
    organizationId: string,
    permission: string,
  ) {
    const membership = await this.prisma.organizationMember.findUnique({
      where: { userId_organizationId: { userId, organizationId } },
    });
    if (!membership) throw new ForbiddenException('Access denied');

    const role = await this.prisma.role.findUnique({
      where: { id: membership.roleId },
    });
    const perms = role?.permissions as Record<string, unknown> | null;
    if (!perms?.[permission]) {
      throw new ForbiddenException('Insufficient permissions');
    }
  }
}
