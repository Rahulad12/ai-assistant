import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AddMemberDto } from './dto/add-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';

@Injectable()
export class MembershipService {
  constructor(private readonly prisma: PrismaService) {}

  async findMembers(orgId: string) {
    return this.prisma.organizationMember.findMany({
      where: { organizationId: orgId },
      include: { user: true, role: true },
    });
  }

  async addMember(orgId: string, dto: AddMemberDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) throw new NotFoundException('User not found');

    const existing = await this.prisma.organizationMember.findUnique({
      where: { userId_organizationId: { userId: user.id, organizationId: orgId } },
    });
    if (existing) throw new BadRequestException('User is already a member');

    return this.prisma.organizationMember.create({
      data: {
        userId: user.id,
        organizationId: orgId,
        roleId: dto.roleId,
      },
      include: { user: true, role: true },
    });
  }

  async updateRole(orgId: string, userId: string, dto: UpdateMemberRoleDto) {
    return this.prisma.organizationMember.update({
      where: { userId_organizationId: { userId, organizationId: orgId } },
      data: { roleId: dto.roleId },
      include: { user: true, role: true },
    });
  }

  async removeMember(orgId: string, userId: string) {
    return this.prisma.organizationMember.delete({
      where: { userId_organizationId: { userId, organizationId: orgId } },
    });
  }
}
