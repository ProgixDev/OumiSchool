# subjects Module

Directory: `src/modules/subjects`

## Files

- `README.md`
- `subjects.controller.ts`
- `subjects.repo.ts`
- `subjects.routes.ts`
- `subjects.service.ts`
- `subjects.types.ts`

## Implemented Features

- Service capabilities: createSubject, deleteSubject, getSubject, listSubjects, updateSubject
- Repository operations: createSubject, deleteSubject, findAll, findById, findByName, updateSubject

## Routes

### GET /subjects/

- Route file: `subjects.routes.ts`
- Controller handler: `listSubjects`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /subjects/:id

- Route file: `subjects.routes.ts`
- Controller handler: `getSubject`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /subjects/

- Route file: `subjects.routes.ts`
- Controller handler: `createSubject`
- Expected payload/query/params: body via `CreateSubjectSchema` (fields: name, color, icon)
- Response behavior: 201 Created with `{ success: true, data }`

### PUT /subjects/:id

- Route file: `subjects.routes.ts`
- Controller handler: `updateSubject`
- Expected payload/query/params: body via `UpdateSubjectSchema` (fields inferred from schema)
- Response behavior: 200 OK with `{ success: true, data }`

### DELETE /subjects/:id

- Route file: `subjects.routes.ts`
- Controller handler: `deleteSubject`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 204 No Content

## Validation Schemas

- `CreateSubjectSchema`: name, color, icon

