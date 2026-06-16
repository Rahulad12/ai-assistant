import { Test, TestingModule } from '@nestjs/testing';
import { MembershipService } from './membership.service';
import { PrismaService } from '../../database/prisma.service';

describe('MembershipService', () => {
  let service: MembershipService;
  const mockPrisma = {
    organizationMember: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MembershipService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<MembershipService>(MembershipService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should add a member by email', async () => {
    const user = { id: 'user1', email: 'test@test.com' };
    const dto = { email: 'test@test.com', roleId: 'role1' };
    mockPrisma.user.findUnique.mockResolvedValue(user);
    mockPrisma.organizationMember.create.mockResolvedValue({
      userId: 'user1',
      organizationId: 'org1',
      roleId: 'role1',
    });

    const result = await service.addMember('org1', dto);
    expect(result).toBeDefined();
    expect(mockPrisma.organizationMember.create).toHaveBeenCalled();
  });

  it('should throw when user not found', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    await expect(
      service.addMember('org1', { email: 'none@test.com', roleId: 'role1' }),
    ).rejects.toThrow('User not found');
  });
});
