# calendar Module

Directory: `src/modules/calendar`

## Files

- `README.md`
- `calendar.controller.ts`
- `calendar.routes.ts`
- `calendar.service.ts`
- `calendar.types.ts`

## Implemented Features

- Service capabilities: createCalendarEvent, deleteCalendarEvent, getCalendarEvents, updateCalendarEvent

## Routes

### Route Guards / Middleware

- calendar.routes.ts: `router.use(authenticate);`

### GET /calendar/events/

- Route file: `calendar.routes.ts`
- Controller handler: `getEvents`
- Expected payload/query/params: query via `CalendarEventsQuerySchema` (fields: childId, from, to)
- Response behavior: 200 OK with `{ success: true, data }`

### POST /calendar/events/

- Route file: `calendar.routes.ts`
- Controller handler: `createEvent`
- Expected payload/query/params: body via `CreateCalendarEventSchema` (fields: childId, title, description, startTime, endTime, allDay, color)
- Response behavior: 201 Created with `{ success: true, data }`

### PUT /calendar/events/:id

- Route file: `calendar.routes.ts`
- Controller handler: `updateEvent`
- Expected payload/query/params: body via `UpdateCalendarEventSchema` (fields inferred from schema)
- Response behavior: 200 OK with `{ success: true, data }`

### DELETE /calendar/events/:id

- Route file: `calendar.routes.ts`
- Controller handler: `deleteEvent`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 204 No Content

## Validation Schemas

- `CalendarEventsQuerySchema`: childId, from, to
- `CreateCalendarEventSchema`: childId, title, description, startTime, endTime, allDay, color

