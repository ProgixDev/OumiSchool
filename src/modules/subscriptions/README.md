# subscriptions Module

Directory: `src/modules/subscriptions`

## Files

- `README.md`
- `subscriptions.controller.ts`
- `subscriptions.repo.ts`
- `subscriptions.routes.ts`
- `subscriptions.service.ts`
- `subscriptions.types.ts`

## Implemented Features

- Service capabilities: cancelSubscription, createSubscription, getCurrentSubscription, listInvoices, listPlans
- Repository operations: createInvoice, findActiveSubscriptionByParentId, findPlanById, findSubscriptionByParentId, listActivePlans, listInvoicesByParentId, markSubscriptionExpired, updateSubscriptionById, upsertSubscriptionForParent

## Routes

### Route Guards / Middleware

- subscriptions.routes.ts: `router.use(authenticate, requireRole(UserRole.PARENT));`

### GET /subscriptions/plans

- Route file: `subscriptions.routes.ts`
- Controller handler: `listPlans`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /subscriptions/

- Route file: `subscriptions.routes.ts`
- Controller handler: `createSubscription`
- Expected payload/query/params: body via `CreateSubscriptionSchema` (fields: planId)
- Response behavior: 201 Created with `{ success: true, data }`

### GET /subscriptions/me

- Route file: `subscriptions.routes.ts`
- Controller handler: `getMySubscription`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /subscriptions/cancel

- Route file: `subscriptions.routes.ts`
- Controller handler: `cancelSubscription`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /subscriptions/invoices/me

- Route file: `subscriptions.routes.ts`
- Controller handler: `listInvoices`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

## Validation Schemas

- `CreateSubscriptionSchema`: planId

