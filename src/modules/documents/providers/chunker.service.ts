import { Injectable, Optional } from '@nestjs/common';

interface ChunkerOptions {
  chunkSize: number;
  overlap: number;
}

@Injectable()
export class ChunkerService {
  private readonly options: ChunkerOptions;

  constructor(@Optional() options?: ChunkerOptions) {
    this.options = options ?? { chunkSize: 800, overlap: 150 };
  }

  chunk(text: string): string[] {
    if (text.length <= this.options.chunkSize) return [text];

    const chunks: string[] = [];
    let start = 0;

    while (start < text.length) {
      let end = start + this.options.chunkSize;
      if (end < text.length) {
        const lastSpace = text.lastIndexOf(' ', end);
        if (lastSpace > start) end = lastSpace;
      }
      chunks.push(text.slice(start, end).trim());
      start = Math.max(start + 1, end - this.options.overlap);
    }

    if (chunks.length > 1 && chunks[chunks.length - 1].length < 100) {
      const tail = chunks.pop()!;
      chunks[chunks.length - 1] += ' ' + tail;
    }

    return chunks.filter(c => c.length > 0);
  }
}
