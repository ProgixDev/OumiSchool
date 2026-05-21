# Development Report

**Date:** 18 May 2026
**Prepared by:** Islem
**Period covered:** 17–18 May 2026

---

## Clients Communicated With

### AGS

- Replied to him, still waiting for his response

### Al Aqd

- He replied — we need to set up a meeting
- Will need someone with good French to join the call

### DriveAds

- He said he still needs more time to organise himself
- Asked him when I should expect a follow-up — still waiting for his response

### Oumi School (Khalil)

- Sent him the application build
- Waiting for feedback

---

## Work Completed

### 1. Bug #8 — Parent Self-Directed Session Planning

- Added floating action button on parent weekly-plan screen to create self-directed sessions
- Enhanced `CreateSelfDirectedSessionSheet` with improved resource handling

---

### 2. Bug #9 — AI Chat Session Isolation (Parent/Tutor Leak)

- Chat session management now scoped per user (user-specific queries + state tracking)
- Updated parent assistant system prompt on the server for clearer educational scope

---

### 3. Bug #10 — Child Double-Login Auth

- Added `hydrated` state to auth slice; tab layouts now wait for hydration before role checks
- Fixes the race where role redirects fired before auth state finished loading

---

### 4. Bug #11 — Child Schedule Shows Parent-Planned Sessions

- Child schedule now displays parent-planned self-directed sessions
- Calendar event screen updated to handle the new session type

---

### 5. Bug #15 — Grade/Cycle Filtering (Resources)

- Mobile child resources screen filters strictly by registered grade + improved grade selection UI
- Server enforces child scope in resource listing using the registered grade filter
- Web student resources page mirrors the same grade filtering + auto-set from student profile

---

### 6. Bug #16 — Track Child Progress on Interactive Resource Open

- Mobile: calendar event tracks resource views and auto-updates event completion status
- Web: student calendar event auto-completes events and records resource views

---

### 7. Child Progress & Badges System

- Restored progress tracking and added badges for activities on child progress screen
- Game activity recording now includes subject IDs and titles for proper attribution
- Performance API extended with study time, session count, and learning streak days
- Server: activity type handling expanded to include games, `subjectId` made optional, null-guard added to score aggregation, `delete-games` maintenance script
- Web: performance tracking + badge computation mirrored on student progress page

---

### 8. Game Over State + Replay

- Implemented game-over state and reset functionality on Math Addition and French Conjugation games
- Game resource handling added on web (student exercises page) so games can be launched from resource lists

---

### 9. Onboarding Completion Tracking

- Added persistent onboarding completion flag + updated navigation logic so finished users no longer hit the onboarding screen
- Cleaned up tab layouts and root index to route based on the new flag

---

### 10. Child Profile Stats Redesign

- Added games played, lessons completed, and performance metrics to child profile
- Wired `useFocusEffect` so stats refresh whenever the screen regains focus

---

### 11. Tutor Tab Navigation Polish

- Horizontal scroll on tutor tab bar (requests/resources)
- Improved tab styling and AI chat message bubble tweak

---

### 12. Accessibility & UI Pass

- Accessibility + UI improvements across child home, exercises, profile, progress, resources, lessons, games, tutor home, settings, and tutor index

---

### 13. Tutor AI Assistant — Marked Resolved

- Verified the tutor AI assistant issue from the bug list and marked it resolved in `CLIENT_TODOS.md`
- Polish pass on child home (`(tabs-child)/index.tsx`)


