# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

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
