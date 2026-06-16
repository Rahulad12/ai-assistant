# Assistant CRUD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build CRUD for assistants within an organization, with permission-based access control.

**Architecture:** AssistantsService handles all CRUD with tenant scoping (by organizationId) and permission checks (assistant:manage in Role.permissions). Controller is JWT-guarded. Listing uses organizationId query param; create accepts organizationId in body; individual operations verify user belongs to the assistant's org.

**Tech Stack:** NestJS, Prisma, class-validator, JwtAuthGuard, CurrentUser decorator

---

### Task 1: Assistant DTOs

**Files:**
- Create: `src/modules/assistants/dto/create-assistant.dto.ts`
- Create: `src/modules/assistants/dto/update-assistant.dto.ts`

- [ ] **Step 1: Create the DTOs directory and files**

```bash
mkdir -p src/modules/assistants/dto
```

`src/modules/assistants/dto/create-assistant.dto.ts`:
```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsIn,
  IsUUID,
} from 'class-validator';

export class CreateAssistantDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  systemPrompt?: string;

  @ApiPropertyOptional({ default: 'gemini' })
  @IsOptional()
  @IsString()
  @IsIn(['gemini', 'ollama'])
  provider?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  model: string;

  @ApiProperty()
  @IsUUID()
  @IsNotEmpty()
  organizationId: string;
}
```

`src/modules/assistants/dto/update-assistant.dto.ts`:
```typescript
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsIn } from 'class-validator';

export class UpdateAssistantDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  systemPrompt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsIn(['gemini', 'ollama'])
  provider?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  model?: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/modules/assistants/dto/
git commit -m "feat: add assistant DTOs"
```

---

### Task 2: AssistantsService + Tests

**Files:**
- Create: `src/modules/assistants/assistants.service.ts`
- Create: `src/modules/assistants/assistants.service.spec.ts`

- [ ] **Step 1: Write the failing test**

`src/modules/assistants/assistants.service.spec.ts`:
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { AssistantsService } from './assistants.service';
import { PrismaService } from '../../database/prisma.service';

describe('AssistantsService', () => {
  let service: AssistantsService;
  const mockPrisma = {
    assistant: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    organizationMember: {
      findUnique: jest.fn(),
    },
    role: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssistantsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<AssistantsService>(AssistantsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should list assistants by org', async () => {
    const assistants = [{ id: 'asst1', name: 'Sales Bot', organizationId: 'org1' }];
    mockPrisma.assistant.findMany.mockResolvedValue(assistants);
    const result = await service.findAll('org1');
    expect(result).toEqual(assistants);
    expect(mockPrisma.assistant.findMany).toHaveBeenCalledWith({
      where: { organizationId: 'org1' },
    });
  });

  it('should find assistant by id', async () => {
    const assistant = { id: 'asst1', name: 'Sales Bot' };
    mockPrisma.assistant.findUnique.mockResolvedValue(assistant);
    const result = await service.findById('asst1');
    expect(result).toEqual(assistant);
  });

  it('should throw on assistant not found', async () => {
    mockPrisma.assistant.findUnique.mockResolvedValue(null);
    await expect(service.findById('asst1')).rejects.toThrow('Assistant not found');
  });

  it('should create an assistant', async () => {
    const dto = {
      name: 'Support Bot',
      model: 'gemini-2.5-flash',
      organizationId: 'org1',
    };
    const created = { id: 'asst1', ...dto };
    mockPrisma.assistant.create.mockResolvedValue(created);
    const result = await service.create('user1', dto);
    expect(result).toEqual(created);
  });

  it('should throw on create when user lacks manage permission', async () => {
    mockPrisma.organizationMember.findUnique.mockResolvedValue({
      userId: 'user1',
      organizationId: 'org1',
      roleId: 'role1',
    });
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role1',
      permissions: { 'assistant:chat': true },
    });
    await expect(
      service.create('user1', { name: 'Bot', model: 'x', organizationId: 'org1' }),
    ).rejects.toThrow('Insufficient permissions');
  });

  it('should update an assistant', async () => {
    const existing = { id: 'asst1', name: 'Old Name' };
    mockPrisma.assistant.findUnique.mockResolvedValue(existing);
    mockPrisma.assistant.update.mockResolvedValue({
      ...existing,
      name: 'New Name',
    });
    const result = await service.update('asst1', 'user1', { name: 'New Name' });
    expect(result.name).toBe('New Name');
  });

  it('should soft-delete by setting status to INACTIVE', async () => {
    const existing = { id: 'asst1', name: 'Bot' };
    mockPrisma.assistant.findUnique.mockResolvedValue(existing);
    mockPrisma.organizationMember.findUnique.mockResolvedValue({
      userId: 'user1',
      organizationId: 'org1',
      roleId: 'role1',
    });
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role1',
      permissions: { 'assistant:manage': true },
    });
    mockPrisma.assistant.update.mockResolvedValue({
      ...existing,
      status: 'INACTIVE',
    });
    const result = await service.remove('asst1', 'user1');
    expect(result.status).toBe('INACTIVE');
    expect(mockPrisma.assistant.update).toHaveBeenCalledWith({
      where: { id: 'asst1' },
      data: { status: 'INACTIVE' },
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest src/modules/assistants/assistants.service.spec.ts --no-coverage`
Expected: FAIL with "Cannot find module"

- [ ] **Step 3: Write the service**

`src/modules/assistants/assistants.service.ts`:
```typescript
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
    await this.requirePermission(userId, dto.organizationId, 'assistant:manage');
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
    await this.requirePermission(userId, assistant.organizationId, 'assistant:manage');
    return this.prisma.assistant.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string, userId: string) {
    const assistant = await this.findById(id);
    await this.requirePermission(userId, assistant.organizationId, 'assistant:manage');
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest src/modules/assistants/assistants.service.spec.ts --no-coverage`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add src/modules/assistants/assistants.service.ts src/modules/assistants/assistants.service.spec.ts
git commit -m "feat: add assistants service with permission checks"
```

---

### Task 3: AssistantsController + Module + Wire into App

**Files:**
- Create: `src/modules/assistants/assistants.controller.ts`
- Create: `src/modules/assistants/assistants.controller.spec.ts`
- Create: `src/modules/assistants/assistants.module.ts`
- Modify: `src/app.module.ts`

- [ ] **Step 1: Write the failing test**

`src/modules/assistants/assistants.controller.spec.ts`:
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { AssistantsController } from './assistants.controller';
import { AssistantsService } from './assistants.service';

describe('AssistantsController', () => {
  let controller: AssistantsController;
  const mockService = {
    findAll: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssistantsController],
      providers: [{ provide: AssistantsService, useValue: mockService }],
    }).compile();
    controller = module.get<AssistantsController>(AssistantsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should list assistants', async () => {
    const list = [{ id: 'asst1', name: 'Bot' }];
    mockService.findAll.mockResolvedValue(list);
    const result = await controller.findAll('org1');
    expect(result).toEqual(list);
  });

  it('should get assistant by id', async () => {
    const asst = { id: 'asst1', name: 'Bot' };
    mockService.findById.mockResolvedValue(asst);
    const result = await controller.findById('asst1');
    expect(result).toEqual(asst);
  });

  it('should create an assistant', async () => {
    const dto = {
      name: 'Bot',
      model: 'gemini-2.5-flash',
      organizationId: 'org1',
    };
    const created = { id: 'asst1', ...dto };
    mockService.create.mockResolvedValue(created);
    const result = await controller.create(dto, { sub: 'user1', email: 'a@b.com' });
    expect(result).toEqual(created);
  });

  it('should update an assistant', async () => {
    const updated = { id: 'asst1', name: 'New' };
    mockService.update.mockResolvedValue(updated);
    const result = await controller.update('asst1', { name: 'New' }, { sub: 'user1', email: 'a@b.com' });
    expect(result).toEqual(updated);
  });

  it('should delete an assistant', async () => {
    const deleted = { id: 'asst1', status: 'INACTIVE' };
    mockService.remove.mockResolvedValue(deleted);
    const result = await controller.remove('asst1', { sub: 'user1', email: 'a@b.com' });
    expect(result).toEqual(deleted);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest src/modules/assistants/assistants.controller.spec.ts --no-coverage`
Expected: FAIL with "Cannot find module"

- [ ] **Step 3: Write the controller**

`src/modules/assistants/assistants.controller.ts`:
```typescript
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AssistantsService } from './assistants.service';
import { CreateAssistantDto } from './dto/create-assistant.dto';
import { UpdateAssistantDto } from './dto/update-assistant.dto';

interface JwtPayload {
  sub: string;
  email: string;
}

@ApiTags('Assistants')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('assistants')
export class AssistantsController {
  constructor(private readonly assistantsService: AssistantsService) {}

  @Get()
  @ApiQuery({ name: 'organizationId', required: true, type: String })
  async findAll(@Query('organizationId', ParseUUIDPipe) organizationId: string) {
    return this.assistantsService.findAll(organizationId);
  }

  @Get(':id')
  async findById(@Param('id', ParseUUIDPipe) id: string) {
    return this.assistantsService.findById(id);
  }

  @Post()
  async create(
    @Body() dto: CreateAssistantDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assistantsService.create(user.sub, dto);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAssistantDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assistantsService.update(id, user.sub, dto);
  }

  @Delete(':id')
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assistantsService.remove(id, user.sub);
  }
}
```

- [ ] **Step 4: Write the module**

`src/modules/assistants/assistants.module.ts`:
```typescript
import { Module } from '@nestjs/common';
import { AssistantsController } from './assistants.controller';
import { AssistantsService } from './assistants.service';

@Module({
  controllers: [AssistantsController],
  providers: [AssistantsService],
  exports: [AssistantsService],
})
export class AssistantsModule {}
```

- [ ] **Step 5: Update AppModule**

Add import of `AssistantsModule` and add it to the imports array.

`src/app.module.ts` (add import and register):
```typescript
import { AssistantsModule } from './modules/assistants/assistants.module';
// ...
    AssistantsModule,
// ...
```

- [ ] **Step 6: Run test to verify it passes**

Run: `npx jest src/modules/assistants/assistants.controller.spec.ts --no-coverage`
Expected: PASS (6 tests)

- [ ] **Step 7: Commit**

```bash
git add src/modules/assistants/assistants.controller.ts src/modules/assistants/assistants.controller.spec.ts src/modules/assistants/assistants.module.ts src/app.module.ts
git commit -m "feat: add assistants controller, module, wire into app"
```

---

### Task 4: Build + Full Test Verification

- [ ] **Step 1: Run full test suite**

Run: `npx jest --no-coverage`
Expected: All new assistant tests pass (13 total)

- [ ] **Step 2: Run build**

Run: `npm run build`
Expected: 0 errors

- [ ] **Step 3: Commit the spec and plan**

```bash
git add docs/superpowers/specs/2026-06-17-assistant-crud-design.md docs/superpowers/plans/2026-06-17-assistant-crud.md
git commit -m "docs: add assistant CRUD spec and implementation plan"
```
