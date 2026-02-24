# parents Module

Directory: `src/modules/parents`

## Files

- `README.md`
- `parents.controller.ts`
- `parents.repo.ts`
- `parents.routes.ts`
- `parents.service.ts`
- `parents.types.ts`

## Implemented Features

- Service capabilities: assignLessonToChild, createChild, deleteChild, getChildById, getParentProfile, listChildLessons, listChildren, removeLessonFromChild, requestAccountDeletion, updateChild, updateParentAvatar, updateParentProfile
- Repository operations: assignLessonToChild, countUnpaidInvoicesForParent, countUpcomingSessionsForChild, createChild, findChildById, findChildrenByParentId, findLessonById, findParentByUserId, listChildAssignedLessons, removeChildLessonAssignment, requestParentDeletion, softDeleteChild, updateChildById, updateParentByUserId

## Routes

### Route Guards / Middleware

- parents.routes.ts: `router.use(authenticate, requireRole(UserRole.PARENT));`

### GET /parents/me

- Route file: `parents.routes.ts`
- Controller handler: `getProfile`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### PUT /parents/me

- Route file: `parents.routes.ts`
- Controller handler: `updateProfile`
- Expected payload/query/params: body via `UpdateParentProfileSchema` (fields: firstName, lastName, phone, location, avatarUrl, preferredLanguage, timezone, notificationPreferences, privacySettings)
- Response behavior: 200 OK with `{ success: true, data }`

### POST /parents/me/avatar

- Route file: `parents.routes.ts`
- Controller handler: `uploadAvatar`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK (message: "No avatar uploaded")

### POST /parents/me/deletion-request

- Route file: `parents.routes.ts`
- Controller handler: `requestDeletion`
- Expected payload/query/params: body via `RequestDeletionSchema` (fields: reason)
- Response behavior: 200 OK with `{ success: true, data }`

### GET /parents/children

- Route file: `parents.routes.ts`
- Controller handler: `listChildren`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /parents/children

- Route file: `parents.routes.ts`
- Controller handler: `createChild`
- Expected payload/query/params: body via `CreateChildSchema` (fields: name, dateOfBirth, grade)
- Response behavior: 201 Created with `{ success: true, data }`

### GET /parents/children/:id

- Route file: `parents.routes.ts`
- Controller handler: `getChild`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### PUT /parents/children/:id

- Route file: `parents.routes.ts`
- Controller handler: `updateChild`
- Expected payload/query/params: body via `UpdateChildSchema` (fields: name, dateOfBirth, grade)
- Response behavior: 200 OK with `{ success: true, data }`

### GET /parents/children/:id/lessons

- Route file: `parents.routes.ts`
- Controller handler: `listChildLessons`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /parents/children/:id/lessons

- Route file: `parents.routes.ts`
- Controller handler: `assignLessonToChild`
- Expected payload/query/params: body via `AssignChildLessonSchema` (fields: lessonId)
- Response behavior: 201 Created with `{ success: true, data }`

### DELETE /parents/children/:id/lessons/:lessonId

- Route file: `parents.routes.ts`
- Controller handler: `removeLessonFromChild`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 204 No Content

### DELETE /parents/children/:id

- Route file: `parents.routes.ts`
- Controller handler: `deleteChild`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 204 No Content

## Validation Schemas

- `AssignChildLessonSchema`: lessonId
- `CreateChildSchema`: name, dateOfBirth, grade
- `RequestDeletionSchema`: reason
- `UpdateChildSchema`: name, dateOfBirth, grade
- `UpdateParentProfileSchema`: firstName, lastName, phone, location, avatarUrl, preferredLanguage, timezone, notificationPreferences, privacySettings

