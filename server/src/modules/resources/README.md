# resources Module

Directory: `src/modules/resources`

## Files

- `README.md`
- `resources.controller.ts`
- `resources.repo.ts`
- `resources.routes.ts`
- `resources.service.ts`
- `resources.types.ts`

## Implemented Features

- Service capabilities: archiveResource, getResource, getResourceWithEntitlement, getSecureDownloadPath, incrementDownload, incrementView, listResources, updateResource, uploadResource
- Repository operations: archiveResource, createResource, findAllForAdmin, findById, findPublished, incrementDownloadCount, incrementViewCount, updateResource

## Access rules

- No parent/child has default access to a resource.
- Access requires a `ResourceEntitlement` (library entitlement for free resources, purchase entitlement for paid resources).
- Free resources must be added via `POST /resources/:id/add-to-library` before download/view.
- Free-library add is allowed only with active subscription + `includesFreeResources=true` and within monthly `maxResourceDownloads` quota (`0` = unlimited).
- Paid resources are never included for free by subscription flags; paid access is granted after purchase entitlement is created.

## Routes

### Route Guards / Middleware

- resources.routes.ts: `router.use(authenticate);`

### GET /resources/

- Route file: `resources.routes.ts`
- Controller handler: `listResources`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### GET /resources/:id

- Route file: `resources.routes.ts`
- Controller handler: `getResource`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /resources/upload

- Route file: `resources.routes.ts`
- Controller handler: `uploadResourceFile`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 201 Created with `{ success: true, data }`

### POST /resources/

- Route file: `resources.routes.ts`
- Controller handler: `uploadResource`
- Expected payload/query/params: body via `UploadResourceSchema` (fields: title, subject, type, fileUrl, fileSize, description, tags, status, isPaid, price)
- Response behavior: 201 Created with `{ success: true, data }`

### PUT /resources/:id

- Route file: `resources.routes.ts`
- Controller handler: `updateResource`
- Expected payload/query/params: body via `UpdateResourceSchema` (fields inferred from schema)
- Response behavior: 200 OK with `{ success: true, data }`

### DELETE /resources/:id

- Route file: `resources.routes.ts`
- Controller handler: `deleteResource`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 204 No Content

### GET /resources/:id/download-secure

- Route file: `resources.routes.ts`
- Controller handler: `downloadSecure`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 302 Redirect

### POST /resources/:id/view

- Route file: `resources.routes.ts`
- Controller handler: `incrementView`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /resources/:id/download

- Route file: `resources.routes.ts`
- Controller handler: `incrementDownload`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

## Validation Schemas

- `UploadResourceMultipartSchema`: title, subject, type, description, tags, status
- `UploadResourceSchema`: title, subject, type, fileUrl, fileSize, description, tags, status, isPaid, price
