# users Module

Directory: `src/modules/users`

## Files

- `README.md`
- `users.controller.ts`
- `users.repo.ts`
- `users.routes.ts`
- `users.service.ts`
- `users.types.ts`

## Implemented Features

- Service capabilities: changePassword, getCurrentUser, savePushToken, updateProfile
- Repository operations: findByEmail, findById, savePushToken, updateById, updateParentProfileByUserId

## Routes

### Route Guards / Middleware

- users.routes.ts: `router.use(authenticate);`

### GET /users/me

- Route file: `users.routes.ts`
- Controller handler: `getMe`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### PUT /users/me

- Route file: `users.routes.ts`
- Controller handler: `updateMe`
- Expected payload/query/params: body via `UpdateProfileSchema` (fields: firstName, lastName, phone, location)
- Response behavior: 200 OK with `{ success: true, data }`

### PUT /users/me/password

- Route file: `users.routes.ts`
- Controller handler: `changePassword`
- Expected payload/query/params: body via `ChangePasswordSchema` (fields: currentPassword, newPassword)
- Response behavior: 200 OK (message: "Password updated")

### PUT /users/me/push-token

- Route file: `users.routes.ts`
- Controller handler: `savePushToken`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 400 JSON response

## Validation Schemas

- `ChangePasswordSchema`: currentPassword, newPassword
- `UpdateProfileSchema`: firstName, lastName, phone, location

