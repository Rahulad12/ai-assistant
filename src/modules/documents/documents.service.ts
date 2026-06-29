import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { StorageProvider } from './providers/storage-provider.interface';
import { PdfParserService } from './providers/pdf-parser.service';
import { ChunkerService } from './providers/chunker.service';
import type { EmbeddingProvider } from '../rag/providers/embedding-provider.interface';
import { VectorSearchService } from '../rag/providers/vector-search.service';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject('StorageProvider') private readonly storage: StorageProvider,
    private readonly pdfParser: PdfParserService,
    private readonly chunker: ChunkerService,
    @Inject('EmbeddingProvider') private readonly embedder: EmbeddingProvider,
    private readonly vectorSearch: VectorSearchService,
  ) {}

  async findAll(organizationId: string) {
    return this.prisma.document.findMany({ where: { organizationId } });
  }

  async findById(id: string) {
    const doc = await this.prisma.document.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException('Document not found');
    return doc;
  }

  async upload(userId: string, organizationId: string, filename: string, buffer: Buffer) {
    const storageKey = await this.storage.save(filename, buffer, organizationId);
    const document = await this.prisma.document.create({
      data: { organizationId, uploadedById: userId, filename, storageKey },
    });

    this.process(document.id, buffer).catch(() => {
      this.prisma.document.update({ where: { id: document.id }, data: { status: 'FAILED' } });
    });

    return document;
  }

  private async process(documentId: string, buffer: Buffer) {
    try {
      const text = await this.pdfParser.parse(buffer);
      const chunks = this.chunker.chunk(text);
      const embeddings = await this.embedder.embed(chunks);
      await this.vectorSearch.store(documentId, chunks, embeddings);
      await this.prisma.document.update({
        where: { id: documentId },
        data: { status: 'READY', chunkCount: chunks.length },
      });
    } catch {
      await this.prisma.document.update({
        where: { id: documentId },
        data: { status: 'FAILED' },
      });
    }
  }

  async assignToAssistant(documentId: string, assistantId: string) {
    const doc = await this.findById(documentId);
    return this.prisma.documentAssistant.create({
      data: { documentId: doc.id, assistantId },
    });
  }

  async unassignFromAssistant(documentId: string, assistantId: string) {
    await this.findById(documentId);
    await this.prisma.documentAssistant.delete({
      where: { documentId_assistantId: { documentId, assistantId } },
    });
  }

  async remove(id: string) {
    const doc = await this.findById(id);
    await this.storage.delete(doc.storageKey);
    return this.prisma.document.delete({ where: { id } });
  }
}
