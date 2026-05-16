# OUMI'SCHOOL — Client Bug List & Fix Checklist

> Source: Client feedback (wife's written review + video walkthrough)
> App: React Native / Expo (oumischool-mobile)

---

## 🧑‍🏫 ESPACE TUTEUR (Tutor Space)

### [x] 1. Tutor resources must be FREE (non-payantes)
**What client said:** "la partie gratuite ou payante, non. Je considère que le parent qui va prendre un abonnement va se retrouver à payer des sessions — si le tuteur lui fait payer encore les différents PDF, je réfléchirai plusieurs fois avant de m'inscrire."
**What it means:** When a tutor shares a resource with students, it must never be marked as paid. The paid/free toggle must be removed entirely for tutor-uploaded resources — they are ALWAYS free. Only tutor sessions are paid.
**How to access in app:**
1. Log in as Tutor
2. Bottom tab → "Ressources"
3. Tap "+" / Add resource → is there a "Gratuit / Payant" toggle visible?
4. Check existing resource cards — do any show a price or "Payant" label?
**File to fix:** `app/(tabs-tutor)/resources.tsx` lines 1022–1023
**Fix:** Remove the paid/free toggle from the resource upload form. Frontend already hardcodes `isPaid: false` — also hide any price UI from resource cards for tutor-owned resources.

---

### [x] 2. Interactive resources must open in device BROWSER only ("Lancer" button)
**What client said:** "les ressources interactives doivent s'afficher seulement dans un navigateur (juste garder le bouton 'Lancer')"
**What it means:** When resource type = "interactive" (H5P, web-based manual, HTML file), it must NOT open inside the app in a WebView. It must open in the phone's default browser (Safari / Chrome). Only show "Lancer" button — remove all other action buttons for this type. Video confirms tutor space already does this correctly and it works well.
**How to access in app:**
1. Log in as Tutor
2. Go to "Ressources" tab
3. Find any resource with type "Interactif"
4. Tap it → verify it opens in device browser (not inline WebView)
**File to fix:** `app/(tabs-tutor)/resources.tsx` line ~1976
**Fix:** Replace `openInAppViewer()` with `WebBrowser.openBrowserAsync(url)` from `expo-web-browser` for interactive type. Keep only "Lancer" button in the UI, remove other action buttons for this type.

---

### [x] 3. Tutor must have access to payment method settings
**What client said:** "le tuteur n'a plus accès au méthode de paiement (comment les parents vont pouvoir payer les sessions)"
**What it means:** The tutor must be able to set up how they receive payments so parents can pay for sessions. This section seems to have disappeared or broken.
**How to access in app:**
1. Log in as Tutor
2. Go to "Profil" tab (bottom right)
3. Look for "Paiements" menu item → tap it
4. Does it navigate? Does it crash or show blank screen?
**File to fix:** `app/(tabs-tutor)/profile.tsx` lines 108–112 → navigates to `/tutor/profile/payments`
**Fix:** Verify the `/tutor/profile/payments` route exists and loads correctly. Check if the API endpoint for payout methods is returning an error. If the page is gone, restore it.

---

### [ ] 4. "Semaine" (Week) button in Revenue section doesn't work
**What client said:** "le bouton 'semaine' dans 'Revenus' ne fonctionne pas"
**What it means:** In the tutor's revenue/earnings page, there are period filter buttons (Today / Week / Month). Tapping "Semaine" does nothing or doesn't update the displayed data.
**How to access in app:**
1. Log in as Tutor
2. Go to "Profil" tab → "Revenus" section
3. Look for period selector buttons: Aujourd'hui / Semaine / Mois
4. Tap "Semaine" → does the data change?
**File to fix:** `app/tutor/profile/payments.tsx` lines 128–135 (filter logic) and 234–241 (button)
**Fix:** Debug `filteredRevenue` — the week filter calculates from 7 days ago but may have a date comparison bug. Check if the button `onPress` is actually updating state. Check for accidental `disabled` prop.

---

### [ ] 5. "Langue" (Language) button and timezone not changeable
**What client said:** "Le choix de la langue et du fuseau horaire ne sont pas modifiables."
**What it means:** In the tutor's settings, the "Langue" and timezone rows display values but tapping them does nothing. Both must open a picker to change the value.
**How to access in app:**
1. Log in as Tutor
2. Go to "Profil" tab → "Paramètres" / Settings
3. Find the "Langue / Français" row → tap it → nothing happens
4. Find the timezone row → tap it → nothing happens
**File to fix:** `app/tutor/profile/settings.tsx` lines 295–301
**Fix:** Both rows are plain `<View>` with no `onPress`. Wrap in `<Pressable>` and add: language picker (Français, English, Arabic, etc.) + timezone picker. Save to store/AsyncStorage.

---

### [ ] 6. Home screen schedule is frozen / can't navigate days
**What client said:** "la barre planning est figée. Je ne peux ni cliquer sur les autres jours pour voir tout ce qu'il y a en prévision. Même les sessions qui ont été rajoutées n'apparaissent pas."
**What it means:** On the tutor's home screen, the schedule section is stuck. Can't tap other days to navigate forward/backward. Sessions that were added don't appear in the list either.
**How to access in app:**
1. Log in as Tutor
2. Home tab (first tab)
3. Find the weekly schedule bar
4. Try tapping other days → does it change? Try scrolling session list → does it move?
**File to fix:** `app/(tabs-tutor)/index.tsx` lines 279–552 (ScrollView + session list)
**Fix:** Check if `contentContainerStyle` has `flex: 1` (kills scroll). Check for nested ScrollViews conflicting. Also investigate why added sessions don't appear — likely a stale query or missing refetch after session creation.

---

## 👨‍👩‍👧 ESPACE PARENT (Parent Space)

### [x] 7. Interactive textbooks: replace "OUVRIR" with "Lancer" (opens in browser)
**What client said:** "les manuels interactifs ne peuvent pas être ouvert via le bouton 'OUVRIR' il faut pouvoir les ouvrir avec le bouton 'Lancer'. Ça m'ouvre comme un PDF où on ne voit simplement que la première page — on a aucune autre page, c'est vraiment inactif."
**What it means:** Interactive resources open inline showing only the first page like a static PDF. Must open in device browser via "Lancer" button. Video confirms that when it opens in browser it works correctly.
**How to access in app:**
1. Log in as Parent
2. Go to "Bibliothèque" tab
3. Find any "Manuel interactif" resource
4. Tap it → does it show only first page with no interaction? (wrong)
**File to fix:** `app/(tabs)/library.tsx` lines 857–869
**Fix:** Use `WebBrowser.openBrowserAsync()` for interactive type. Button label → "Lancer". Remove other open/download actions for this type.

---

### [ ] 7b. Parent library "Parcourir" tab shows nothing
**What client said:** "quand on fait parcourir, rien ne s'affiche alors qu'on est dans tout. Il faut qu'on clique dans mes ressources."
**What it means:** In the parent's library, the "Parcourir" (Browse) tab is blank even when "Tout" (All) is selected. Content only appears after manually switching to "Mes ressources". This is a bug — Parcourir should show resources.
**How to access in app:**
1. Log in as Parent
2. Go to "Bibliothèque" tab
3. Make sure "Parcourir" or "Tout" is selected
4. Does anything display? → should show resources but shows blank
**File to fix:** `app/(tabs)/library.tsx` — the tab/filter switch logic
**Fix:** Debug why the "Parcourir" query returns empty. Likely a filter condition that incorrectly excludes all resources when no filter is active, or the API call uses wrong params for this tab.

---

### [ ] 8. Full session planning flow for parent (self-directed sessions)
**What client said:** "le parent se connecte à son espace via un calendrier, planifie des sessions d'apprentissage. Par exemple, le lundi de 9h à 10h, l'enfant aura français. De 10h30 à 11h, il aura mathématiques. Il planifie toutes ses sessions et à chaque session est rattachée une leçon. Ces leçons-là, l'enfant y a accès sur sa plateforme."
**What it means:** This is a FULL calendar-based planning feature. The parent must be able to:
- Open a calendar view
- Create a time slot (day + start time + end time)
- Pick a subject
- Link a lesson from the resource library to that slot
- Save → child sees it in their schedule immediately
When child taps the session → opens the lesson with all attached manuals, exercises, PDFs.
Currently the "Plan" section only shows upcoming events but has NO way to create sessions.
**How to access in app:**
1. Log in as Parent
2. Go to Home tab → "Plan" section or calendar button
3. Try to create a new session → there's no button or form to do so (bug)
**File to fix:** `app/(tabs)/index.tsx` (parent home) — add button; `app/parent/weekly-plan.tsx` — `CreateSelfDirectedSessionSheet` component already exists
**Fix:** Add a visible "Planifier une session" button/card on parent home. Opening it shows: child picker → subject → date + time slot → lesson picker from library. On save, session appears in child's schedule.

---

### [ ] 9. AI chat not separated — parent sees tutor's conversations
**What client said:** "l'assistant IA des parents affichent la conversation faite par le tuteur ce qui est un gros problème. les tchats ne sont pas séparés."
**What it means:** When a parent opens the AI assistant, they see chat history that belongs to a tutor. Each user must have completely isolated chat sessions.
**How to access in app:**
1. Log in as Tutor → open AI coach → send a message
2. Log out → log in as Parent → open AI coach
3. Do you see the tutor's messages? → yes = bug
**File to fix:** `hooks/api/ai/api.ts` lines 130–135 + `app/features/ai-coach.tsx`
**Fix:** Add `parentId` or `tutorId` to `createSession()` call. Backend must filter sessions by authenticated user ID, not just by role. Verify `store/slices/aiContextSlice.ts` clears messages on user switch.

---

### [ ] 9b. Parent AI must have same capabilities as tutor AI
**What client said:** "c'est exactement ce que je voudrais pour les parents. Le parent doit pouvoir par le biais de l'assistant IA lui demander de lui générer des plans de cours, des exercices, des évaluations, tout ce qui peut lui permettre d'aider son enfant dans ses apprentissages."
**What it means:** The tutor AI (OUMI coach) can generate lesson plans, exercises, evaluations — the client loves this. Parents must have the exact same AI assistant with the same capabilities. Currently the parent AI is either missing or has fewer features than the tutor AI.
**How to access in app:**
1. Log in as Tutor → AI coach → ask to generate a lesson plan → works great
2. Log in as Parent → AI coach → try the same → does it have the same tools?
**File to fix:** `app/features/ai-coach.tsx` — check role-based config for "parent" role
**Fix:** Ensure `getRoleBasedConfig("parent")` returns the same tool set as tutor config. Parent AI prompt should include context about home education (IEF), lesson planning, exercise generation, and evaluation creation.

---

## 👦 ESPACE ENFANT (Child Space)

### [ ] 10. Child login requires entering credentials twice
**What client said:** "quand on rentre ses identifiants, il y a un premier bug. On est obligé de ressaisir ses identifiants une deuxième fois."
**What it means:** When a child logs in, after the first attempt they are redirected back to the login screen and must enter credentials again. Login requires two attempts to succeed.
**How to reproduce:**
1. Log out completely
2. Log in as Child — enter email + password → tap login
3. Does it go back to login screen? → yes = bug
4. Enter credentials again → logs in on second attempt
**File to fix:** `app/(auth)/sign-in.tsx` — likely role-based redirect logic after login
**Fix:** Check the post-login redirect logic. After successful auth, the role check for "child" may be failing on first attempt causing a redirect back to login. Verify `authSlice` sets role correctly and the root layout redirects child to `(tabs-child)` without bouncing.

---

### [ ] 11. Child schedule must show parent-planned self-directed sessions
**What client said:** "il faudrait qu'on puisse avoir ici dans l'emploi du temps, exactement cours en ligne. Quand c'est une session d'apprentissage individuelle, cours individuel ou cours en présentiel à la maison. L'enfant n'a plus qu'à cliquer, se connecter."
**What it means:** The child's home schedule currently shows only tutor sessions. It must also show self-directed sessions that the parent planned. Each session type must have a clear label:
- Tutor session → "Cours en ligne" (with join link)
- Self-directed session → "Cours individuel" or "Cours en présentiel"
Tapping a self-directed session opens the lesson with its list of manuals/exercises to work through.
**How to access in app:**
1. Log in as Parent → plan a self-directed session (French, Monday 9h–10h)
2. Log in as Child → check home schedule
3. Does the parent-planned session appear? → should, currently doesn't
**File to fix:** `app/(tabs-child)/index.tsx` — schedule rendering + calendar events fetch
**Fix:** Ensure child home fetches both `/sessions` (tutor) AND `/calendar/events` (self-directed). Render both in schedule with distinct labels/icons. Tapping self-directed item → navigates to lesson detail screen.

---

### [ ] 12. Restore mini-games tab + admin ability to tag resources as mini-games
**What client said:** "dans la première version, on avait mini-jeux. Ce que je voudrais, c'est que vous remettiez cette partie-là avec la possibilité que nous, admin, à partir de la plateforme admin, on puisse rajouter des mini-jeux. C'est toujours des fichiers HTML, mais quand on intègre nos ressources, on puisse avoir la possibilité de sélectionner un mini-jeu qui sera dans la catégorie mini-jeux. Il ne sera pas dans la catégorie des ressources notées dans la bibliothèque."
**What it means:** Two-part fix:
1. **Admin side:** When uploading a resource, add a "Mini-jeu" category option. Resources tagged as mini-game go to the games section only — NOT the resource library.
2. **Child side:** Restore the "Jeux" tab in the bottom nav. It pulls resources tagged `isGame: true`. Currently the tab exists in code but shows empty because no resources are tagged as games from admin.
**How to access in app:**
1. Log in as Child → bottom tabs → is "Jeux" tab visible?
2. If visible, tap it → does anything show?
3. Log in as Admin → add a resource → is there a "Mini-jeu" category option?
**Files to fix:**
- Child games tab: `app/(tabs-child)/exercises.tsx` + `app/(tabs-child)/_layout.tsx` lines 113–119
- Admin resource upload: admin panel resource form (add `isGame` category selector)
**Fix:** Make "Jeux" tab visible in child bottom nav. In admin resource upload form, add category: "Mini-jeu" which sets `isGame: true`. Child exercises screen fetches resources where `isGame: true` — these appear as games with "Lancer" button (open in browser).

---

### [ ] 13. Restore progress tracking + badges tied to real activity
**What client said:** "l'espace progression a disparu. On voit un léger système de gamification mais je ne sais pas sur quoi se basent les badges, parce qu'il n'y a plus de jeux."
**What it means:** The progress/progression section has disappeared. Badges exist but have no meaningful data source since games are gone. Progress must track: sessions completed, lessons done, games played. Badges must be earned through real activity.
**How to access in app:**
1. Log in as Child
2. Look for "Progrès" tab in bottom nav → is it visible and functional?
3. Check if badges reflect real completed activity
**Files to check:** `app/(tabs-child)/progress.tsx` + `app/(tabs-child)/_layout.tsx` lines 127–133
**Fix:** Restore "Progrès" tab visibility. Connect progress data to: completed calendar events, viewed resources, played games. Badges should trigger on: sessions completed, lessons finished, games played, streak days.

---

### [ ] 14. OUMI AI assistant doesn't work for child
**What client said:** "J'ai beau cliquer dessus, le bouton ne fonctionne pas."
**What it means:** Tapping the AI/OUMI button in child space does nothing. Button is dead.
**How to access in app:**
1. Log in as Child
2. Find OUMI AI button (home screen)
3. Tap it → nothing happens
**File to fix:** `app/features/ai-coach.tsx` line ~74
**Fix:** Child AI calls `useChildren()` (parent-role hook) — wrong endpoint. Use child-specific context. Check `getRoleBasedConfig("child")` returns valid config. Ensure the button's `onPress` actually navigates to the AI screen.

---

### [ ] 15. Resources not filtered by child's grade/cycle — two-layer fix required
**What client said:** "on se rend compte qu'il a accès à toute la bibliothèque et à toutes les ressources. Ce que l'on souhaitait, c'était que l'enfant n'ait accès qu'à ce que les parents lui donnent accès. Il faudrait qu'un parent qui inscrit son enfant qui est en cycle 3 puisse avoir accès à toutes les ressources du cycle 3."
**What it means:** Two-layer fix needed:
- **Layer 1 — Admin:** When creating a resource in the admin panel, must be able to tag it with subject AND grade/cycle (Cycle 2, Cycle 3, 6ème, 5ème, etc.). Without this tag, filtering has no data.
- **Layer 2 — Child:** Child only sees resources matching their registered cycle. Auto-apply child's grade as default filter on load — never show all resources.
**How to access in app:**
1. Admin → create resource → is there a grade/cycle field? (likely missing)
2. Log in as Child (registered as Cycle 3) → Bibliothèque → do you see Cycle 2 resources? → yes = bug
**Files to fix:**
- Child resources: `app/(tabs-child)/resources.tsx` lines 104–144
- Admin resource form: web admin panel resource creation page
**Fix:** Add grade/cycle field to admin resource upload. On child side: `filterGrade = selectedGrade ?? childGrade` — always default to child's grade. Never show untagged-grade resources unless child has no grade set.

---

### [ ] 16. Interactive resource opening tracked in child's progression
**What client said:** "quand l'enfant le fait, ça s'enregistre dans sa progression. Je pense que quand le parent planifie la session d'apprentissage de l'enfant pour telle heure, quand l'enfant le fait, ça s'enregistre dans sa progression, tout simplement."
**What it means:** When a child taps "Lancer" on an interactive resource and it opens in the browser, the app must record that the child completed/viewed that resource. This progress must feed into their progression tracking and session completion status. Currently nothing is recorded after the browser opens.
**How to access in app:**
1. Log in as Child
2. Open a self-directed session → tap "Lancer" on an interactive resource (browser opens)
3. Go back to app → check progress screen → is the resource marked as viewed? → currently no
**Files to fix:** `app/(tabs-child)/resources.tsx` + `app/calendar-event/[id].tsx`
**Fix:** When child taps "Lancer" (before `WebBrowser.openBrowserAsync()` is called), immediately call the record-view API (`POST /resources/:id/record-view`). Also mark the parent calendar event as IN_PROGRESS or COMPLETED depending on how many resources have been viewed.

---

### [x] 17. Interactive resources open like static PDF — need "Lancer" button (browser)
**What client said:** "je clique dessus, je fais ouvrir l'activité, et ça me l'ouvre comme un PDF. Il apparaît tel un fichier OneShot où on ne voit simplement que la première page. On n'a accès à aucune autre page — c'est vraiment inactif."
**What it means:** In the child's resource library, interactive resources open as a static image/PDF showing only the first page with no interactivity. Must open in device browser via "Lancer" button — exactly like the tutor space already does.
**How to access in app:**
1. Log in as Child
2. Go to "Bibliothèque" / "Ressources" tab
3. Find any "Manuel interactif" → tap "Ouvrir"
4. Does it show only first page with no clicks working? → yes = bug
**File to fix:** `app/(tabs-child)/resources.tsx` lines 174–203
**Fix:** Use `WebBrowser.openBrowserAsync(url)` for type "interactive". Show ONLY "Lancer" button for this type. Remove other action buttons. URL security (encoded/signed URL) is already working correctly per client's observation.

---

## 📊 PRIORITY ORDER

| # | Issue | Space | Priority |
|---|-------|-------|----------|
| 10 | Child must log in twice (auth bug) | Child | 🔴 High |
| 2 | Interactive → browser (Lancer) | Tutor | 🔴 High |
| 7 | Interactive → browser (Lancer) | Parent | 🔴 High |
| 17 | Interactive → browser (Lancer) | Child | 🔴 High |
| 8 | Full session planning flow (calendar) | Parent | 🔴 High |
| 11 | Child schedule shows parent-planned sessions | Child | 🔴 High |
| 9 | AI chat not separated by role | Parent | 🔴 High |
| 15 | Grade/cycle filtering — admin tag + child filter | Admin+Child | 🔴 High |
| 16 | Track progress when child opens resource | Child | 🔴 High |
| 7b | Parent library "Parcourir" shows blank | Parent | 🟠 Medium |
| 9b | Parent AI same capabilities as tutor AI | Parent | 🟠 Medium |
| 12 | Restore mini-games tab + admin game category | Admin+Child | 🟠 Medium |
| 13 | Restore progress tracking + badges | Child | 🟠 Medium |
| 14 | OUMI AI button dead for child | Child | 🟠 Medium |
| 3 | Payment method settings missing | Tutor | 🟠 Medium |
| 6 | Home schedule frozen / sessions not showing | Tutor | 🟠 Medium |
| 4 | "Semaine" button broken in Revenue | Tutor | 🟡 Low |
| 5 | Language + timezone not changeable | Tutor | 🟡 Low |
| 1 | Tutor resources showing as paid | Tutor | ✅ Done |

---

*Last updated: 2026-05-16 — merged written review + video walkthrough*
