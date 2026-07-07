# payments Module

Directory: `src/modules/payments`

## Files

- `README.md`
- `payments.controller.ts`
- `payments.repo.ts`
- `payments.routes.ts`
- `payments.service.ts`
- `payments.types.ts`
- `webhook.router.ts`

## Implemented Features

- Service capabilities: createResourceIntent, createSessionIntent, createSubscriptionIntent, getCustomer, getOrder, handleStripeWebhook, issueRefund, listOrders

## Routes

### POST /payments/customer

- Route file: `payments.routes.ts`
- Controller handler: `getCustomer`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: Controller-defined status/body

### POST /payments/sessions/create-intent

- Route file: `payments.routes.ts`
- Controller handler: `createSessionIntent`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: Controller-defined status/body

### POST /payments/resources/create-intent

- Route file: `payments.routes.ts`
- Controller handler: `createResourceIntent`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: Controller-defined status/body
- Business rule: parent must have an active subscription with `includesPaidResources=true` to create a paid-resource intent; payment success then creates resource entitlement.

### POST /payments/subscriptions/create-intent

- Route file: `payments.routes.ts`
- Controller handler: `createSubscriptionIntent`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: Controller-defined status/body

### GET /payments/orders/:id

- Route file: `payments.routes.ts`
- Controller handler: `getOrder`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: Controller-defined status/body

### GET /payments/orders

- Route file: `payments.routes.ts`
- Controller handler: `listOrders`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: Controller-defined status/body

### POST /payments/orders/:id/refund

- Route file: `payments.routes.ts`
- Controller handler: `issueRefund`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: Controller-defined status/body

### POST /payments/webhook/stripe/

- Route file: `webhook.router.ts`
- Controller handler: `(inline handler)`
- Notes: mounted with `express.raw({ type: "application/json" })` before `express.json()` in `src/app.ts`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: Controller-defined status/body

## Validation Schemas

- `CreateResourceIntentSchema`: resourceId
- `CreateSessionIntentSchema`: tutorId, childId, childrenIds, startTime
- `CreateSubscriptionIntentSchema`: planId
