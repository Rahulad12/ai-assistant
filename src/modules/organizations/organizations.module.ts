import { Module } from '@nestjs/common';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { RolesService } from './roles.service';
import { MembershipService } from './membership.service';

@Module({
  controllers: [OrganizationsController],
  providers: [OrganizationsService, RolesService, MembershipService],
  exports: [OrganizationsService, RolesService, MembershipService],
})
export class OrganizationsModule {}
