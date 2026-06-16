import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { GeminiProvider } from './providers/gemini.provider';
import { OllamaProvider } from './providers/ollama.provider';
import { ProviderRegistry } from './providers/provider-registry';

@Module({
  providers: [AiService, GeminiProvider, OllamaProvider, ProviderRegistry],
  exports: [AiService],
})
export class AiModule {}
