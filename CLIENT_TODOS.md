# OUMI'SCHOOL — Client Bug List & Fix Checklist

> Source: Client feedback (wife's review of last version)
> App: React Native / Expo (oumischool-mobile)

---

## 🧑‍🏫 ESPACE TUTEUR (Tutor Space)

### [ ] 1. Tutor resources must be FREE (non-payantes)
**What client said:** "les ressources du tuteur ne doivent pas être payantes"
**What it means:** When a tutor shares a resource with students, it must never be marked as paid. Tutor resources are always free — only tutor sessions are paid.
**How to access in app:**
1. Log in as Tutor
2. Bottom tab → "Ressources" (or go to Resources tab)
3. Tap "+" / Add resource → check if there is any price/paid field visible
4. Check any existing tutor resource card — does it show a price or "Payant" label?
**File to fix:** `app/(tabs-tutor)/resources.tsx` lines 1022–1023
**Fix:** Backend likely displaying a "paid" label or the API returns isPaid incorrectly. Frontend already hardcodes `isPaid: false` — verify backend returns and displays this correctly. Hide any price UI for tutor-owned resources.

---

### [ ] 2. Interactive resources must open in device BROWSER only ("Lancer" button)
**What client said:** "les ressources interactives doivent s'afficher seulement dans un navigateur (juste garder le bouton 'Lancer')"
**What it means:** When resource type = "interactive" (e.g. an H5P or web-based manual), it must NOT open inside the app in a WebView. It must open in the phone's browser (Safari / Chrome). Only show the "Lancer" button — remove "Télécharger" or "Ouvrir dans l'app" for this type.
**How to access in app:**
1. Log in as Tutor
2. Go to "Ressources" tab
3. Find any resource with type "Interactif"
4. Tap it → see how it opens (currently opens inline WebView = wrong)
**File to fix:** `app/(tabs-tutor)/resources.tsx` line ~1976
**Fix:** Replace `openInAppViewer()` with `WebBrowser.openBrowserAsync(url)` from `expo-web-browser` for interactive type. Keep only "Lancer" button in the UI, remove other action buttons for this type.

---

### [ ] 3. Tutor must have access to payment method settings
**What client said:** "le tuteur n'a plus accès au méthode de paiement (comment les parents vont pouvoir payer les sessions)"
**What it means:** The tutor must be able to set up how they receive payments (bank transfer, Stripe, etc.) so parents can pay for sessions. This section seems to have disappeared or broken.
**How to access in app:**
1. Log in as Tutor
2. Go to "Profil" tab (bottom right)
3. Look for "Paiements" menu item → tap it
4. Does it navigate somewhere? Does it crash or show blank screen?
**File to fix:** `app/(tabs-tutor)/profile.tsx` lines 108–112 → navigates to `/tutor/profile/payments`
**Fix:** Verify the `/tutor/profile/payments` route exists and loads correctly. Check if the API endpoint for payout methods is returning an error. If the page is gone, restore it.

---

### [ ] 4. "Semaine" (Week) button in Revenue section doesn't work
**What client said:** "le bouton 'semaine' dans 'Revenus' ne fonctionne pas"
**What it means:** In the tutor's revenue/earnings page, there are period filter buttons (Today / Week / Month). Tapping "Semaine" does nothing or doesn't update the displayed revenue data.
**How to access in app:**
1. Log in as Tutor
2. Go to "Profil" tab → "Revenus" section (or there may be a "Revenus" tab)
3. Look for period selector buttons: Aujourd'hui / Semaine / Mois
4. Tap "Semaine" → does the data change?
**File to fix:** `app/tutor/profile/payments.tsx` lines 128–135 (filter logic) and 234–241 (button)
**Fix:** Debug `filteredRevenue` — the week filter calculates from 7 days ago but may have a date comparison bug. Also check if the button `onPress` is actually updating state. Add a console.log or check if the button has an accidental `disabled` prop.

---

### [ ] 5. "Langue" (Language) button does nothing
**What client said:** "le bouton 'Langue' ne fonctionne pas"
**What it means:** In the tutor's settings, there is a "Langue" row showing "Français" but tapping it does nothing. It should open a language picker.
**How to access in app:**
1. Log in as Tutor
2. Go to "Profil" tab → "Paramètres" or Settings
3. Find the "Langue / Français" row
4. Tap it → nothing happens
**File to fix:** `app/tutor/profile/settings.tsx` lines 295–301
**Fix:** The row is a `<View>` with no `onPress`. Wrap it in `<Pressable>` or `<TouchableOpacity>` and add a language picker (Modal or ActionSheet with language options: Français, English, Arabic, etc.). Save selection to store/AsyncStorage.

---

### [ ] 6. Home screen schedule is frozen / can't scroll
**What client said:** "dans l'accueil le planning est figé, il n'est pas possible de le faire défiler"
**What it means:** On the tutor's home screen, the schedule/planning section showing upcoming sessions cannot be scrolled. The list appears stuck/frozen.
**How to access in app:**
1. Log in as Tutor
2. Home tab (first tab)
3. Scroll down to the schedule/session list section
4. Try to scroll through it — it freezes or doesn't respond
**File to fix:** `app/(tabs-tutor)/index.tsx` lines 279–552 (ScrollView + session list)
**Fix:** Check if `contentContainerStyle` has `flex: 1` (this kills scroll). Check for nested ScrollViews conflicting. Consider replacing the sessions `map()` inside ScrollView with a `FlatList` for better performance.

---

## 👨‍👩‍👧 ESPACE PARENT (Parent Space)

### [ ] 7. Interactive textbooks: replace "OUVRIR" with "Lancer" (opens in browser)
**What client said:** "les manuels interactifs ne peuvent pas être ouvert via le bouton 'OUVRIR' il faut pouvoir les ouvrir avec le bouton 'Lancer'"
**What it means:** Same issue as tutor (bug #2 above). In the parent's library, interactive resources have an "Ouvrir" button that opens inline. Must become a "Lancer" button that opens in device browser.
**How to access in app:**
1. Log in as Parent
2. Go to "Bibliothèque" tab
3. Find any "Manuel interactif" resource
4. Tap it → currently opens in-app WebView (wrong)
**File to fix:** `app/(tabs)/library.tsx` lines 857–869
**Fix:** Same as tutor fix — use `WebBrowser.openBrowserAsync()` for interactive type. Button label → "Lancer". Remove other open/download actions for this type.

---

### [ ] 8. Add button on home to plan self-directed learning sessions (without tutor)
**What client said:** "On ne peut plus assigner des leçons aux élèves; pourquoi? Il faudrait un bouton dans l'accueil qui permet de planifier les sessions d'apprentissages sans tuteurs."
**What it means:** Parents used to be able to create "self-directed sessions" — scheduled times where the child independently works through lessons/manuals at their own pace (no tutor). This feature seems to have disappeared. Need a visible button on the parent home screen to create these sessions. When created, the child can see them in their own space and access the assigned materials.
**How to access in app:**
1. Log in as Parent
2. Go to Home tab (first tab)
3. Look for any button to "Planifier une session" or "Assigner des leçons" → it's gone
**File to fix:** `app/(tabs)/index.tsx` (parent home) — add button; `app/parent/weekly-plan.tsx` — the `CreateSelfDirectedSessionSheet` component already exists
**Fix:** Add a button/card on parent home screen that opens `CreateSelfDirectedSessionSheet`. This sheet lets parent pick: child, subject, time slot, and lessons from resource library. Once saved, child sees it in their schedule.

---

### [ ] 9. AI chat not separated — parent sees tutor's conversations
**What client said:** "l'assistant IA des parents affichent la conversation faite par le tuteur ce qui est un gros problème. les tchats ne sont pas séparés."
**What it means:** When a parent opens the AI assistant, they see chat history that belongs to a tutor. Each role (parent, tutor, child) must have completely isolated chat sessions. A parent must only ever see their own conversations.
**How to access in app:**
1. Log in as Parent
2. Find AI assistant (look for "IA" or "OUMI" button on home or features tab)
3. Check if previous messages show — are they from a different user/role?
4. Log in as Tutor → check AI chat → log back as Parent → same messages appear?
**File to fix:** `hooks/api/ai/api.ts` lines 130–135 + `app/features/ai-coach.tsx`
**Fix:** Add `parentId` or `tutorId` to `createSession()` call. Backend must filter sessions by the authenticated user's ID, not just by role. Each user only sees their own sessions. Also verify `store/slices/aiContextSlice.ts` clears messages on role/user switch.

---

## 👦 ESPACE ENFANT (Child Space)

### [ ] 10. Restore mini-games and progress space (UX degraded)
**What client said:** "l'espace n'est plus aussi agréable en terme d'expérience utilisateurs; les mini jeux ont disparu, l'espace progression aussi"
**What it means:** The child space used to have a gamified experience with visible mini-games and a progress tracking section. Both seem to have disappeared from the UI. These are core motivation features for children.
**How to access in app:**
1. Log in as Child
2. Look at bottom tabs — is there a "Jeux" tab and a "Progrès" tab?
3. If tabs exist, tap "Jeux" → does it show games? Tap "Progrès" → does it show progress?
**Files to check:**
- Tabs layout: `app/(tabs-child)/_layout.tsx` lines 113–133 (tabs are defined, check if hidden)
- Games screen: `app/(tabs-child)/exercises.tsx` lines 36–64
- Progress screen: `app/(tabs-child)/progress.tsx`
**Fix:** Tabs exist in code — check if they are being hidden via `tabBarStyle: { display: 'none' }` anywhere. Check if `useGameResources()` API call returns empty (entitlement issue). Check if `useChildPerformance()` endpoint works. Verify gamification UI (XP, badges, streaks) is still rendered.

---

### [ ] 11. OUMI AI assistant doesn't work for child
**What client said:** "l'assistant IA OUMI ne fonctionne pas"
**What it means:** The child's AI assistant (named OUMI) is broken. When a child tries to use it, it either doesn't respond, shows an error, or doesn't load.
**How to access in app:**
1. Log in as Child
2. Find the OUMI AI button (home screen or a tab)
3. Try to start a conversation → what happens?
**File to fix:** `app/features/ai-coach.tsx` line ~74
**Fix:** The child AI is calling `useChildren()` which is a parent-role API hook — wrong. It should call a child-specific endpoint to get context. Also check `getRoleBasedConfig()` returns correct config for "child" role. Ensure the AI session is created with correct `childId` and the response streaming works.

---

### [ ] 12. Show only resources matching child's grade level (not all resources)
**What client said:** "tout les manuels de la plateforme apparaissent alors qu'il ne devrait y avoir que ceux de son niveau scolaire"
**What it means:** When a child opens the resource library, they see ALL resources from the platform. They should only see resources that match their own grade level (e.g. a CE1 student only sees CE1 resources). The child's grade is stored in their profile.
**How to access in app:**
1. Log in as Child
2. Go to "Bibliothèque" or "Ressources" tab
3. Do you see resources from ALL grade levels? (e.g. 6ème resources when child is CP?) → yes = bug
**File to fix:** `app/(tabs-child)/resources.tsx` lines 104–144
**Fix:** Line 104 gets `childGrade = user?.grade ?? null`. The filter at line 139 only applies if user manually selects a grade. Change it to auto-apply `childGrade` as default filter on load. Use `filterGrade = selectedGrade ?? childGrade` so child's grade is always pre-applied.

---

### [ ] 13. Interactive textbooks not visible — need "Lancer" button to open in browser
**What client said:** "les manuels ne sont pas visibles, il faut permettre l'ouverture sur un navigateur avec le bouton 'Lancer'"
**What it means:** Same as bugs #2 and #7. In the child's space, interactive manuals either don't display at all, or open in an inline WebView that doesn't render correctly. Must use a "Lancer" button that opens the device browser.
**How to access in app:**
1. Log in as Child
2. Go to "Bibliothèque" / "Ressources" tab
3. Find any "Manuel interactif" → try to open it
4. Does it show blank? Or open inline WebView that doesn't load?
**File to fix:** `app/(tabs-child)/resources.tsx` lines 174–203
**Fix:** Same fix as tutor/parent: use `WebBrowser.openBrowserAsync(url)` for type "interactive". Show ONLY "Lancer" button for this type. Remove other action buttons.

---

### [ ] 14. Interactive manuals loading bug on mobile + "Commencer la leçon" button
**What client said:** "problème de chargement des manuels interactifs sur mobile et le bouton 'Commencer la leçon' sur le navigateur"
**What it means:** Two related issues:
- On mobile: interactive manuals fail to load (blank screen, timeout, or WebView error)
- "Commencer la leçon" button: broken (related to lesson start flow for self-directed sessions)
**How to access in app:**
1. Log in as Child
2. Open any self-directed session that was assigned by parent
3. Tap "Commencer la leçon" button → does it work? Does the status change?
4. Try opening an interactive manual → does it load or show error?
**Files to check:**
- Self-directed session detail: `app/calendar-event/[id].tsx` or similar
- WebView loading: `components/resource-viewers/WebViewViewer.tsx`
**Fix:** For "Commencer la leçon": verify the API call `PUT /calendar/events/:id` with `{ status: "IN_PROGRESS" }` succeeds. Add error feedback if it fails. For loading: add loading timeout, error state with retry button, and fallback to browser open if WebView fails.

---

## 📊 PRIORITY ORDER

| # | Issue | Space | Priority |
|---|-------|-------|----------|
| 2 | Interactive → browser (Lancer button) | Tutor | 🔴 High |
| 7 | Interactive → browser (Lancer button) | Parent | 🔴 High |
| 13 | Interactive → browser (Lancer button) | Child | 🔴 High |
| 14 | Loading bug + Commencer la leçon | Child | 🔴 High |
| 12 | Auto-filter by child's grade | Child | 🔴 High |
| 9 | AI chat not separated by role | Parent | 🔴 High |
| 8 | Add self-directed session button on home | Parent | 🔴 High |
| 11 | OUMI AI doesn't work for child | Child | 🟠 Medium |
| 10 | Restore mini-games + progress | Child | 🟠 Medium |
| 3 | Payment method settings missing | Tutor | 🟠 Medium |
| 6 | Home schedule frozen (can't scroll) | Tutor | 🟠 Medium |
| 4 | "Semaine" button broken in Revenue | Tutor | 🟡 Low |
| 5 | Language button not interactive | Tutor | 🟡 Low |
| 1 | Tutor resources showing as paid | Tutor | 🟡 Low |

---

*Generated: 2026-05-16 — oumischool-mobile client review*
