# FocusFlow before integration

The initial Git diff is package-lock.json (+38/-1). Preserve it. README credits https://github.com/Tahaallilou/FocusFlow-v1.0. No LICENSE or explicit reuse grant found. Retain attribution and verify rights including the bell and artwork before redistribution.

Vite serves index.html and src/main.jsx. React 19 JavaScript, React Router 7, @ alias, Tailwind/PostCSS variables, Radix controls and Lucide provide the UI. ESLint flat config, no test script, database, API or server. Public assets include a focus bell. Landing marketing examples and theme are separate from protected Layout routes. Charts use Recharts, calendar uses date utilities and habit history uses a heatmap.

AuthContext trusts focusflow_auth, plaintext focusflow_users and a fixed demo password. Five reducer providers read productivity_{tasks,habits,sessions,notes,settings} at module load and overwrite global browser keys. useEnhancedReducer mirrors state to Redux DevTools. Settings imports/exports four arrays and resets five keys. seed-data.js and src/utils/seedData.js are manual fixtures. No account isolation or cross-device persistence.

Dashboard recommends pending tasks by deadline (40%), energy and priority (30% each). Tasks have descriptions, estimates, difficulty, focus flag and completion. Calendar displays deadlines. Matrix uses 48 hours and priority >=4. Habits have daily/custom weekdays, date history and streaks. Notes store text. Focus links optional tasks and records seconds. Analytics derives summaries. Settings controls theme and timer lengths. Timer loses state on navigation, counts pauses in history and can reuse IDs. UTC habit dates can differ from local weekdays. Unvalidated backup replacement risks loss.

## Plan
Keep UI and reducer actions. Use Supabase Auth and PostgreSQL with owner policies, normalized habit dates and an atomic revision check. Merge offline edits against a saved baseline. Offer opt-in legacy import excluding credentials. Verify web before implementing native Expo screens using shared sync and scoring, persisted deadlines and local reminders. Exercise SQL under simulated auth roles, build both targets and document physical-device and hosted checks separately.
