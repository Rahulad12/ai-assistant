# System Architecture

## Data Model (ER Diagram)

```mermaid
erDiagram
    Organization ||--o{ OrganizationMember : has
    Organization ||--o{ Role : has
    Organization ||--o{ Assistant : has
    User ||--o{ OrganizationMember : belongs
    User ||--o{ Conversation : creates
    Role ||--o{ OrganizationMember : defines
    Assistant ||--o{ Conversation : powers
    Conversation ||--o{ Message : contains

    Organization {
        uuid id PK
        string name
        string slug UK
        json settings
    }
    User {
        uuid id PK
        string email UK
        string passwordHash
        string hashedRefreshToken
        boolean isActive
        boolean isVerified
    }
    OrganizationMember {
        uuid id PK
        uuid userId FK
        uuid organizationId FK
        uuid roleId FK
    }
    Role {
        uuid id PK
        uuid organizationId FK
        string systemName
        string displayName
        json permissions
    }
    Assistant {
        uuid id PK
        uuid organizationId FK
        string name
        string description
        string systemPrompt
        string provider
        string model
        enum status
    }
    Conversation {
        uuid id PK
        uuid assistantId FK
        uuid userId FK
        string title
    }
    Message {
        uuid id PK
        uuid conversationId FK
        enum role
        text content
        datetime createdAt
    }
```

---

## Request Flow (Architecture Diagram)

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        A["Mobile / Web App"]
    end

    subgraph Gateway["API Gateway (NestJS)"]
        direction TB
        B["AuthModule\nPOST /auth/register\nPOST /auth/login\nPOST /auth/refresh"]
        C["OrganizationsModule\nGET/PATCH /organizations/:id\nRoles CRUD\nMembers CRUD"]
        D["ConversationsModule\nPOST /conversations\nPOST /:id/messages"]
    end

    subgraph Pipeline["Chat Pipeline (per message)"]
        direction TB
        E["JwtAuthGuard\n(verify token)"]
        F["ConversationsService.findById\n(load conversation + verify\nuser is org member)"]
        G["FirewallService.validate\n(4 checks)"]
        H{"Checks pass?"}
        I["Build AiRequest\n(systemPrompt + history\n+ user message)"]
        J["AiService.chat\n(call provider)"]
        K["Persist Messages\n(USER + ASSISTANT)"]
    end

    subgraph Firewall["Firewall Checks"]
        L["1. Tenant Isolation\nIs user member of\nassistant's org?"]
        M["2. Assistant Status\nIs assistant ACTIVE?"]
        N["3. Prompt Injection\nRegex scan on message"]
        O["4. Permission Check\nDoes role have\nassistant:chat?"]
    end

    subgraph Providers["AI Providers"]
        P["GeminiProvider\n(Google GenAI SDK)"]
        Q["OllamaProvider\n(REST API / local)"]
    end

    subgraph Future["Future"]
        R["RAG\n(DocumentRetriever)"]
    end

    A --> B
    A --> C
    A --> D

    D --> E
    E --> F
    F --> G
    G --> H
    H -->|"blocked"| A
    H -->|"allowed"| I
    I --> J
    J --> K
    K --> A

    G --> L
    G --> M
    G --> N
    G --> O

    J --> P
    J --> Q

    I -.-> R

    style L fill:#ff6b6b,color:#fff
    style M fill:#ff6b6b,color:#fff
    style N fill:#ff6b6b,color:#fff
    style O fill:#ff6b6b,color:#fff
    style H fill:#f0c040,color:#000
```

---

## Sequence Diagram (Chat Message Flow)

```mermaid
sequenceDiagram
    participant User as Client (JWT)
    participant Conv as ConversationsController
    participant ConvSvc as ConversationsService
    participant Fw as FirewallService
    participant AiSvc as AiService
    participant Provider as Gemini / Ollama
    participant DB as PostgreSQL

    User->>Conv: POST /conversations\n{ assistantId, title? }
    Conv->>ConvSvc: create(assistantId, userId, title)
    ConvSvc->>DB: assistant.findUnique(id)
    ConvSvc->>DB: conversation.create(...)
    ConvSvc-->>Conv: { id, assistant, ... }
    Conv-->>User: 201 Created

    User->>Conv: POST /conversations/:id/messages\n{ content }
    Conv->>ConvSvc: findById(id, userId)
    ConvSvc->>DB: conversation.findUnique(id)\n+ include assistant, messages
    ConvSvc->>DB: organizationMember.findUnique\n(userId + orgId)
    ConvSvc-->>Conv: conversation

    Conv->>Fw: validate({ conversation, user, messageContent })
    Fw->>DB: organizationMember.findUnique
    alt not member
        Fw-->>Conv: { allowed: false, "Access denied" }
        Conv-->>User: 403 Forbidden
    end
    Fw->>Fw: check status = ACTIVE
    alt inactive
        Fw-->>Conv: { allowed: false, "Inactive" }
        Conv-->>User: 400 Bad Request
    end
    Fw->>Fw: regex scan message content
    alt injection detected
        Fw-->>Conv: { allowed: false, "Injection detected" }
        Conv-->>User: 400 Bad Request
    end
    Fw->>DB: role.findUnique(roleId)
    alt no assistant:chat permission
        Fw-->>Conv: { allowed: false, "Insufficient" }
        Conv-->>User: 403 Forbidden
    end
    Fw-->>Conv: { allowed: true }

    Conv->>Conv: build AiRequest\nsystemPrompt = assistant.systemPrompt\nmessages = history + user

    Conv->>AiSvc: chat(request, provider)
    AiSvc->>Provider: generateResponse(request)
    Provider-->>AiSvc: { content }
    AiSvc-->>Conv: { content }

    Conv->>ConvSvc: addMessage(id, "USER", content)
    Conv->>ConvSvc: addMessage(id, "ASSISTANT", response)
    ConvSvc->>DB: message.create x2

    Conv-->>User: { role: "assistant", content }
```

---

## Module Dependency Tree

```mermaid
flowchart LR
    AppModule --> DatabaseModule
    AppModule --> AuthModule
    AppModule --> OrganizationsModule
    AppModule --> SecurityModule
    AppModule --> AiModule
    AppModule --> ConversationsModule

    ConversationsModule --> SecurityModule
    ConversationsModule --> AiModule
    ConversationsModule --> ConversationsService

    SecurityModule --> FirewallService
    SecurityModule --> PrismaService

    AiModule --> AiService
    AiModule --> ProviderRegistry
    AiModule --> GeminiProvider
    AiModule --> OllamaProvider

    OrganizationsModule --> OrganizationsService
    OrganizationsModule --> RolesService
    OrganizationsModule --> MembershipService

    AuthModule --> JwtStrategy
    AuthModule --> AuthService

    style AppModule fill:#4a90d9,color:#fff
    style DatabaseModule fill:#4a90d9,color:#fff
    style ConversationsModule fill:#2ecc71,color:#fff
    style SecurityModule fill:#e74c3c,color:#fff
```

---

## Directory Structure

```
src/
├── main.ts
├── app.module.ts
├── common/
│   ├── decorators/
│   │   └── current-user.decorator.ts    # @CurrentUser() param decorator
│   ├── guards/
│   │   ├── jwt-auth.guard.ts             # JWT auth guard
│   │   └── jwt-auth.guard.spec.ts
│   └── strategies/
│       └── jwt.strategy.ts               # Passport JWT strategy
├── database/
│   ├── database.module.ts                # @Global() module
│   └── prisma.service.ts                 # PrismaClient wrapper
├── modules/
│   ├── auth/
│   │   ├── auth.module.ts
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── dto/                          # register, login DTOs
│   │   └── utils/                        # JWT token generators
│   ├── organizations/
│   │   ├── organizations.module.ts
│   │   ├── organizations.controller.ts
│   │   ├── organizations.service.ts
│   │   ├── roles.service.ts
│   │   ├── membership.service.ts
│   │   └── dto/                          # org, role, member DTOs
│   ├── conversations/
│   │   ├── conversations.module.ts
│   │   ├── conversations.controller.ts   # POST /conversations, POST /:id/messages
│   │   ├── conversations.service.ts       # findById, create, addMessage
│   │   └── dto/                          # create-conversation, send-message DTOs
│   ├── security/
│   │   ├── security.module.ts
│   │   └── firewall.service.ts            # 4 checks + system prompt injection
│   ├── ai/
│   │   ├── ai.module.ts
│   │   ├── ai.service.ts                  # delegates to provider via registry
│   │   └── providers/
│   │       ├── ai-providers.interface.ts  # AiRequest, AiResponse, AiProvider
│   │       ├── provider-registry.ts       # Map<string, AiProvider>
│   │       ├── gemini.provider.ts         # Google GenAI SDK
│   │       └── ollama.provider.ts         # Local Ollama REST API
│   └── assistants/                       # (not yet built)
│       └── ...
├── prisma/
│   └── schema.prisma                     # 7 models, 2 enums
└── docs/
    └── superpowers/
        ├── specs/                        # Design specifications
        └── plans/                        # Implementation plans
```

---

## Single Chat Message — End to End Flow

```mermaid
flowchart LR
    S(["🙋 User types\n'What is RAG?'"]) --> A

    subgraph A["1. Auth"]
        direction LR
        A1["JwtAuthGuard\nverifies Bearer token"]
    end

    subgraph B["2. Load Conversation"]
        direction LR
        B1["ConversationsService\n.findById(id, userId)"]
        B2["Check: user is member\nof assistant's org"]
        B3["Returns: conversation\n+ assistant details\n+ message history"]
    end

    subgraph C["3. Firewall (4 checks)"]
        direction TB
        C1["✅ Tenant Isolation\nUser belongs to org?"]
        C2["✅ Assistant Status\nACTIVE?"]
        C3["✅ Prompt Injection\nRegex scan on message"]
        C4["✅ Permission\nRole has assistant:chat?"]
    end

    subgraph D["4. Build AI Request"]
        direction TB
        D1["systemPrompt =\nassistant.systemPrompt\n(e.g. 'You are a RAG expert')"]
        D2["messages =\nhistory + user message"]
        D3["model =\nassistant.model"]
    end

    subgraph E["5. Call AI Provider"]
        direction TB
        E1["AiService.chat(request,\nassistant.provider)"]
        E2["GeminiProvider / OllamaProvider\n.generateResponse()"]
        E3["Returns: { content }"]
    end

    subgraph F["6. Persist & Respond"]
        direction TB
        F1["Save USER message"]
        F2["Save ASSISTANT response"]
        F3["Return to client"]
    end

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F

    C -.->|"❌ Any check fails"| X["Error Response\n400 / 403"]
```

---

## Multi-Tenant Architecture — How Different Organizations Use This

```mermaid
flowchart TB
    subgraph Cloud["Shared Infrastructure (Your Server / Cloud)"]
        DB[("PostgreSQL\n(one database,\nall orgs together)")]
        API["NestJS API\n(single instance)"]
    end

    subgraph OrgA["Organization A\n(e.g. Acme Corp)"]
        U1["User A1\n(admin)"]
        U2["User A2\n(member)"]
        AsstA["Assistant: Sales Bot\nsystemPrompt: 'You are Acme's\nsales assistant'\nprovider: gemini"]
        ConvA["Conversations\nbetween A's users\nand A's assistants"]
    end

    subgraph OrgB["Organization B\n(e.g. Bob's Bakery)"]
        U3["User B1\n(owner)"]
        U4["User B2\n(member)"]
        AsstB["Assistant: Recipe Bot\nsystemPrompt: 'You are Bob's\nbaking expert'\nprovider: ollama"]
        ConvB["Conversations\nbetween B's users\nand B's assistants"]
    end

    subgraph OrgC["Organization C\n(e.g. Charlie Law)"]
        U5["User C1\n(admin)"]
        AsstC["Assistant: Legal Bot\nsystemPrompt: 'You are a\nparalegal assistant'\nprovider: gemini"]
        ConvC["Conversations\nbetween C's users\nand C's assistants"]
    end

    U1 --> API
    U2 --> API
    U3 --> API
    U4 --> API
    U5 --> API

    API --> DB

    API -.->|"Tenant Isolation\n(firewall check 1)"| OrgA
    API -.->|"Tenant Isolation\n(firewall check 1)"| OrgB
    API -.->|"Tenant Isolation\n(firewall check 1)"| OrgC

    subgraph Legend["How Isolation Works"]
        L1["Each user registers → creates org\n(Or gets invited to existing org)"]
        L2["Each assistant belongs to 1 org\n(organizationId field)"]
        L3["Each conversation belongs to 1 org\n(via assistant.organizationId)"]
        L4["Firewall Check 1: When sending a message,\nverify user is member of the\nassistant's org"]
        L5["Org A users CANNOT see/chat with\nOrg B's assistants or conversations"]
    end

    style OrgA fill:#e8f5e9,color:#000
    style OrgB fill:#fff3e0,color:#000
    style OrgC fill:#e3f2fd,color:#000
    style Cloud fill:#f3e5f5,color:#000
```

### Key Multi-Tenant Principles

| Principle | How It's Enforced |
|-----------|-------------------|
| **Data isolation** | Every `Assistant`, `Conversation`, `Message` has an `organizationId` chain back to its org |
| **Authentication** | JWT token identifies the user (`sub` + `email`) |
| **Membership** | `OrganizationMember` table links users to orgs |
| **Access control** | `FirewallService` check #1 verifies user is member before allowing any operation |
| **Permissions** | `Role.permissions` JSON controls what actions a user can take (e.g. `assistant:chat`) |
| **Deployment** | Single API instance + single database serves all orgs — no per-org server needed |

### Onboarding Flow for a New Organization

```mermaid
sequenceDiagram
    participant Owner as New User
    participant API as API
    participant DB as Database

    Owner->>API: POST /auth/register\n{ email, password, orgName }
    API->>DB: Create User
    API->>DB: Create Organization\n(slug = orgName-slugified)
    API->>DB: Create Role "owner"\n(permissions: { all: true })
    API->>DB: Create Role "admin"\n(permissions: { ... })
    API->>DB: Create Role "member"\n(permissions: { ... })
    API->>DB: Create OrganizationMember\n(user + org + owner role)
    API-->>Owner: { user, org, accessToken, refreshToken }

    Owner->>API: POST /assistants\n(once module is built)\n{ name, systemPrompt, model }
    API-->>Owner: { assistant }

    Owner->>API: POST /conversations\n{ assistantId }
    API-->>Owner: { conversation }

    Owner->>API: POST /conversations/:id/messages\n{ content }
    API-->>Owner: { role, content }
```
