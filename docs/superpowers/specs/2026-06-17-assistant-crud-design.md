# Assistant CRUD Module

## Overview
CRUD for assistants within an organization. Each assistant belongs to one org. Members
with `assistant:manage` permission can create/update/delete. All members can list/use.

## Endpoints

| Method | Path | Auth | Permission | Description |
|--------|------|------|------------|-------------|
| `GET` | `/assistants` | JWT | any member | List assistants in user's org |
| `GET` | `/assistants/:id` | JWT | any member | Get single assistant |
| `POST` | `/assistants` | JWT | `assistant:manage` | Create assistant |
| `PATCH` | `/assistants/:id` | JWT | `assistant:manage` | Update assistant |
| `DELETE` | `/assistants/:id` | JWT | `assistant:manage` | Set status to INACTIVE |

## Permission Model
- `assistant:manage` in `Role.permissions` JSON — controls create/update/delete
- `assistant:chat` (already exists) — controls sending messages

## Tenant Isolation
- All endpoints scope to the user's org
- Controller uses `@CurrentUser()` to get user, resolves org via `OrganizationMember`
- Non-members get 403

## Implementation
- `AssistantsService` — CRUD operations with tenant scoping
- `AssistantsController` — 5 endpoints, `@UseGuards(JwtAuthGuard)`
- `AssistantsModule` — wired into `AppModule`
- DTOs: `CreateAssistantDto`, `UpdateAssistantDto`
- Same pattern as `OrganizationsModule`

## Files to Create
- `src/modules/assistants/dto/create-assistant.dto.ts`
- `src/modules/assistants/dto/update-assistant.dto.ts`
- `src/modules/assistants/assistants.service.ts`
- `src/modules/assistants/assistants.service.spec.ts`
- `src/modules/assistants/assistants.controller.ts`
- `src/modules/assistants/assistants.controller.spec.ts`
- `src/modules/assistants/assistants.module.ts`
