# sessions Module

Directory: `src/modules/sessions`

## Files

- `README.md`
- `sessions.controller.ts`
- `sessions.repo.ts`
- `sessions.routes.ts`
- `sessions.service.ts`
- `sessions.types.ts`

## Implemented Features

- Service capabilities: acceptSession, cancelSession, completeSession, getSessionById, listSessions, rejectSession, requestSession, scheduleSession
- Repository operations: createSession, findOverlappingSessions, findSessionById, listSessionsByRole, updateSessionById

## Routes

### Route Guards / Middleware

- sessions.routes.ts: `router.use(authenticate);`

### GET /sessions/

- Route file: `sessions.routes.ts`
- Controller handler: `listSessions`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /sessions/:id

- Route file: `sessions.routes.ts`
- Controller handler: `getSession`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /sessions/request

- Route file: `sessions.routes.ts`
- Controller handler: `requestSession`
- Expected payload/query/params: body via `RequestSessionSchema` (fields: tutorId, childId, childrenIds, startTime)
- Response behavior: 201 Created with `{ success: true, data }`

### POST /sessions/:id/accept

- Route file: `sessions.routes.ts`
- Controller handler: `acceptSession`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /sessions/:id/schedule

- Route file: `sessions.routes.ts`
- Controller handler: `scheduleSession`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /sessions/:id/reject

- Route file: `sessions.routes.ts`
- Controller handler: `rejectSession`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /sessions/:id/cancel

- Route file: `sessions.routes.ts`
- Controller handler: `cancelSession`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /sessions/:id/complete

- Route file: `sessions.routes.ts`
- Controller handler: `completeSession`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

## Validation Schemas

- `RequestSessionSchema`: tutorId, childId, childrenIds, startTime

