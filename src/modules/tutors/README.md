# tutors Module

Directory: `src/modules/tutors`

## Files

- `README.md`
- `tutors.controller.ts`
- `tutors.repo.ts`
- `tutors.routes.ts`
- `tutors.service.ts`
- `tutors.types.ts`

## Implemented Features

- Service capabilities: addAvailabilitySlot, getMyAvailabilityMonthly, getMyAvailabilityWeekly, getTutorAvailability, getTutorAvailabilityMonthly, getTutorAvailabilityWeekly, getTutorEarnings, getTutorProfile, listPublicTutors, listTutorSessions, listTutorStudents, removeAvailabilitySlot, updateAvailabilitySlot, updateTutorProfile
- Repository operations: createAvailabilitySlot, deleteAvailabilitySlot, findAllApproved, findAvailabilityByTutorId, findOverlappingAvailability, findTutorAvailabilityById, findTutorById, findTutorByUserId, findTutorSessions, findTutorStudents, updateAvailabilitySlot, updateTutorByUserId

## Routes

### Route Guards / Middleware

- tutors.routes.ts: `router.use(authenticate);`

### GET /tutors/

- Route file: `tutors.routes.ts`
- Controller handler: `listTutors`
- Expected payload/query/params: query via `ListTutorsQuerySchema` (fields: subject, minRating, maxPrice)
- Response behavior: 200 OK with `{ success: true, data }`

### GET /tutors/:id([0-9a-fA-F-]{36})/availability

- Route file: `tutors.routes.ts`
- Controller handler: `getTutorAvailability`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /tutors/:id([0-9a-fA-F-]{36})/availability/weekly

- Route file: `tutors.routes.ts`
- Controller handler: `getTutorAvailabilityWeekly`
- Expected payload/query/params: query via `WeeklyAvailabilityQuerySchema` (fields: weekStart)
- Response behavior: 200 OK with `{ success: true, data }`

### GET /tutors/:id([0-9a-fA-F-]{36})/availability/monthly

- Route file: `tutors.routes.ts`
- Controller handler: `getTutorAvailabilityMonthly`
- Expected payload/query/params: query via `MonthlyAvailabilityQuerySchema` (fields: month)
- Response behavior: 200 OK with `{ success: true, data }`

### GET /tutors/:id([0-9a-fA-F-]{36})/lessons

- Route file: `tutors.routes.ts`
- Controller handler: `getTutorLessonsGrouped`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: Controller-defined status/body

### GET /tutors/:id([0-9a-fA-F-]{36})

- Route file: `tutors.routes.ts`
- Controller handler: `getTutor`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /tutors/me/students

- Route file: `tutors.routes.ts`
- Controller handler: `listMyStudents`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /tutors/me/sessions

- Route file: `tutors.routes.ts`
- Controller handler: `listMySessions`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /tutors/me/earnings

- Route file: `tutors.routes.ts`
- Controller handler: `getEarnings`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### PUT /tutors/me

- Route file: `tutors.routes.ts`
- Controller handler: `updateMe`
- Expected payload/query/params: body via `UpdateTutorProfileSchema` (fields: bio, hourlyRate, sessionPricing, subjects, languages, location, experience, qualifications)
- Response behavior: 200 OK with `{ success: true, data }`

### POST /tutors/me/availability

- Route file: `tutors.routes.ts`
- Controller handler: `addAvailability`
- Expected payload/query/params: body via `AvailabilitySlotSchema` (fields: dayOfWeek, startTime, endTime)
- Response behavior: 201 Created with `{ success: true, data }`

### PUT /tutors/me/availability/:id

- Route file: `tutors.routes.ts`
- Controller handler: `updateAvailability`
- Expected payload/query/params: body via `AvailabilitySlotSchema` (fields: dayOfWeek, startTime, endTime)
- Response behavior: 200 OK with `{ success: true, data }`

### DELETE /tutors/me/availability/:id

- Route file: `tutors.routes.ts`
- Controller handler: `removeAvailability`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 204 No Content

### GET /tutors/me/availability/weekly

- Route file: `tutors.routes.ts`
- Controller handler: `getMyAvailabilityWeekly`
- Expected payload/query/params: query via `WeeklyAvailabilityQuerySchema` (fields: weekStart)
- Response behavior: 200 OK with `{ success: true, data }`

### GET /tutors/me/availability/monthly

- Route file: `tutors.routes.ts`
- Controller handler: `getMyAvailabilityMonthly`
- Expected payload/query/params: query via `MonthlyAvailabilityQuerySchema` (fields: month)
- Response behavior: 200 OK with `{ success: true, data }`

## Validation Schemas

- `AvailabilitySlotSchema`: dayOfWeek, startTime, endTime
- `ListTutorsQuerySchema`: subject, minRating, maxPrice
- `MonthlyAvailabilityQuerySchema`: month
- `UpdateTutorProfileSchema`: bio, hourlyRate, sessionPricing, subjects, languages, location, experience, qualifications
- `WeeklyAvailabilityQuerySchema`: weekStart

