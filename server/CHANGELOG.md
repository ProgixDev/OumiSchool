# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.4.1] - 2026-04-24

### Added

- **Tutor payout system — Stripe Connect Express + PayPal Payouts foundation:** End-to-end rewrite of the payout flow. Tutor-requested + admin-approved, €50 minimum, 7-day hold, tutor absorbs provider fees, EUR only.
  - Prisma schema — `Tutor.stripeConnectAccountId` / `stripeConnectStatus` / `stripeConnectOnboardedAt`; `TutorPayoutMethod.type` narrowed to `stripe_connect` | `paypal` with encrypted `accountDetails` JSON; `Payout` gained `provider`, `providerRef`, `providerFee`, `methodId`, `requestedAt`, `approvedAt`, `failedAt`, `failureReason` and `PENDING` / `PROCESSING` / `CANCELLED` statuses; new `PayoutRevenue` join table (`revenueId @unique`) enforces each `Revenue` row consumed by ≤1 `Payout`; `PlatformSetting.minPayoutAmount` (5000 cents) + `holdPeriodDays` (7).
  - New `src/modules/payouts/` module — `payouts.service.ts` orchestrator (`computeAvailableBalance`, `requestPayout` with atomic tx locking eligible revenue, `approvePayout` provider dispatch, `cancelPayout` releasing locks, `markPaid`, `markFailed`, `retryPayout`); Stripe Connect provider (`createConnectAccount` with `transfers` + `card_payments` capabilities required for FR, `createOnboardingLink`, `executeTransfer`, `syncAccountStatus` with `resource_missing` recovery); PayPal Payouts provider (OAuth2 token cache, `createBatchPayout`, `getBatchStatus`, webhook signature verification).
  - Webhook endpoints — `/webhooks/stripe` (account.updated, transfer.paid/failed/reversed) and `/webhooks/paypal` (PAYOUTS-ITEM.SUCCEEDED/FAILED/BLOCKED/RETURNED, PAYOUTSBATCH.DENIED) mounted with raw body before `express.json()`.
  - Tutor routes — `POST /tutors/me/stripe-connect/onboarding`, `GET /tutors/me/stripe-connect/status`, `GET /tutors/me/payouts/balance`, `POST /tutors/me/payouts/request`, `POST /tutors/me/payouts/:id/cancel` — mounted **before** `/tutors` router to avoid prefix collision.
  - Admin routes — `GET /admin/payouts`, `GET /admin/payouts/:id`, `POST /admin/payouts/:id/approve`, `POST /admin/payouts/:id/cancel`, `POST /admin/payouts/:id/retry`, `POST /admin/payouts/:id/mark-paid` (manual reconciliation when webhook missed).
  - `PAYPAL_PAYOUTS_ENABLED` kill switch — rejects PayPal method creation, payout request, and payout approval when `false`. `balance` response exposes `paypalEnabled` so clients can gate UI.
- **AES-256-GCM field encryption:** New `src/shared/crypto/field-encryption.ts` — `encryptField`/`decryptField` using `FIELD_ENCRYPTION_KEY` (base64 32 bytes). PayPal email encrypted at rest in `TutorPayoutMethod.accountDetails`; decrypted only during provider dispatch.
- **Admin can tag resources as games at create time (V3-C5):** `UploadResourceMultipartSchema` gained `isGame: z.boolean().optional()`; `uploadResource` service enforces admin-only + interactive-only (mirrors update-flow guard); existing edit flow untouched.

### Changed

- **Admin-created legacy payouts** — `admin.repo.createTutorPayout` no longer writes the removed `Payout.method` string column; the free-form method label is folded into `reference` and `provider` is set to `manual`. Existing `POST /admin/tutors/:id/payouts` endpoint kept for now (deprecation scheduled).
- **Revenue repo** — `payoutInclude` now includes the `method` relation so client UI can render the method label without extra queries.
- **Seed** — no payout method, no Stripe Connect account, and no fake `acct_test_*` id are seeded anymore; tutor completes real Stripe Connect onboarding in test mode on first use. Two historical `provider: "manual"` payout records preserved so the history UI has content.

### Environment

- `FIELD_ENCRYPTION_KEY` (required) — base64-encoded 32-byte key for PayPal email encryption.
- `STRIPE_WEBHOOK_SECRET` — CLI-issued in dev (`stripe listen`), dashboard-issued in prod.
- `STRIPE_CONNECT_COUNTRY` (default `FR`), `STRIPE_CONNECT_REFRESH_URL`, `STRIPE_CONNECT_RETURN_URL`.
- `PAYPAL_PAYOUTS_ENABLED` (default `true`; set `false` to disable entirely).
- `PAYPAL_BASE_URL`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`.

## [0.4.0] - 2026-04-18

### Added

- **Lesson Material Entitlement Locking (V3):** Lesson materials now carry a server-computed `locked` flag so children never see resources their parent doesn't own
  - `LessonMaterial.locked Boolean @default(false)` added to schema
  - `createLesson` / `updateLesson` annotate each material via new `annotateMaterialsWithEntitlement` helper — ADMIN and resource uploaders (tutors attaching their own) are always unlocked, everyone else gets checked against `ResourceEntitlement` (parent-resolved)
  - `createLesson` service signature gained `role` parameter; controller forwards `req.user.role`
  - Lesson response now includes the author `user { id, email, role, parent { firstName, lastName }, tutor { firstName, lastName } }` so admin web UI can display the creator

- **Grade Filter on `GET /lessons` (V3-P4b):** `ListLessonsQuerySchema` and `findAllLessons` now accept an optional `grade` parameter so the mobile picker can show only lessons matching the child's grade

- **Expanded Lesson Catalog (V3-P4b):** Seed now generates 108 additional platform lessons covering every grade (CP, CE1, CE2, CM1, CM2, 6ème, 5ème, 4ème, 3ème) × core subject (Math, Français, Sciences, Anglais) — 3 lessons per combo — so the parent "assigner leçon" list is no longer empty outside CE2/CM1

- **Supabase Storage for File Uploads:** All resource and avatar uploads now go through Supabase Storage instead of local disk (`5c0c00d`)
  - New `src/shared/storage/` module wrapping upload, signed-URL, delete, and metadata operations
  - Multer switched to memory storage; static `/uploads` serving and its direct-access guard removed from `app.ts`
  - Resources upload under `resources/` bucket key; downloads served via short-lived signed URLs; interactive HTML served inline via buffer fetch so CSP can be stripped
  - New `signAvatarsMiddleware` rewrites `avatarUrl` fields in JSON responses to signed URLs; previous avatars deleted on replace
  - Seed wipes the resources bucket and uploads `prisma/seed-assets/` before inserting rows
  - `.env.example` gained `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`

- **Parent & Tutor Lesson Authorship:** Lessons are no longer tutor-exclusive — both parents and tutors can now create, edit, and delete their own reusable lessons
  - `Lesson` model: `tutorId` replaced with `userId` (FK to `User`), lesson ownership derived from the authenticated user's role
  - `Lesson.grade String?` added — free-form grade level (e.g. "CE2", "CM1") matching the `Resource.grade` pattern
  - `POST /lessons`, `PUT /lessons/:id`, `DELETE /lessons/:id` now accept `PARENT`, `TUTOR`, and `ADMIN` roles; ownership check switched from `tutorId` → `userId` equality
  - New `GET /lessons/my` — returns the caller's own lessons (any role)
  - New `GET /lessons/:id/usage` — returns `{ calendarEventCount: number }` so clients can warn before editing a lesson that's already scheduled
  - `ListLessonsQuerySchema`: `tutorId` filter renamed to `userId`
  - Tutor series ownership (`LessonSeries.tutorId`) still validated when `seriesId` is provided on create

- **Lesson ↔ Calendar Event Integration:** `CalendarEvent` gained an optional `lessonId` reference so scheduled self-directed sessions can carry reusable lesson content
  - New `lessonId String?` column on `CalendarEvent` with index and FK relation to `Lesson`
  - `CreateCalendarEventSchema` and `UpdateCalendarEventSchema` accept `lessonId` (nullable on update to allow clearing)
  - `calendar.service.getCalendarEvents`, `getCalendarEvent`, `createCalendarEvent`, and `updateCalendarEvent` include the full lesson + materials in the response payload via extended `resourceInclude`

### Changed

- **`LessonMaterial` simplified:** Dropped `soldSeparately Boolean` — tutor monetization via per-material flags was unused in the UI and complicated the parent-authored lesson flow
- **`Lesson` simplified:** Dropped `duration String?` — session timing now lives exclusively on the calendar event, not the lesson content
- **Seed:** Tutor-authored lessons now use `userId` and drop `duration`/`soldSeparately`; new parent-authored sample lessons added (Révision fractions CE2, Lecture du soir CM1); two seeded calendar events now reference parent lessons via `lessonId` to demonstrate the end-to-end flow

### Removed

- **`ChildLessonAssignment` model and direct-assignment routes:** Parents previously assigned lessons to children without any temporal context, leaving the child without a "when" — replaced entirely by scheduling lessons via calendar events
  - `ChildLessonAssignment` model dropped from Prisma schema along with `Child.lessonAssignments` and `Lesson.assignments` relations
  - `GET/POST/DELETE /parents/children/:id/lessons` routes removed
  - `assignLessonToChild`, `listChildLessons`, `removeLessonFromChild` removed from `parents.service.ts`
  - `assignLessonToChild`, `listChildAssignedLessons`, `removeChildLessonAssignment` removed from `parents.repo.ts`
  - `findChildAssignedLessons` removed from `lessons.repo.ts`; `GET /lessons/assigned` child-facing route removed
  - `AssignChildLessonSchema` / `AssignChildLessonInput` removed from `parents.types.ts`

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

- **Calendar Transaction Typing:** `assertNoChildScheduleOverlap` now types its `tx` parameter as `Prisma.TransactionClient` to avoid drift when called inside `$transaction` (`b8ed184`)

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
