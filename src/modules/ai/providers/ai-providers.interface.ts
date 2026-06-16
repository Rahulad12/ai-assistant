export interface AiRequest {
  systemPrompt?: string
  messages: AiMessage[]
  model: string
}

export interface AiMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface AiResponse {
  content: string
  model: string
}

export interface AiProvider {
  generateResponse(request: AiRequest): Promise<AiResponse>
}
