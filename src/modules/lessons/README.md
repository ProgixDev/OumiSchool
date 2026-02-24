# lessons Module

Directory: `src/modules/lessons`

## Files

- `README.md`
- `lessons.controller.ts`
- `lessons.repo.ts`
- `lessons.routes.ts`
- `lessons.service.ts`
- `lessons.types.ts`

## Implemented Features

- Service capabilities: createLesson, createSeries, deleteLesson, deleteSeries, getLessonById, getSeriesById, getTutorLessonsGrouped, listLessons, listSeries, updateLesson, updateSeries
- Repository operations: createLesson, createSeries, deleteLesson, deleteSeries, findAllLessons, findAllSeries, findLessonById, findSeriesById, findTutorLessonsGrouped, replaceLessonMaterials, updateLesson, updateSeries

## Routes

### GET /lesson-series/ | /lessons/

- Route file: `lessons.routes.ts`
- Controller handler: `listSeries`
- Expected payload/query/params: query via `ListSeriesQuerySchema` (fields: tutorId, subjectId)
- Response behavior: 200 OK with `{ success: true, data }`

### GET /lesson-series/:id | /lessons/:id

- Route file: `lessons.routes.ts`
- Controller handler: `getSeries`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /lesson-series/ | /lessons/

- Route file: `lessons.routes.ts`
- Controller handler: `createSeries`
- Expected payload/query/params: body via `CreateLessonSeriesSchema` (fields: subjectId, title, description)
- Response behavior: 201 Created with `{ success: true, data }`

### PUT /lesson-series/:id | /lessons/:id

- Route file: `lessons.routes.ts`
- Controller handler: `updateSeries`
- Expected payload/query/params: body via `UpdateLessonSeriesSchema` (fields inferred from schema)
- Response behavior: 200 OK with `{ success: true, data }`

### DELETE /lesson-series/:id | /lessons/:id

- Route file: `lessons.routes.ts`
- Controller handler: `deleteSeries`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 204 No Content

### GET /lesson-series/ | /lessons/

- Route file: `lessons.routes.ts`
- Controller handler: `listLessons`
- Expected payload/query/params: query via `ListLessonsQuerySchema` (fields: tutorId, seriesId, subjectId)
- Response behavior: 200 OK with `{ success: true, data }`

### GET /lesson-series/:id | /lessons/:id

- Route file: `lessons.routes.ts`
- Controller handler: `getLesson`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /lesson-series/ | /lessons/

- Route file: `lessons.routes.ts`
- Controller handler: `createLesson`
- Expected payload/query/params: body via `CreateLessonSchema` (fields: subjectId, seriesId, title, description, duration, orderInSeries, materials)
- Response behavior: 201 Created with `{ success: true, data }`

### PUT /lesson-series/:id | /lessons/:id

- Route file: `lessons.routes.ts`
- Controller handler: `updateLesson`
- Expected payload/query/params: body via `UpdateLessonSchema` (fields inferred from schema)
- Response behavior: 200 OK with `{ success: true, data }`

### DELETE /lesson-series/:id | /lessons/:id

- Route file: `lessons.routes.ts`
- Controller handler: `deleteLesson`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 204 No Content

## Validation Schemas

- `CreateLessonSchema`: subjectId, seriesId, title, description, duration, orderInSeries, materials
- `CreateLessonSeriesSchema`: subjectId, title, description
- `ListLessonsQuerySchema`: tutorId, seriesId, subjectId
- `ListSeriesQuerySchema`: tutorId, subjectId

