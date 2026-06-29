import { Injectable } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { EmbeddingProvider } from './embedding-provider.interface';

@Injectable()
export class GeminiEmbeddingProvider implements EmbeddingProvider {
  readonly dimensions = 768;
  private readonly client: GoogleGenAI;

  constructor() {
    this.client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  }

  async embed(texts: string[]): Promise<number[][]> {
    const result = await this.client.models.embedContent({
      model: 'models/text-embedding-004',
      contents: texts,
    });
    return result.embeddings!.map(e => e.values!);
  }
}
