# admin Module

Directory: `src/modules/admin`

## Files

- `README.md`
- `admin.controller.ts`
- `admin.repo.ts`
- `admin.routes.ts`
- `admin.service.ts`
- `admin.types.ts`

## Implemented Features

- Service capabilities: approveTutor, archiveResource, createAdminParent, createAdminStudent, createAdminTutor, deactivateStudent, deactivateTutor, getCommission, getOverviewMetrics, getParentDetail, getStudentDetail, getTutorDetail, listAllParents, listAllResources, listAllTutors, listPendingTutors, listStudents, reactivateStudent, rejectTutor, updateCommission, updateParentStatus, updateResourceStatus, updateTutorStatus
- Repository operations: aggregateRevenueSummary, archiveResource, computePlatformSatisfactionRate, countActiveParents, countActiveSessions, countActiveSubscriptions, countAllTutors, countPendingTutors, countResources, countSessions, countSessionsToday, countStudents, countTutors, countUsers, deactivateStudent, findAllParents, findAllResources, findAllStudents, findAllTutors, findAllTutorsEnriched, findParentByIdForAdmin, findPendingTutors, findRecentActivity, findResourceById, findStudentById, findTutorByIdForAdmin, findUpcomingClasses, getClassesScheduledPerDay, getOrCreatePlatformSetting, reactivateStudent, updateCommissionPct, updateResourceStatus, updateTutorApproval, updateUserStatus

## Routes

### Route Guards / Middleware

- admin.routes.ts: `router.use(authenticate, requireRole(UserRole.ADMIN));`

### GET /admin/overview

- Route file: `admin.routes.ts`
- Controller handler: `getOverview`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /admin/tutors

- Route file: `admin.routes.ts`
- Controller handler: `listTutors`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /admin/tutors/pending

- Route file: `admin.routes.ts`
- Controller handler: `listPendingTutors`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /admin/tutors/:id

- Route file: `admin.routes.ts`
- Controller handler: `getTutorDetail`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /admin/tutors/:id/approve

- Route file: `admin.routes.ts`
- Controller handler: `approveTutor`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /admin/tutors/:id/reject

- Route file: `admin.routes.ts`
- Controller handler: `rejectTutor`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /admin/tutors/:id/deactivate

- Route file: `admin.routes.ts`
- Controller handler: `deactivateTutor`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /admin/parents

- Route file: `admin.routes.ts`
- Controller handler: `listParents`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /admin/parents/:id

- Route file: `admin.routes.ts`
- Controller handler: `getParentDetail`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /admin/parents/:id/activate

- Route file: `admin.routes.ts`
- Controller handler: `activateParent`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /admin/parents/:id/suspend

- Route file: `admin.routes.ts`
- Controller handler: `suspendParent`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /admin/students

- Route file: `admin.routes.ts`
- Controller handler: `listStudents`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /admin/students

- Route file: `admin.routes.ts`
- Controller handler: `createAdminStudent`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 201 Created with `{ success: true, data }`

### GET /admin/students/:id

- Route file: `admin.routes.ts`
- Controller handler: `getStudentDetail`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /admin/students/:id/deactivate

- Route file: `admin.routes.ts`
- Controller handler: `deactivateStudent`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /admin/students/:id/reactivate

- Route file: `admin.routes.ts`
- Controller handler: `reactivateStudent`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /admin/tutors

- Route file: `admin.routes.ts`
- Controller handler: `createAdminTutor`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 201 Created with `{ success: true, data }`

### POST /admin/parents

- Route file: `admin.routes.ts`
- Controller handler: `createAdminParent`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 201 Created with `{ success: true, data }`

### POST /admin/parents/:id/deactivate

- Route file: `admin.routes.ts`
- Controller handler: `deactivateParent`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /admin/resources

- Route file: `admin.routes.ts`
- Controller handler: `listResources`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### PUT /admin/resources/:id/status

- Route file: `admin.routes.ts`
- Controller handler: `updateResourceStatus`
- Expected payload/query/params: body via `UpdateResourceStatusSchema` (fields: status)
- Response behavior: 200 OK with `{ success: true, data }`

### POST /admin/resources/:id/archive

- Route file: `admin.routes.ts`
- Controller handler: `archiveResource`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /admin/settings/commission

- Route file: `admin.routes.ts`
- Controller handler: `getCommission`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### PUT /admin/settings/commission

- Route file: `admin.routes.ts`
- Controller handler: `updateCommission`
- Expected payload/query/params: body via `UpdateCommissionSchema` (fields: commissionPct)
- Response behavior: 200 OK with `{ success: true, data }`

## Validation Schemas

- `UpdateCommissionSchema`: commissionPct
- `UpdateResourceStatusSchema`: status

