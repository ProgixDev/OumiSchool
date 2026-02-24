# payment-methods Module

Directory: `src/modules/payment-methods`

## Files

- `README.md`
- `payment-methods.controller.ts`
- `payment-methods.routes.ts`
- `payment-methods.service.ts`
- `payment-methods.types.ts`

## Implemented Features

- Service capabilities: createPaymentMethod, deletePaymentMethod, listPaymentMethods

## Routes

### Route Guards / Middleware

- payment-methods.routes.ts: `router.use(authenticate, requireRole(UserRole.PARENT));`

### GET /payment-methods/

- Route file: `payment-methods.routes.ts`
- Controller handler: `list`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /payment-methods/

- Route file: `payment-methods.routes.ts`
- Controller handler: `create`
- Expected payload/query/params: body via `CreatePaymentMethodSchema` (fields: type, last4, expiryDate, isDefault)
- Response behavior: 201 Created with `{ success: true, data }`

### DELETE /payment-methods/:id

- Route file: `payment-methods.routes.ts`
- Controller handler: `remove`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 204 No Content

## Validation Schemas

- `CreatePaymentMethodSchema`: type, last4, expiryDate, isDefault

