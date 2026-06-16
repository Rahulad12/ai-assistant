import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { OrganizationsService } from './organizations.service';
import { RolesService } from './roles.service';
import { MembershipService } from './membership.service';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';

@ApiTags('Organizations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('organizations')
export class OrganizationsController {
  constructor(
    private readonly orgService: OrganizationsService,
    private readonly rolesService: RolesService,
    private readonly membershipService: MembershipService,
  ) {}

  @Get(':orgId')
  findById(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.orgService.findById(orgId);
  }

  @Patch(':orgId')
  update(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    return this.orgService.update(orgId, dto);
  }

  @Get(':orgId/roles')
  listRoles(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.rolesService.findAll(orgId);
  }

  @Post(':orgId/roles')
  createRole(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body() dto: CreateRoleDto,
  ) {
    return this.rolesService.create(orgId, dto);
  }

  @Patch(':orgId/roles/:roleId')
  updateRole(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.rolesService.update(orgId, roleId, dto);
  }

  @Delete(':orgId/roles/:roleId')
  deleteRole(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
  ) {
    return this.rolesService.delete(orgId, roleId);
  }

  @Get(':orgId/members')
  listMembers(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.membershipService.findMembers(orgId);
  }

  @Post(':orgId/members')
  addMember(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body() dto: AddMemberDto,
  ) {
    return this.membershipService.addMember(orgId, dto);
  }

  @Patch(':orgId/members/:userId/role')
  updateMemberRole(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.membershipService.updateRole(orgId, userId, dto);
  }

  @Delete(':orgId/members/:userId')
  removeMember(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.membershipService.removeMember(orgId, userId);
  }
}
