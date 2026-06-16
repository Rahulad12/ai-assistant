import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { RolesService } from './roles.service';
import { MembershipService } from './membership.service';

describe('OrganizationsController', () => {
  let controller: OrganizationsController;

  const mockOrgService = { findById: jest.fn(), update: jest.fn() };
  const mockRolesService = {
    findAll: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const mockMembershipService = {
    findMembers: jest.fn(),
    addMember: jest.fn(),
    updateRole: jest.fn(),
    removeMember: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationsController],
      providers: [
        { provide: OrganizationsService, useValue: mockOrgService },
        { provide: RolesService, useValue: mockRolesService },
        { provide: MembershipService, useValue: mockMembershipService },
      ],
    }).compile();

    controller = module.get<OrganizationsController>(OrganizationsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should get organization by id', async () => {
    const org = { id: '1', name: 'Test' };
    mockOrgService.findById.mockResolvedValue(org);
    expect(await controller.findById('1')).toEqual(org);
  });

  it('should list roles', async () => {
    const roles = [{ id: '1', systemName: 'admin' }];
    mockRolesService.findAll.mockResolvedValue(roles);
    expect(await controller.listRoles('org1')).toEqual(roles);
  });

  it('should list members', async () => {
    const members = [{ userId: 'u1', organizationId: 'org1' }];
    mockMembershipService.findMembers.mockResolvedValue(members);
    expect(await controller.listMembers('org1')).toEqual(members);
  });
});
