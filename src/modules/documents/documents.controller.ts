import {
  Controller, Get, Post, Delete, Body, Param, Query,
  ParseUUIDPipe, UseGuards, UseInterceptors,
  UploadedFile, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags, ApiConsumes, ApiBody, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { DocumentsService } from './documents.service';
import { AssignDocumentDto } from './dto/assign-document.dto';

interface JwtPayload { sub: string; email: string; }

@ApiTags('Documents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Get()
  @ApiQuery({ name: 'organizationId', required: true, type: String })
  async findAll(@Query('organizationId', ParseUUIDPipe) organizationId: string) {
    return this.documentsService.findAll(organizationId);
  }

  @Get(':id')
  async findById(@Param('id', ParseUUIDPipe) id: string) {
    return this.documentsService.findById(id);
  }

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: JwtPayload,
    @Query('organizationId', ParseUUIDPipe) organizationId: string,
  ) {
    if (!file) throw new BadRequestException('File required');
    if (file.mimetype !== 'application/pdf') {
      throw new BadRequestException('Only PDF files accepted');
    }
    return this.documentsService.upload(user.sub, organizationId, file.originalname, file.buffer);
  }

  @Post(':id/assign')
  async assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignDocumentDto,
  ) {
    return this.documentsService.assignToAssistant(id, dto.assistantId);
  }

  @Post(':id/unassign')
  async unassign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignDocumentDto,
  ) {
    return this.documentsService.unassignFromAssistant(id, dto.assistantId);
  }

  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.documentsService.remove(id);
  }
}
