import { Injectable } from '@nestjs/common';
import { AiProvider } from './ai-providers.interface';

@Injectable()
export class ProviderRegistry {
  private readonly providers = new Map<string, AiProvider>();

  register(name: string, provider: AiProvider) {
    this.providers.set(name, provider);
  }

  get(name: string): AiProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(`AI provider "${name}" is not registered`);
    }
    return provider;
  }
}
