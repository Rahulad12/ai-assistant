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
  async findAll(
    @Query('organizationId', ParseUUIDPipe) organizationId: string,
  ) {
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
