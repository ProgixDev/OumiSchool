# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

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

- **Child Details Screen — Lesson Unassignment Flow:** Removing a lesson from a child now shows a confirm-unassign modal before executing; credential validation (email regex, password length ≥ 8, confirm-match) computed as derived state with per-field inline error messages; delete action now closes modal before navigating back to prevent stale-state crash

- **Notifications Screen — Confirmation Dialogs and Pending Guards:** Destructive actions (mark all as read, dismiss) now route through a `confirmAction` modal; "mark as read" tracks in-flight IDs via `pendingReadIds` to prevent duplicate API calls on the same notification

- **Self-Directed Session Sheet:** `CreateSelfDirectedSessionSheet` reworked with improved layout and interaction model

### Fixed

- **Auth Screen Safe Areas:** Sign-in and sign-up screens now use `SafeAreaView` (from `react-native-safe-area-context`) instead of plain `View` — fixes content clipping behind notches and home indicators on iOS and Android

### Removed

- **`app/parent/profile/payment.tsx`:** Standalone parent payment screen (910 lines) removed — functionality consolidated into `payments.tsx`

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
