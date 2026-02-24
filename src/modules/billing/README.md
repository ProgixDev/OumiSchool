# billing Module

Directory: `src/modules/billing`

## Files

- `README.md`
- `billing.controller.ts`
- `billing.repo.ts`
- `billing.routes.ts`
- `billing.service.ts`
- `billing.types.ts`

## Implemented Features

- Service capabilities: listPayments, processCheckout
- Repository operations: createPayment, findInvoiceById, listPaymentsByParentUserId, markInvoicePaid

## Routes

### Route Guards / Middleware

- billing.routes.ts: `router.use(authenticate, requireRole(UserRole.PARENT));`

### POST /payments/checkout

- Route file: `billing.routes.ts`
- Controller handler: `checkout`
- Expected payload/query/params: body via `CheckoutSchema` (fields: invoiceId, method, reference)
- Response behavior: 201 Created with `{ success: true, data }`

### GET /payments/me

- Route file: `billing.routes.ts`
- Controller handler: `listPayments`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

## Validation Schemas

- `CheckoutSchema`: invoiceId, method, reference

