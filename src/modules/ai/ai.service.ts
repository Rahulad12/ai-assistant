import { Injectable } from '@nestjs/common';
import { ProviderRegistry } from './providers/provider-registry';
import { AiRequest } from './providers/ai-providers.interface';

@Injectable()
export class AiService {
  constructor(private readonly providers: ProviderRegistry) {}

  async chat(request: AiRequest, providerName: string) {
    const provider = this.providers.get(providerName);
    return provider.generateResponse(request);
  }
}
