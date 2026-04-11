# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Self-Directed Sessions Backend (C11):** Calendar events can now represent autonomous child study sessions with attached resources
  - New `CalendarEventResource` join model linking `CalendarEvent` to `Resource` (cascade delete, unique constraint per pair)
  - `CalendarEvent` extended with `type String @default("event")` (values: `event | self_directed`) and `subjectId String?` (soft reference to `Subject.id`, no FK per project convention)
  - New `CalendarEventType` enum in `src/shared/constants/enums.ts`
  - New `GET /calendar/events/:id` endpoint — returns single event with resources, validates child access
  - `createCalendarEvent` and `updateCalendarEvent` accept `type`, `subjectId`, and `resourceIds[]`; resource links are created/replaced inside a transaction
  - `getCalendarEvents` fetches sessions and calendar events in parallel (`Promise.all`); all events now include `resources[]` and `subjectId`; uses new `resolveChildId` utility to resolve child from parent context
  - New `src/shared/utils/resolveChildId.ts` — resolves a `childId` for the authenticated user based on role (parent's first child if no ID supplied)

- **Mini-Games as Separate Resource Category (C10):** Interactive resources can now be tagged as mini-games by admins, routing them to the child Games tab instead of the library
  - `isGame Boolean @default(false)` added to `Resource` model with index (`bunx prisma db push`)
  - `GET /resources?isGame=true` returns only game-tagged resources; default queries exclude games (`isGame: false` applied in `findPublished`)
  - `PUT /resources/:id` accepts `isGame` — admin-only guard enforced at service layer; validates `type === "interactive"`; prevents changing type away from `interactive` on already-tagged resources

- **Auto-Record Progress on Resource Completion (C8):** When a child opens a resource, a `PerformanceRecord` is automatically created with `activityType: "resource"`, the resource title, resolved `subjectId`, and `attended: true`
  - New `POST /resources/:id/record-view` endpoint — accessible only to authenticated child users
  - Added `RESOURCE: "resource"` to `ActivityType` enum and `RecordActivitySchema`
  - Same-day deduplication inside a transaction (UTC day boundary) prevents duplicate records
  - Subject name → Subject UUID resolution via shared `findSubject()` helper
  - `getRecommendations` excludes resource records from scoring to avoid false "needs improvement" flags
  - `aggregateBySubject` repo function accepts optional `excludeActivityType` filter

- **Parent AI — Full Tutor-Level Capabilities (P6):** Parent AI config now has content creation capabilities matching the tutor — `canGenerateMaterials: true`, `canAnswerSubjectQuestions: true`
  - System prompt extended with lesson plan structure, progressive exercises, answer keys, quiz formats (QCM, fill-in-the-blank, problems, oral), and grade-level adaptation
  - 4 new quick prompts added: "Créer un plan de leçon", "Générer des exercices", "Créer un quiz", "Trouver des ressources"
  - Existing performance analysis capabilities preserved unchanged

- **Tutor Payout Methods (T3):** Tutors can now manage their payout methods via `GET/POST/DELETE /tutors/me/payout-methods`
  - New `TutorPayoutMethod` Prisma model with `tutorId`, `type` (bank_transfer/paypal/mobile_money), `label`, `accountDetails` (Json), `isDefault`
  - Routes added to existing `tutors.routes.ts` under `/me/payout-methods`, guarded by `requireRole(TUTOR)`
  - Default-swap via transaction on create; atomic `deleteMany` with ownership check on delete

- **Resource Grade Filtering (C3, C9):** Resources can now have an optional `grade` field — child library auto-filters to the child's grade level, showing only grade-appropriate and universal ("Tous niveaux") resources
  - Added `grade String?` column to Resource model with database index
  - `GET /resources` accepts `grade` query parameter
  - Resource upload/update endpoints accept `grade` field
  - Login response now includes `child` relation with `grade` for child users

### Added

- README.md documentation files added to `src/modules/payments/` and `src/modules/resources/`

### Changed

- **Resource Entitlement as Sole Access Gate:** Removed subscription-plan-based access paths for resources — all resources (free and paid) now require an explicit `ResourceEntitlement` record to download, view, or generate a view token
  - `downloadResource()`, `generateViewToken()`, and `getResourceWithEntitlement()` unified under entitlement-only check; `isPlatformResource` branches and plan-flag checks (`includesFreeResources`, `includesPaidResources`) removed
  - Free resources without entitlement now return `"Ajoutez cette ressource gratuite à votre bibliothèque avant d'y accéder."` instead of a plan error
  - `addToLibrary()` now calls `checkFreeLibraryAddQuota()` before creating the entitlement and `incrementFreeLibraryAddQuota()` after to enforce per-parent quota

### Fixed

- **Calendar Event Overlap Detection:** `createCalendarEvent` and `updateCalendarEvent` now reject time conflicts for the child
  - New `resolveRange()` helper validates ISO date values, enforces end-after-start, and caps session duration at 3 hours (throws `ValidationError` otherwise)
  - New `assertNoChildScheduleOverlap()` checks for conflicts against both `Session` (active statuses: ACCEPTED, SCHEDULED, COMPLETED) and `CalendarEvent` tables using half-open interval overlap; throws `ConflictError` on collision; `excludeCalendarEventId` param prevents self-conflict during updates

- **Tutor Resources Free by Default (T1, T7):** Server now enforces `isPaid=false, price=null` for all tutor-uploaded resources — `uploadResource()` and `updateResource()` override any client-supplied `isPaid`/`price` when the uploader role is `TUTOR`; admin-uploaded resources retain full pricing support

- **Tutor Session Filtering (T8):** `findTutorSessions` now restricts results to active statuses (`REQUESTED`, `ACCEPTED`, `PENDING_PAYMENT`, `SCHEDULED`) — previously returned all sessions including CANCELLED and REJECTED, inflating tutor dashboard week/today counts

- **Interactive Resource Viewer:** Removed `Content-Security-Policy` header from interactive resource responses — `helmet()` default CSP (`script-src 'self'`) was blocking inline scripts and `onclick` handlers in the Android WebView, causing interactive HTML activities to load without JavaScript execution

- **AI Chat Privacy (Critical):** Sessions are now filtered by `role` in addition to `userId` — parents no longer see tutor conversations and vice versa
  - `listSessions()` filters by `userId + role + status`
  - `getSession()` validates `role` ownership before returning session data
  - `deleteSession()` scoped to the authenticated user's role
  - `getOrCreateSession()` verifies `role` match when reusing an existing session
  - All controllers enforce `req.user.role` from JWT — client-supplied `role` in request body is overridden server-side to prevent spoofing
  - `createSessionHandler` also enforces `req.user.role` over body payload

### Changed

- Replaced `@@index([userId, status])` with `@@index([userId, role, status])` on `ChatSession` for optimized role-scoped queries
