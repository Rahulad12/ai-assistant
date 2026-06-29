import { Injectable } from '@nestjs/common';

@Injectable()
export class PdfParserService {
  async parse(buffer: Buffer): Promise<string> {
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => (item as any).str || '').join(' '));
    }
    return pages.join('\n');
  }
}
