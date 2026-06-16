import { GoogleGenAI } from '@google/genai';
import { AiProvider, AiRequest, AiResponse } from './ai-providers.interface';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { ProviderRegistry } from './provider-registry';

@Injectable()
export class GeminiProvider implements AiProvider, OnModuleInit {
  private readonly client: GoogleGenAI;

  constructor(private readonly registry: ProviderRegistry) {
    this.client = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY!,
    });
  }

  onModuleInit() {
    this.registry.register('gemini', this);
  }

  async generateResponse(request: AiRequest): Promise<AiResponse> {
    const contents = request.messages.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

    const response = await this.client.models.generateContent({
      model: request.model,
      contents,
      config: request.systemPrompt
        ? { systemInstruction: request.systemPrompt }
        : undefined,
    });

    return {
      content: response.text || '',
      model: request.model,
    };
  }
}
