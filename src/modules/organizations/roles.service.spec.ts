import { Test, TestingModule } from '@nestjs/testing';
import { RolesService } from './roles.service';
import { PrismaService } from '../../database/prisma.service';

describe('RolesService', () => {
  let service: RolesService;
  const mockPrisma = {
    role: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<RolesService>(RolesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should list roles for an organization', async () => {
    const roles = [
      { id: '1', systemName: 'admin', displayName: 'Admin', organizationId: 'org1' },
    ];
    mockPrisma.role.findMany.mockResolvedValue(roles);
    const result = await service.findAll('org1');
    expect(result).toEqual(roles);
    expect(mockPrisma.role.findMany).toHaveBeenCalledWith({
      where: { organizationId: 'org1' },
    });
  });

  it('should create a role', async () => {
    const dto = { systemName: 'editor', displayName: 'Editor' };
    const created = { id: '2', systemName: 'editor', displayName: 'Editor', organizationId: 'org1' };
    mockPrisma.role.create.mockResolvedValue(created);
    const result = await service.create('org1', dto);
    expect(result).toEqual(created);
    expect(mockPrisma.role.create).toHaveBeenCalledWith({
      data: {
        systemName: 'editor',
        displayName: 'Editor',
        organizationId: 'org1',
        permissions: undefined,
      },
    });
  });

  it('should throw on deleting owner role', async () => {
    mockPrisma.role.findFirst.mockResolvedValue({
      id: '1',
      systemName: 'owner',
      organizationId: 'org1',
    });
    await expect(service.delete('org1', '1')).rejects.toThrow(
      'Cannot delete the owner role',
    );
  });
});
