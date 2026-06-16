# AI Firewall + Chat Pipeline

## Overview

The AI Firewall is a pre-flight pipeline that intercepts every chat message, performs security
checks, enriches the request with the assistant's system prompt, and forwards to the AI provider.
All pre-flight logic — security validation, system prompt injection, and future RAG — lives in one
place rather than spread across guards, interceptors, and services.

## Architecture

```
Client → POST /conversations/:id/messages
  → ConversationsController (JWT-guarded)
    → ConversationsService (load conversation + verify membership)
      → FirewallService (4 checks + system prompt injection)
        → AiService → ProviderRegistry → AiProvider
          → response persisted as Message → returned
```

## Components

### ConversationsService (new)
- `findById(id: string, userId: string)` — load conversation with assistant and messages
  (ordered by `createdAt`). Verify `user` is a member of the organization that owns the
  conversation's assistant. Throw `NotFoundException` or `ForbiddenException`.
- `create(assistantId: string, userId: string, title?: string)` — create a new conversation.
  Verify the assistant exists and is `ACTIVE`.
- `getMessages(conversationId: string)` — return ordered messages for building history.

### ConversationsController (new)
- `POST /conversations` — `{ assistantId: string, title?: string }` → create conversation
- `POST /conversations/:id/messages` — `{ content: string }` → send message, run firewall, get
  AI response
- Both endpoints use `@UseGuards(JwtAuthGuard)` and `@CurrentUser()`

Old `/ai/chat` endpoint is removed.

### FirewallService (new — `src/modules/security/firewall.service.ts`)

Single entry point: `validate(...)` → returns `FirewallResult`.

```typescript
interface FirewallContext {
  conversation: Conversation & { assistant: Assistant };
  user: { sub: string; email: string };
  messageContent: string;
}

interface FirewallResult {
  allowed: boolean;
  reason?: string;
}
```

#### Check 1 — Tenant Isolation
Verify the conversation's `assistant.organizationId` matches an organization where the user is a
member. Uses `PrismaService.organizationMember.findUnique({ userId, organizationId })`.

#### Check 2 — Assistant Status
Return `{ allowed: false, reason: 'Assistant is inactive' }` if
`assistant.status !== 'ACTIVE'`.

#### Check 3 — Prompt Injection Detection
Scan `messageContent` against these regex patterns (enabled via
`FIREWALL_INJECTION_CHECK=true`, default `true`):

| Pattern | Target |
|---------|--------|
| `ignore\s+(previous\|all\|above)\s+instructions` | Instruction override |
| `you\s+are\s+(now\|free\||no longer\s+(bound\|restricted\|limited))` | Role-play escape |
| `system\s+prompt` | System prompt leak |
| `forget\|forget\s+(everything\|all\|previous)` | Memory wipe |
| `(.*\s*){10,}[A-Za-z0-9+/]{40,}={0,2}\s*` | Base64 / encoded payloads |
| `.{10001,}` | Message exceeds `FIREWALL_MAX_MESSAGE_LENGTH` (default 10000) |

On match: return `{ allowed: false, reason: 'Prompt injection detected: <pattern name>' }`.

#### Check 4 — Policy Validation
Check the user's role in the organization has `assistant:chat` permission. If the role's
`permissions` JSON does not contain `{ "assistant:chat": true }`, block.

---

### System Prompt Injection

After all checks pass, the controller builds the `AiRequest`:

```typescript
const request: AiRequest = {
  systemPrompt: assistant.systemPrompt || undefined,
  model: assistant.model,  // use assistant's configured model, not hardcoded
  messages: [
    // conversation history (existing messages)
    ...history.map(m => ({ role: m.role.toLowerCase(), content: m.content })),
    // current user message
    { role: 'user', content: messageContent },
  ],
};
```

The `AiRequest.systemPrompt` field is already supported by `GeminiProvider` (maps to
`systemInstruction`) and `OllamaProvider`.

The assistant's `provider` field determines which AiProvider to use (e.g., `'gemini'`,
`'ollama'`).

---

### Message Persistence

After the AI responds, both the user message and the assistant response are persisted:
- Save user message with `role: USER`
- Save assistant response with `role: ASSISTANT`

Use `PrismaService.message.create()` inside the conversation.

---

### RAG Extension (future)

When RAG is added, the pipeline will be extended at the system prompt injection step:
1. After loading the assistant's `systemPrompt`
2. Call a `DocumentRetriever` to fetch relevant documents for the user's query
3. Append document excerpts into the system prompt as context

No structural changes needed — `AiRequest.systemPrompt` is a string that can be extended.

---

### Error Handling

| Scenario | HTTP | Body |
|----------|------|------|
| Conversation not found | 404 | `{ message: "Conversation not found" }` |
| Not a member of org | 403 | `{ message: "Access denied" }` |
| Assistant inactive | 400 | `{ message: "Assistant is inactive" }` |
| Injection detected | 400 | `{ message: "Prompt injection detected", reason: "..." }` |
| Permission denied | 403 | `{ message: "Insufficient permissions" }` |
| AI provider error | 502 | `{ message: "AI provider error" }` |

---

### Configuration (env vars)

| Variable | Default | Description |
|----------|---------|-------------|
| `FIREWALL_INJECTION_CHECK` | `true` | Enable/disable prompt injection detection |
| `FIREWALL_INJECTION_SENSITIVITY` | `normal` | `normal` or `strict` (strict adds more patterns) |
| `FIREWALL_MAX_MESSAGE_LENGTH` | `10000` | Max characters per message |

---

### Files to Create / Modify

| Action | File |
|--------|------|
| **Create** | `src/modules/conversations/conversations.service.ts` |
| **Create** | `src/modules/conversations/conversations.service.spec.ts` |
| **Create** | `src/modules/conversations/conversations.controller.ts` |
| **Create** | `src/modules/conversations/conversations.controller.spec.ts` |
| **Create** | `src/modules/conversations/conversations.module.ts` |
| **Create** | `src/modules/conversations/dto/create-conversation.dto.ts` |
| **Create** | `src/modules/conversations/dto/send-message.dto.ts` |
| **Create** | `src/modules/security/firewall.service.ts` |
| **Create** | `src/modules/security/firewall.service.spec.ts` |
| **Create** | `src/modules/security/security.module.ts` |
| **Modify** | `src/app.module.ts` — add ConversationsModule and SecurityModule |
| **Delete** | `src/modules/ai/ai.controller.ts` — remove old `/ai/chat` |
| **Delete** | `src/modules/ai/dto/chat.dto.ts` — no longer needed |

### Implementation Order

1. ConversationsService + DTOs + tests
2. FirewallService + tests
3. ConversationsController + tests + ConversationsModule + SecurityModule
4. Wire modules into AppModule, remove old `/ai/chat` endpoint
5. Full build + test verification
