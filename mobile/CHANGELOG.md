# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Accessibility Improvements (Auth Screens):** Added `accessibilityLabel`, `accessibilityRole`, and `accessibilityHint` to all interactive elements (logos, role cards, links, status indicators) in sign-in, sign-up, and forgot-password screens.
- **Keyboard Handling Refactor:** Standardized `KeyboardAvoidingView` behavior across auth screens (`behavior={Platform.OS === 'ios' ? 'padding' : undefined}`) to ensure inputs are never obscured by the keyboard while maintaining smooth scrolling.
- **Theme Transition System:** Added `ThemeTransitionProvider` to the root layout and implemented color interpolation in `BlobBackground`, `Input`, and screen containers for seamless light/dark mode transitions.
- **New UI Components:** Introduced `BrandingLogo` and `ThemeSelector` for consistent branding and user-controlled theming.
- **Immersive Mode:** Configured `expo-navigation-bar` in `app.json` for a sticky-immersive UI experience.
- **Lottie Animation Bundle:** Added `lottie-react-native`, registered new animation assets in `config/assets.ts`, and imported a full onboarding/auth animation set (`Parent`, `teacher`, `onlineClassroom`, `onlineTutoring`, `community`, etc.).

### Changed

- **UI Modernization & Motion:**
  - Redesigned `BlobBackground` with performance-optimized `react-native-reanimated` animations and dynamic theme-aware colors.
  - Hardened `Input` and `Button` components with shared theme tokens, elevation shadows, and smooth focus states.
  - Enhanced `ErrorAlert` with a redesigned layout and a new "shake" entry animation on error.
- **Zod Validation Integration:** Centralized auth form validation using Zod schemas in `utils/validation.ts`, replacing manual validation logic in `forgot-password.tsx`.
- **Touch Target Optimization:** Increased back button size to 44x44px across all auth screens to meet mobile accessibility standards.
- **Onboarding Experience Overhaul:** Rebuilt `app/onboarding.tsx` as a 6-step, Lottie-driven product tour with animated transitions, progress stepper, skip/back controls, and direct handoff to `/(auth)/sign-in`.
- **App Entry Flow:** Simplified `app/index.tsx` to redirect to `/onboarding` and updated root stack registration to make onboarding the primary first-run path.
- **Auth Visual Polish:** Updated auth layout animation (`fade`), refined sign-in/sign-up/forgot-password motion timing, added role-specific Lottie cards in sign-up, and extended `BrandingLogo` with icon-only mode via `showName`.
- **Hook Dependency Hardening:** Fixed effect dependency arrays in auth and shared components (`ThemeTransitionProvider`, `BlobBackground`, `ErrorAlert`, `CreateSelfDirectedSessionSheet`, `ResourcePickerSheet`) to prevent stale closures and lint regressions.

### Removed

- **Legacy Welcome Screen:** Deleted `app/welcome.tsx` and removed its root stack route in favor of the new unified onboarding flow.

## [0.4.1] - 2026-04-24

### Added

- **Tutor payout UX overhaul (`app/tutor/profile/payments.tsx`):**
  - New "Demander un versement" section — shows available balance / pending / minimum threshold / hold period from `GET /tutors/me/payouts/balance`; method picker filtered to active non-deprecated methods; "Demander" button disabled below threshold with `Solde minimum : N €` hint; on success invalidates balance + tutor query keys.
  - New "Compte Stripe" card with `useStripeConnectStatus` — shows "Vérifié" badge when active, otherwise "Configurer Stripe" CTA opens the onboarding URL via `expo-web-browser.openAuthSessionAsync(url, "oumischool://tutor/profile/payments")` and refreshes status on return.
  - Payout history renders new statuses (`PENDING` orange, `PROCESSING` blue, `CANCELLED` gray) with failure-reason caption and per-row **Annuler** action for PENDING payouts.
- **New `hooks/api/payouts/`:** `useMyBalance`, `useStripeConnectStatus`, `useStartStripeOnboarding`, `useRequestPayout`, `useCancelMyPayout`.
- **Library viewer hardening (V3-P9 follow-up):** `useResourceViewerToken` gained a 15-second abort timeout via `Promise.race` with a distinct "trop de temps" error message; in-flight requests are invalidated via a `requestIdRef` guard when the sheet closes mid-load. `WebViewViewer` adds a 20-second page-load watchdog cleared on `onLoadEnd` / `onError` / modal close, surfacing a dedicated timeout card with `Réessayer` that fully resets token + overlay state.

### Changed

- **Payout method types & create form:** `TutorPayoutMethodType` narrowed to `stripe_connect` | `paypal` on the client. Add-method form is now Stripe-only in the UI — no type selector, no PayPal email input (PayPal integration stays server-side behind `PAYPAL_PAYOUTS_ENABLED` for future re-enablement). Submit hardcodes `type: "stripe_connect"` and is disabled until `stripeStatus === "active"`.
- **`PayoutRecord` shape** — added `provider`, `providerRef`, `providerFee`, `methodId`, `method: { id, type, label } | null`, `requestedAt`, `approvedAt`, `failedAt`, `failureReason` and the new status literals.

## [0.4.0] - 2026-04-18

### Added

- **Grade-Aware Lesson Picker (V3-P4b):** `LessonPickerSheet` now accepts a `childGrade` prop and filters platform lessons to the child's grade — `useAllLessons`, `lessonsApi.listAll`, and `lessonKeys.listAll` gained an optional `grade` parameter. `CreateSelfDirectedSessionSheet` passes the resolved `selectedChildGrade` so CE2 children no longer see CM1/6ème lessons

- **Lesson Import Purchase Modal (V3-P4a):** Tapping a platform/tutor lesson with locked materials opens a new modal inside `LessonPickerSheet` listing the locked resources with per-row `Acheter` (paid, triggers `payForResource`) or `Ajouter` (free, triggers `useAddToLibrary`) actions, plus an `Importer quand même` escape hatch. Once all locked resources resolve, an `Importer` primary button commits the selection; resource query cache is invalidated after each purchase/add

- **Child-Side Locked Material Filter (V3):** `app/calendar-event/[id].tsx` now filters `lesson.materials` by the current user's role — child accounts never see materials flagged `locked`, while parents retain the lock badge for visibility. `CalendarEventLessonMaterial` gained a `locked: boolean` field fed by the server

- **Parent Locked Banner in Lesson Editor:** `CreateEditLessonSheet` now surfaces a banner above the materials list when any attached resource is unowned, explaining that the child will not see those items until they're purchased or added to the library

- **Server Health Polling on Sign-in:** Sign-in screen polls `/health` every 30 s with a 5 s per-attempt abort, cancelling in-flight requests on unmount (`29cbeac`) — replaces the one-shot ping so the status pill updates live

- **Parent & Tutor Lesson Management UI:** Both parents and tutors can now create and manage their own reusable lessons from the mobile app
  - **`components/LessonsManagementView.tsx`** — shared list screen with search, FAB, per-card edit/delete and usage-aware delete warning (takes `headerLabel` prop for role branding)
  - **`components/CreateEditLessonSheet.tsx`** — content-only lesson form (title, subject, grade, description, materials); includes an inline usage banner and confirm dialog when editing a lesson already attached to calendar events
  - **`components/LessonPickerSheet.tsx`** — single-select picker used by the self-directed session sheet to load an existing lesson; shows parent's own + tutor lessons in one list with author, grade, and subject badges
  - **`app/parent/lessons.tsx`** — parent lesson management route (`<LessonsManagementView headerLabel="BIBLIOTHÈQUE" />`)
  - **`app/tutor/lessons.tsx`** — tutor lesson management route (`<LessonsManagementView headerLabel="TUTEUR" />`)

- **Lesson Integration in Self-Directed Session Sheet:** `CreateSelfDirectedSessionSheet` now supports two modes:
  - **Manual mode (default):** parent fills the form freely and can toggle "Sauvegarder comme leçon réutilisable" with a name field to persist the content as a reusable lesson on submit
  - **Loaded mode:** picker at the top loads an existing lesson (own or tutor), pre-fills subject/description (locked), shows read-only "Contenu de la leçon" materials list, and renames the resource picker to "Ressources supplémentaires" (event-level extras only)
  - `editEvent.lessonId` hydrates `selectedLessonId` so edits preserve the lesson attachment

- **Lesson Entitlement Indicators:** Lesson materials now display per-item lock/unlock state based on the authenticated user's resource entitlements
  - `app/calendar-event/[id].tsx`: child's "Contenu de la leçon" list shows a 🔒 "Achat requis"/"Verrouillé" badge on inaccessible materials and a green ✓ on owned ones (entitlement inherited from parent)
  - `components/CreateEditLessonSheet.tsx`: resource picker dropdown options show lock/check indicators; selected materials show an inline "Accessible" / "Accès payant (achat requis)" / "Accès verrouillé (ajout à la bibliothèque requis)" hint
  - `components/LessonPickerSheet.tsx`: each lesson row shows a "N verrouillée(s)" badge counting materials the current user doesn't own

- **Lesson Display on Child-Facing Screens:** Self-directed calendar events that reference a lesson are now visually distinguished from free-form autonomous sessions
  - `app/(tabs-child)/index.tsx`: hero card label becomes "PROCHAINE LEÇON" (instead of "PROCHAINE SESSION AUTONOME"), list cards show "Leçon" badge and material count
  - `app/parent/weekly-plan.tsx`: subject label and topic derive from the attached lesson, badge reads "Leçon" instead of "Autonome"
  - `app/parent/child/schedule.tsx`: week and month views show "Leçon" badge on sessions with an attached lesson
  - `app/calendar-event/[id].tsx`: new lesson card above the resources section showing the lesson title, description, and materials list; existing resources section relabels to "Ressources supplémentaires" when a lesson is attached

- **Navigation Entry Points for Lesson Management:**
  - `app/(tabs)/library.tsx`: "Mes leçons" banner card above the resource list (primary parent entry point)
  - `app/(tabs)/index.tsx`: "Mes leçons" quick-action card (BookOpen icon) added to the parent Actions rapides grid
  - `app/(tabs-tutor)/index.tsx`: "Mes leçons" quick-action card (BookOpen icon, cyan) added to the tutor Actions rapides section

- **Lessons API Hooks:** `hooks/api/lessons/` extended with CRUD mutations and query hooks for the new parent/tutor flow
  - `useMyLessons()` — query returning the authenticated user's own lessons
  - `useCreateLesson()`, `useUpdateLesson()`, `useDeleteLesson()` — mutations with automatic cache invalidation of `myLessons` and per-lesson detail keys
  - `useLessonUsage(id)` — query returning `{ calendarEventCount }` for edit/delete warnings
  - `Lesson` interface gained `userId` and `grade`; `LessonMaterial` dropped `soldSeparately`
  - `CalendarEvent` / `CreateCalendarEventPayload` / `UpdateCalendarEventPayload` gained `lessonId` and `lesson` (with nested materials)

- **New `InlineDropdown` Component:** `components/ui/InlineDropdown.tsx` — reusable inline selector with animated expand/collapse

- **Messaging Loading Placeholders:** `components/messaging/LoadingPlaceholders.tsx` — skeleton loading states for the conversation list and message thread

### Changed

- **Library Resource Access Model Redesigned:** Resource cards and the detail viewer now reflect a 4-state access model via new `getResourceState()` helper, replacing the old `checkPlanAccess` boolean gate
  - `hasEntitlement` evaluated strictly (`=== true`), no longer falling back to `!isPaid`
  - Browse cards show a state badge ("Disponible", "Ajout requis", "Achat requis", "Abonnement requis") and a contextual action hint with chevron
  - Grade level displayed on resource cards when present
  - Resource detail viewer redesigned: hero section with type/system badges, "Points clés" card, and a state notice explaining the required action to unlock
  - Pull-to-refresh added to the resource list

- **Tutors Tab — Pending Payments Cards:** Pending payment session cards now show total amount due in the section header, individual session price badge, session duration, subject + child labels, and mode label (En ligne / Présentiel)

- **Child Details Screen — Lesson Section Removed:** The "Leçons assignées" section on `app/parent/child/details.tsx` has been removed along with the `AssignLessonModal`, `useChildLessons`, `useAssignLesson`, `useRemoveLesson` hooks, and `handleUnassignPress` — direct lesson assignment is no longer supported; lessons are now scheduled via the calendar (see `CreateSelfDirectedSessionSheet` two-mode flow) and managed from the new "Mes leçons" screens. `app/(tabs-child)/index.tsx` loses its "Leçons assignées" section for the same reason.

- **Notifications Screen — Confirmation Dialogs and Pending Guards:** Destructive actions (mark all as read, dismiss) now route through a `confirmAction` modal; "mark as read" tracks in-flight IDs via `pendingReadIds` to prevent duplicate API calls on the same notification

- **Self-Directed Session Sheet:** `CreateSelfDirectedSessionSheet` reworked with improved layout and interaction model

### Fixed

- **Auth Screen Safe Areas:** Sign-in and sign-up screens now use `SafeAreaView` (from `react-native-safe-area-context`) instead of plain `View` — fixes content clipping behind notches and home indicators on iOS and Android

### Removed

- **`app/parent/profile/payment.tsx`:** Standalone parent payment screen (910 lines) removed — functionality consolidated into `payments.tsx`

- **`components/AssignLessonModal.tsx`:** Deleted — direct child-lesson assignment has been fully replaced by the calendar-based scheduling flow. Its consumers (`app/parent/child/details.tsx`, `app/(tabs-child)/index.tsx`) and the backing hooks (`useChildLessons`, `useAssignLesson`, `useRemoveLesson`, `useMyAssignedLessons`) were removed in the same pass.

## [0.3.1] - 2026-04-04

### Added

- **Server Status Indicator on Login Screen:** The sign-in page now pings `GET /health` on mount and displays a live status pill below the footer
  - Green pill with pulsing dot and "Serveur en ligne" when reachable
  - Red pill and "Serveur hors ligne" on failure or timeout (5 s)
  - Neutral grey pill and "Connexion…" while checking
  - Fades in after the rest of the screen with a reanimated pulse on the online dot

## [0.3.0] - 2026-04-01

### Added

- **Self-Directed Sessions (C11):** Parents can now create autonomous study sessions for their children, independent of tutor bookings
  - New `CreateSelfDirectedSessionSheet` bottom sheet — title, subject picker, date/time via `PlatformDatePicker`, optional resource attachment via `ResourcePickerSheet`
  - New `ResourcePickerSheet` for selecting resources to attach to a session
  - New `PlatformDatePicker` component with native iOS inline picker and Android modal picker
  - New `app/calendar-event/[id].tsx` detail screen for calendar events
  - Child schedule screen (`app/parent/child/schedule.tsx`) now merges self-directed sessions with tutor sessions — shows "Autonome" badge (BookOpen icon), tapping opens the edit sheet; tutor count stat excludes self-directed entries
  - Weekly plan screen (`app/parent/weekly-plan.tsx`) includes self-directed sessions sorted by date with FAB to create new ones; items show `isSelfDirected` flag
  - Child home tab updated to surface upcoming self-directed sessions
  - Calendar API (`hooks/api/calendar/api.ts`) extended: `CalendarEvent.type` (`session | event | self_directed`), `subjectId`, `resources[]`; new `get(id)` method; create/update payloads accept `type`, `subjectId`, `resourceIds`

- **Shared `colorForSubject` Utility:** Extracted duplicated subject-color mapping from 4 screens into `utils/subjectColor.ts` — consistent palette with `history` support and a new default green

- **Mini-Games as Separate Resource Category (C10):** Games tab now shows both built-in and admin-managed interactive game resources
  - "Jeux intégrés" section (hardcoded games) and "Jeux interactifs" section (fetched from API with `isGame=true`) in the Mini-jeux sub-tab
  - `useGameResources({ enabled })` hook with 5-minute `staleTime`; only fetches when the games tab is active
  - `colorForSubject()` maps game resource subjects to consistent card colors
  - Tapping a game resource opens it in `WebViewViewer` (same token-authenticated WebView as the library)
  - Child library tab filters out `isGame=true` resources

- **Auto-Record Progress on Resource Completion (C8):** Child resource views are now automatically tracked as performance activities
  - `useRecordResourceView` hook fires alongside `trackDownload` on every resource open (fire-and-forget)
  - Parent child detail screen shows a new "Progression" section with the child's recent performance activities — each card displays title, subject, date, French type badge ("Ressource", "Leçon", "Quiz", "Exercice"), and score when applicable
  - Child progress screen prepends French activity type label to the meta line (e.g. "Ressource • Mathématiques • 01/04/2026")
  - Shared `ACTIVITY_TYPE_LABELS` constant in `constants/performance.ts` for French labels
  - Updated TypeScript unions in `types.d.ts` and `childrenSlice.ts` to include `"resource"`
  - AI chatbot helper maps "resource" to 📚 icon

- **Parent AI — Full Tutor-Level Capabilities (P6):** Parent AI assistant can now create lesson plans, generate exercises, design quizzes, and find resources — same content creation capabilities as the tutor AI, while keeping performance analysis
  - 8 quick prompts split into two groups: "Suivi des performances" (4 context-required) and "Création de contenu" (4 content creation)
  - Parent capabilities set to `canGenerateMaterials: true`, `canAnswerSubjectQuestions: true`
- **Prompt Fill Instead of Auto-Submit:** Tapping a suggested prompt chip now fills the input with a customizable template (e.g. "Créer un quiz sur ") with a contextual placeholder — user can specify details before sending instead of auto-submitting
  - Parent context-required prompts auto-fill the child's name after selection (e.g. "Voir les performances de Ahmed en ")
  - Input auto-focuses with keyboard open on chip tap
- **AI Content Export as PDF with OumiSchool Watermark (P7):** New `FileDown` button on AI response bubbles exports the message as a branded PDF
  - Header with OumiSchool logo and platform name on every page (via `thead` repeating)
  - Semi-transparent "OumiSchool" watermark across all pages
  - Meta chips for child name and subject when context is set
  - Markdown-to-HTML conversion for clean formatted output
  - Footer with generation date and "Propulsé par OumiSchool AI"
  - Preview modal with page navigation before sharing via native share sheet
  - Loading spinner on export button during PDF generation
- **Copy to Clipboard Fix:** AI message copy button now actually copies text to clipboard using `expo-clipboard` (was a no-op before)

- **Tutor Payout Methods UI (T3):** "Moyens de versement" section on tutor payments screen — list payout methods with type labels, default badge, delete button; inline add form with type picker, label input, and default toggle
  - New hooks: `useMyPayoutMethods`, `useCreatePayoutMethod`, `useDeletePayoutMethod`
- **Parent Payment Methods (T3):** Parent subscription screen now shows real saved payment methods instead of hardcoded `4242` card — loading state, empty state with "Ajouter" prompt, and add-payment-method form (type picker, last4, expiry)

- **Session History Drawer:** Slide-out drawer (from left) showing all past AI conversations for the current role
  - Tap a session to load its full message history
  - Swipe left to delete a session
  - "Nouvelle conversation" button to start fresh
  - Active session highlighted with role accent color
  - Relative timestamps and message counts per session
- **New Chat Button (+):** Header button to start a fresh conversation without opening the drawer
- **Menu Button:** Header hamburger icon to open the session history drawer
- **Resource Grade Filter (C3, C9):** Child library auto-filters resources by the child's grade level — grade chip row with "Tous" option to see all; resources without a grade show for all levels
- **Tutor Upload Grade Field:** Tutors can now specify the target grade when uploading resources

### Fixed

- **Child Auth Grade:** Child's grade is now populated in auth state at login
- **Library Browse Empty State (P8):** Browse tab now shows all published resources instead of hiding owned ones — removed `!res.hasEntitlement` filter from `filteredResources` memo; added green `CheckCircle2` badge on owned resources in browse view
- **Child AI Assistant — Oumi (C2):** Child users can now access the AI coach without 403 errors — guarded `useChildren()` with `enabled: isParent`, hid `ChildSelectorSheet` for non-parent roles, auto-set child's own ID as AI context
- **Revenue Week Filter (T4):** Tutor revenue list and session/resource counts now correctly filter by selected period (Semaine/Mois/Total) — added `filteredRevenue` memo used by list, counts, empty state, and PDF export
- **Schedule Scrolling (T6):** Child home screen schedule timeline now scrolls smoothly on Android — added `nestedScrollEnabled` to the horizontal calendar strip to prevent gesture interception blocking the outer vertical scroll
- **Child Calendar Week Navigation (C12):** Child dashboard calendar is no longer locked to the current week — prev/next arrows navigate between weeks, day-name string matching replaced with full date comparison so sessions correctly scope to the displayed week; calendar strip hides in week view
- **Tutor Session Display (T8):** Tutor dashboard stats and planning grid now exclude CANCELLED and REJECTED sessions — client-side status filter added as a defensive layer alongside the server fix

- **Interactive Resource Viewer:** Interactive HTML resources (e.g. multiplication games) now render with full JavaScript interactivity in the in-app WebViewViewer across all roles (parent, child, tutor)
  - Added `originWhitelist`, `mixedContentMode`, and `allowsInlineMediaPlayback` WebView props for robust content rendering
  - Removed tutor-only "Lancer" button — all roles now use the same in-app viewer

### Removed

- **Tutor Resource Pricing UI (T1, T7):** Removed the "Accès" paid/free chip toggle and price input from the tutor resource upload form — all tutor resources are now free by default; removed "Revenu estimé" stat card from the tutor dashboard

- **Tutor "Lancer" button:** Removed external browser launch for interactive resources — no longer needed since in-app viewer now works correctly
- **`useGenerateViewToken` / `handleLaunchInteractive`** from tutor resources screen — unused after standardization

### Changed

- **Interactive resource preview URL:** Tutor resources screen now points to the API directly (`EXPO_PUBLIC_API_URL`) instead of proxying through the web app (`EXPO_PUBLIC_WEB_URL`)

### Fixed

- **AI Chat Privacy:** `listSessions` API hook now passes the user's role, ensuring only same-role sessions are returned
- **Logout Cleanup:** AI context slice (messages, context, typing state) fully resets on logout via `extraReducers` listening to the `logout` action
- **Timezone Settings (T5, P9):** Parent can now tap "Fuseau horaire" to open a BottomSheet picker with 6 timezone options — selection persists via `updateParentProfile.mutate()` with haptic feedback and success/error modals; language row displays static "Français" (only supported language)
- **Child Double Login (C5):** Child no longer needs to enter credentials twice — `setToken()`/`setRefreshToken()` and `saveAuthState()` are now awaited before navigation; `backgroundRefresh()` guards against missing tokens to prevent spurious logout; `clearPersistedAuth()` now clears both storage locations atomically; child tab layout defers guard evaluation by one tick for Redux hydration
