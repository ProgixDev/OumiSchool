# notifications Module

Directory: `src/modules/notifications`

## Files

- `README.md`
- `notifications.controller.ts`
- `notifications.repo.ts`
- `notifications.routes.ts`
- `notifications.service.ts`
- `notifications.types.ts`

## Implemented Features

- Service capabilities: createNotification, listNotifications, markAllAsRead, markAsRead
- Repository operations: createNotification, findById, findByUserId, markAllAsReadForUser, markAsRead

## Routes

### Route Guards / Middleware

- notifications.routes.ts: `router.use(authenticate);`

### GET /notifications/

- Route file: `notifications.routes.ts`
- Controller handler: `listNotifications`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /notifications/:id/read

- Route file: `notifications.routes.ts`
- Controller handler: `markRead`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /notifications/read-all

- Route file: `notifications.routes.ts`
- Controller handler: `markAllRead`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK (message: "All notifications marked as read")

## Validation Schemas

- Types file present but no `z.object({...})` schemas were parsed

