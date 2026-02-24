# messaging Module

Directory: `src/modules/messaging`

## Files

- `README.md`
- `messaging.controller.ts`
- `messaging.realtime.ts`
- `messaging.repo.ts`
- `messaging.routes.ts`
- `messaging.service.ts`
- `messaging.types.ts`

## Implemented Features

- Service capabilities: createConversation, getConversation, getUnreadCount, listContacts, listConversations, listMessages, markConversationRead, markMessageRead, sendMessage
- Repository operations: countUnreadByUser, createConversation, createMessage, findConversationById, findConversationsByUserId, findMessageById, findMessagesByConversationId, markConversationRead, markMessageRead

## Routes

### Route Guards / Middleware

- messaging.routes.ts: `conversationsRouter.use(authenticate);`
- messaging.routes.ts: `messagesRouter.use(authenticate);`

### GET /conversations/unread-count | /messages/unread-count

- Route file: `messaging.routes.ts`
- Controller handler: `getUnreadCount`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /conversations/contacts | /messages/contacts

- Route file: `messaging.routes.ts`
- Controller handler: `listContacts`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /conversations/ | /messages/

- Route file: `messaging.routes.ts`
- Controller handler: `listConversations`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /conversations/ | /messages/

- Route file: `messaging.routes.ts`
- Controller handler: `createConversation`
- Expected payload/query/params: body via `CreateConversationSchema` (fields: participantIds)
- Response behavior: 201 Created with `{ success: true, data }`

### GET /conversations/:id | /messages/:id

- Route file: `messaging.routes.ts`
- Controller handler: `getConversation`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### PUT /conversations/:id/mark-read | /messages/:id/mark-read

- Route file: `messaging.routes.ts`
- Controller handler: `markConversationRead`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /conversations/:id/messages | /messages/:id/messages

- Route file: `messaging.routes.ts`
- Controller handler: `listMessages`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /conversations/ | /messages/

- Route file: `messaging.routes.ts`
- Controller handler: `sendMessage`
- Expected payload/query/params: body via `SendMessageSchema` (fields: conversationId, content)
- Response behavior: 201 Created with `{ success: true, data }`

### POST /conversations/:id/read | /messages/:id/read

- Route file: `messaging.routes.ts`
- Controller handler: `markRead`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

## Validation Schemas

- `CreateConversationSchema`: participantIds
- `SendMessageSchema`: conversationId, content

