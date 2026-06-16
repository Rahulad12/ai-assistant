import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from 'src/database/prisma.service';
import { RegisterDto } from './dto/register.dto';
import * as bcrypt from 'bcrypt';
import { slugify } from 'src/utils/slugify';
import { LoginDto } from './dto/login.dto';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from './utils/jwt-token-generator';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Register user
   * @param registerDto Register data
   * @returns User and organization
   */
  async register(registerDto: RegisterDto) {
    if (!registerDto.email || !registerDto.password) {
      throw new BadRequestException('Email and password are required');
    }
    const existingUser = await this.prisma.user.findUnique({
      where: {
        email: registerDto.email,
      },
    });
    if (existingUser) {
      throw new BadRequestException('Email already exists');
    }
    const hashedPassword = await bcrypt.hash(registerDto.password, 10);
    const slug = slugify(registerDto.organizationName);

    const existingOrg = await this.prisma.organization.findUnique({
      where: {
        slug,
      },
    });

    if (existingOrg) {
      throw new BadRequestException('Organization already exists');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: registerDto.email,
          passwordHash: hashedPassword,
          firstName: registerDto.firstName,
          lastName: registerDto.lastName,
        },
      });

      const organization = await tx.organization.create({
        data: {
          name: registerDto.organizationName,
          slug: slug,
        },
      });

      const ownerRole = await tx.role.create({
        data: {
          organizationId: organization.id,
          systemName: 'owner',
          displayName: 'Owner',
          permissions: {
            all: true,
          },
        },
      });

      await tx.role.create({
        data: {
          organizationId: organization.id,
          systemName: 'admin',
          displayName: 'Admin',
        },
      });

      await tx.role.create({
        data: {
          organizationId: organization.id,
          systemName: 'member',
          displayName: 'Member',
        },
      });

      await tx.organizationMember.create({
        data: {
          userId: user.id,
          organizationId: organization.id,
          roleId: ownerRole.id,
        },
      });
    });
    return result;
  }

  /**
   * Login user
   * @param dto Login credentials
   * @returns Login response with access and refresh tokens
   */
  async login(dto: LoginDto) {
    try {
      const user = await this.prisma.user.findUnique({
        where: {
          email: dto.email,
        },
      });

      if (!user) {
        throw new BadRequestException('Invalid Credentials');
      }

      const isPasswordValid = await bcrypt.compare(
        dto.passwordHash,
        user.passwordHash,
      );
      if (!isPasswordValid) {
        throw new BadRequestException('Invalid Credentials');
      }

      const accessToken = generateAccessToken(this.jwtService, {
        sub: user.id,
        email: user.email,
      });
      const refreshToken = generateRefreshToken(this.jwtService, {
        sub: user.id,
        email: user.email,
      });

      const hashedToken = await bcrypt.hash(refreshToken, 10);

      await this.prisma.user.update({
        where: {
          id: user.id,
        },
        data: {
          hashedRefreshToken: hashedToken,
        },
      });

      return {
        message: 'User logged in successfully',
        success: true,
        statusCode: 200,
        data: {
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            isActive: user.isActive,
            isVerified: user.isVerified,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
          },
          accessToken,
          refreshToken,
        },
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to login user: ${(error as Error).message}`,
      );
    }
  }

  async refreshToken(rawRefreshToken: string) {
    try {
      let payload: { sub: string; email: string };
      try {
        payload = verifyRefreshToken(this.jwtService, rawRefreshToken);
      } catch {
        throw new UnauthorizedException('Invalid or expired refresh token');
      }

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user || !user.hashedRefreshToken) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const isTokenValid = await bcrypt.compare(
        rawRefreshToken,
        user.hashedRefreshToken,
      );
      if (!isTokenValid) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const accessToken = generateAccessToken(this.jwtService, {
        sub: user.id,
        email: user.email,
      });
      const newRefreshToken = generateRefreshToken(this.jwtService, {
        sub: user.id,
        email: user.email,
      });

      const hashedToken = await bcrypt.hash(newRefreshToken, 10);

      await this.prisma.user.update({
        where: { id: user.id },
        data: { hashedRefreshToken: hashedToken },
      });

      return {
        message: 'Token refreshed successfully',
        success: true,
        statusCode: 200,
        data: {
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            isActive: user.isActive,
            isVerified: user.isVerified,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
          },
          accessToken,
          refreshToken: newRefreshToken,
        },
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Failed to refresh token: ${(error as Error).message}`,
      );
    }
  }
}
