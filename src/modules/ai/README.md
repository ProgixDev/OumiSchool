# ai Module

Directory: `src/modules/ai`

## Files

- `README.md`
- `ai.controller.ts`
- `ai.routes.ts`
- `ai.service.ts`
- `ai.types.ts`

## Implemented Features

- Service capabilities: chat, getRoleConfig

## Routes

### Route Guards / Middleware

- ai.routes.ts: `router.use(authenticate);`

### POST /ai/chat

- Route file: `ai.routes.ts`
- Controller handler: `chatHandler`
- Expected payload/query/params: body via `AIChatSchema` (fields: messages, role, context)
- Response behavior: 200 OK with `{ success: true, data }`

### GET /ai/config/:role

- Route file: `ai.routes.ts`
- Controller handler: `getConfig`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

## Validation Schemas

- `AIChatMessageSchema`: id, type, content, timestamp
- `AIChatSchema`: messages, role, context
- `AIContextSchema`: childId, childData, subjectId

