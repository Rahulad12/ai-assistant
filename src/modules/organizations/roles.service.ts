import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(orgId: string) {
    return this.prisma.role.findMany({ where: { organizationId: orgId } });
  }

  async findById(orgId: string, roleId: string) {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId, organizationId: orgId },
    });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  async create(orgId: string, dto: CreateRoleDto) {
    return this.prisma.role.create({
      data: { ...dto, organizationId: orgId },
    });
  }

  async update(orgId: string, roleId: string, dto: UpdateRoleDto) {
    await this.findById(orgId, roleId);
    return this.prisma.role.update({
      where: { id: roleId },
      data: dto,
    });
  }

  async delete(orgId: string, roleId: string) {
    const role = await this.findById(orgId, roleId);
    if (role.systemName === 'owner') {
      throw new BadRequestException('Cannot delete the owner role');
    }
    return this.prisma.role.delete({ where: { id: roleId } });
  }
}
