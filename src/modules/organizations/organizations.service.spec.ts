import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationsService } from './organizations.service';
import { PrismaService } from '../../database/prisma.service';

describe('OrganizationsService', () => {
  let service: OrganizationsService;

  const mockPrisma = {
    organization: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<OrganizationsService>(OrganizationsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should find organization by id', async () => {
    const mockOrg = { id: '1', name: 'Test Org', slug: 'test-org' };
    mockPrisma.organization.findUnique.mockResolvedValue(mockOrg);
    const result = await service.findById('1');
    expect(result).toEqual(mockOrg);
    expect(mockPrisma.organization.findUnique).toHaveBeenCalledWith({
      where: { id: '1' },
      include: { members: true, roles: true },
    });
  });

  it('should update organization', async () => {
    const mockOrg = { id: '1', name: 'Updated Org', slug: 'test-org' };
    mockPrisma.organization.findUnique.mockResolvedValue(mockOrg);
    mockPrisma.organization.update.mockResolvedValue(mockOrg);
    const result = await service.update('1', { name: 'Updated Org' });
    expect(result).toEqual(mockOrg);
    expect(mockPrisma.organization.update).toHaveBeenCalledWith({
      where: { id: '1' },
      data: { name: 'Updated Org' },
    });
  });
});
