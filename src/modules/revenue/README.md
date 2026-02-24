# revenue Module

Directory: `src/modules/revenue`

## Files

- `README.md`
- `revenue.controller.ts`
- `revenue.repo.ts`
- `revenue.routes.ts`
- `revenue.service.ts`
- `revenue.types.ts`

## Implemented Features

- Service capabilities: calculateSessionRevenue, createTutorPayout, getPlatformRevenueSummary, getTutorPayouts, getTutorRevenueBreakdown, getTutorRevenueSummary
- Repository operations: aggregatePlatformRevenue, createPayout, createRevenue, findRevenueBySessionId, findRevenueByTutorId, findRevenueByTutorUserId, listPayoutsByTutorId

## Routes

### Route Guards / Middleware

- revenue.routes.ts: `router.use(authenticate);`

### GET /revenue/tutor/me

- Route file: `revenue.routes.ts`
- Controller handler: `getMyRevenue`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /revenue/tutor/me/breakdown

- Route file: `revenue.routes.ts`
- Controller handler: `getMyRevenueBreakdown`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /revenue/tutor/me/payouts

- Route file: `revenue.routes.ts`
- Controller handler: `getMyPayouts`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /revenue/admin/summary

- Route file: `revenue.routes.ts`
- Controller handler: `getSummary`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /revenue/admin/tutors/:id

- Route file: `revenue.routes.ts`
- Controller handler: `getTutorRevenue`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /revenue/admin/tutors/:id/breakdown

- Route file: `revenue.routes.ts`
- Controller handler: `getTutorRevenueBreakdown`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /revenue/admin/tutors/:id/payouts

- Route file: `revenue.routes.ts`
- Controller handler: `getTutorPayouts`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /revenue/admin/tutors/:id/payouts

- Route file: `revenue.routes.ts`
- Controller handler: `createTutorPayout`
- Expected payload/query/params: body via `CreatePayoutSchema` (fields: amount, method, reference, periodStart, periodEnd, paidAt, status)
- Response behavior: 200 OK with `{ success: true, data }`

## Validation Schemas

- `CreatePayoutSchema`: amount, method, reference, periodStart, periodEnd, paidAt, status

