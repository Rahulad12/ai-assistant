import { Injectable, OnModuleInit } from '@nestjs/common';
import { AiProvider, AiRequest, AiResponse } from './ai-providers.interface';
import { ProviderRegistry } from './provider-registry';

interface OllamaChatResponse {
  model: string;
  message: { role: string; content: string };
}

@Injectable()
export class OllamaProvider implements AiProvider, OnModuleInit {
  private readonly baseUrl: string;

  constructor(private readonly registry: ProviderRegistry) {
    this.baseUrl = process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434';
  }

  onModuleInit() {
    this.registry.register('ollama', this);
  }

  async generateResponse(request: AiRequest): Promise<AiResponse> {
    const messages: { role: string; content: string }[] = [];

    if (request.systemPrompt) {
      messages.push({ role: 'system', content: request.systemPrompt });
    }

    for (const msg of request.messages) {
      messages.push({ role: msg.role, content: msg.content });
    }

    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: request.model,
        messages,
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as OllamaChatResponse;
    return {
      content: data.message.content,
      model: data.model,
    };
  }
}
