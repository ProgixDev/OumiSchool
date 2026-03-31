# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Session History Drawer:** Slide-out drawer (from left) showing all past AI conversations for the current role
  - Tap a session to load its full message history
  - Swipe left to delete a session
  - "Nouvelle conversation" button to start fresh
  - Active session highlighted with role accent color
  - Relative timestamps and message counts per session
- **New Chat Button (+):** Header button to start a fresh conversation without opening the drawer
- **Menu Button:** Header hamburger icon to open the session history drawer

### Fixed

- **Schedule Scrolling (T6):** Child home screen schedule timeline now scrolls smoothly on Android — added `nestedScrollEnabled` to the horizontal calendar strip to prevent gesture interception blocking the outer vertical scroll
- **Child Calendar Week Navigation (C12):** Child dashboard calendar is no longer locked to the current week — prev/next arrows navigate between weeks, day-name string matching replaced with full date comparison so sessions correctly scope to the displayed week; calendar strip hides in week view
- **Tutor Session Display (T8):** Tutor dashboard stats and planning grid now exclude CANCELLED and REJECTED sessions — client-side status filter added as a defensive layer alongside the server fix

- **Interactive Resource Viewer:** Interactive HTML resources (e.g. multiplication games) now render with full JavaScript interactivity in the in-app WebViewViewer across all roles (parent, child, tutor)
  - Added `originWhitelist`, `mixedContentMode`, and `allowsInlineMediaPlayback` WebView props for robust content rendering
  - Removed tutor-only "Lancer" button — all roles now use the same in-app viewer

### Removed

- **Tutor "Lancer" button:** Removed external browser launch for interactive resources — no longer needed since in-app viewer now works correctly
- **`useGenerateViewToken` / `handleLaunchInteractive`** from tutor resources screen — unused after standardization

### Changed

- **Interactive resource preview URL:** Tutor resources screen now points to the API directly (`EXPO_PUBLIC_API_URL`) instead of proxying through the web app (`EXPO_PUBLIC_WEB_URL`)

### Fixed

- **AI Chat Privacy:** `listSessions` API hook now passes the user's role, ensuring only same-role sessions are returned
- **Logout Cleanup:** AI context slice (messages, context, typing state) fully resets on logout via `extraReducers` listening to the `logout` action
