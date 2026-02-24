# reviews Module

Directory: `src/modules/reviews`

## Files

- `README.md`
- `reviews.controller.ts`
- `reviews.repo.ts`
- `reviews.routes.ts`
- `reviews.service.ts`
- `reviews.types.ts`

## Implemented Features

- Service capabilities: createReview, listTutorReviews
- Repository operations: aggregateRatingByTutor, createReview, findBySession, findByTutor, updateTutorRating

## Routes

### GET /tutors/:tutorId/reviews

- Route file: `reviews.routes.ts`
- Controller handler: `listTutorReviews`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK with `{ success: true, data }`

### POST /reviews

- Route file: `reviews.routes.ts`
- Controller handler: `createReview`
- Expected payload/query/params: body via `CreateReviewSchema` (fields: tutorId, childId, sessionId, rating, comment)
- Response behavior: 201 Created with `{ success: true, data }`

## Validation Schemas

- `CreateReviewSchema`: tutorId, childId, sessionId, rating, comment

