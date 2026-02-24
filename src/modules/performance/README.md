# performance Module

Directory: `src/modules/performance`

## Files

- `README.md`
- `performance.controller.ts`
- `performance.repo.ts`
- `performance.routes.ts`
- `performance.service.ts`
- `performance.types.ts`

## Implemented Features

- Service capabilities: getChildPerformance, getRecommendations, listChildActivities, recordActivity
- Repository operations: aggregateBySubject, countAttended, countAttendedByChild, createRecord, findByChild, findByChildAndSubject, findDistinctSubjectsByChild, refreshChildAggregates

## Routes

### Route Guards / Middleware

- performance.routes.ts: `router.use(authenticate);`

### GET /children/:childId/performance

- Route file: `performance.routes.ts`
- Controller handler: `getPerformance`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /children/:childId/recommendations

- Route file: `performance.routes.ts`
- Controller handler: `getRecommendations`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /children/:childId/activities

- Route file: `performance.routes.ts`
- Controller handler: `listActivities`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /children/:childId/activities

- Route file: `performance.routes.ts`
- Controller handler: `recordActivity`
- Expected payload/query/params: body via `RecordActivitySchema` (fields: subjectId, activityType, title, score, attended, recordedAt)
- Response behavior: 201 Created with `{ success: true, data }`

## Validation Schemas

- `RecordActivitySchema`: subjectId, activityType, title, score, attended, recordedAt

