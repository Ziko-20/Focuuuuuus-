# FocusFlow

[Open FocusFlow](https://ziko-20.github.io/Focuuuuuus-/) · [Deployment history](https://github.com/Ziko-20/Focuuuuuus-/actions/workflows/pages.yml)

GitHub Pages publishes the web app automatically from main after tests pass. The workflow uses the GitHub Actions variables VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY and uploads only dist. Keep the public site URL in Supabase Auth set to https://ziko-20.github.io/Focuuuuuus-/.

On iPhone, open the site in Safari, tap Share → Add to Home Screen and enable Open as Web App. Open the installed app online first and sign in there. The service worker caches the application files. Offline changes use the account cache and sync on reconnection. Reopen online if your session needs renewal. Web timer alerts require permission and the Focus screen to remain active. iOS can suspend web apps. Use the native Expo client for scheduled notifications.

Run `node tests/pages.mjs` with Edge installed to check the published app in an isolated demo profile, including offline reload and the calendar.

A personal planner for a Windows browser and iPhone. The original React web interface and native Expo app share a Supabase account, PostgreSQL data and offline merge logic. Start with [Windows and iPhone setup](SETUP.md).

## Quick start

After installing dependencies and configuring both .env files as described in SETUP.md, open two PowerShell windows.

```powershell
Set-Location "$HOME\Documents\focus\FocusFlow-v1.0"
npm.cmd run dev
```

```powershell
Set-Location "$HOME\Documents\focus\FocusFlow-v1.0\mobile"
npx.cmd expo start --go --lan
```

Without configuration choose the local demo on each device. Demo data stays local. Old browser data is opt-in under Settings after signing in.

## Features and layout

| Path | Responsibility |
| --- | --- |
| src/pages, src/components | Vite, React Router, Tailwind, Radix, charts and calendar |
| src/context, src/hooks | Account lifecycle, existing reducer actions, web timer and theme |
| src/utils | Shared task recommendations, matrix, habit dates, streaks and consistency |
| shared/workspace.js | Zod data contracts, import, offline cache, merge and timer math |
| supabase/migrations | PostgreSQL schema, constraints, RLS and RPC backend |
| mobile/app | Expo Router entry, authentication and iOS safe areas |
| mobile/Home.tsx | Native Today, Tasks, Focus, Habits and More screens |
| mobile/runtime.ts, mobile/useTimer.ts | SecureStore auth, notifications and durable countdown |
| tests | PostgreSQL, merge, timer, recommendation and Edge tests |
| public | Original artwork and focus bell |

Tasks support search, status, priority, effort, energy, estimates, focus flags and deadlines. The dashboard recommends work based on urgency, energy and priority. More contains the deadline calendar, Eisenhower matrix, notes, analytics and preferences. Mobile uses a date picker and agenda, 28-day habit strips and weekly focus bars. The web has richer calendar and chart views. Break lengths are preferences. The focus timer records completed work.

## Database

```mermaid
erDiagram
    AUTH_USERS ||--o| PREFERENCES : owns
    AUTH_USERS ||--o{ TASKS : owns
    AUTH_USERS ||--o{ SESSIONS : owns
    AUTH_USERS ||--o{ HABITS : owns
    AUTH_USERS ||--o{ NOTES : owns
    TASKS o|--o{ SESSIONS : tracks
    HABITS ||--o{ WEEKDAYS : schedules
    HABITS ||--o{ CHECKINS : records
    PREFERENCES {
        uuid owner PK,FK
        bigint revision
        timestamptz updated_at
        text theme
        int focusDuration
        int shortBreak
        int longBreak
    }
    TASKS {
        uuid owner PK,FK
        text id PK
        text title
        bigint deadline
        int priority
        boolean completed
    }
    SESSIONS {
        uuid owner PK,FK
        text id PK
        text taskId FK
        bigint startTime
        int duration
    }
    HABITS {
        uuid owner PK,FK
        text id PK
        text name
        text frequency
    }
    WEEKDAYS {
        uuid owner PK,FK
        text id PK,FK
        int day PK
    }
    CHECKINS {
        uuid owner PK,FK
        text id PK,FK
        date day PK
    }
    NOTES {
        uuid owner PK,FK
        text id PK
        text content
    }
```

The [migration](supabase/migrations/202612290001_focus.sql) has the full column list. IDs retain legacy text values. Timestamps use Unix milliseconds for compatibility, sessions use seconds, and check-ins use local calendar dates. Removing a task unlinks historical sessions. Statistics are derived. Supabase Auth manages passwords. Invoker functions use the caller's role and RLS. Each table scopes data by auth.uid(). The client never needs administrator credentials.

## Sync behavior and limits

- Each account has a local snapshot and last synced baseline. Web uses localStorage. Mobile uses AsyncStorage for entries and SecureStore for auth. Cached entries remain on the device after sign-out to preserve pending edits. Use a trusted OS account and device. Backups are plaintext.
- Clients poll every 15 seconds while running, also syncing after edits and on mobile foreground. flow_load reads one consistent snapshot. flow_save applies a revision-checked transaction that replaces only the caller's rows. This favors simplicity for one personal workspace. Transfer and writes grow with total history.
- Conflicts retry on the next poll. Separate field edits and check-in dates merge. Deletion beats a stale edit. The last successful editor of a conflicting scalar wins. Two simultaneous edits to the same note can lose one version. Export backups before bulk changes. Use one editing tab per browser.
- Active timers and notification permissions belong to the device. Completed sessions sync. Web reconciles its timer when the Focus page is mounted. Mobile stores the target time, including across suspension. Deadline alerts use the most recent tasks seen on the phone. Web needs the app loaded to work offline. Expo Go needs a compatible runtime and may need Metro for startup.
- The original local login is retired. Credentials are excluded from migration. The old browser keys still exist. See [setup](SETUP.md) before importing.

## Verification

Local checks passed with Node 24 on Windows. Web ESLint, six Node tests, Edge smoke, Vite production build, mobile TypeScript, Expo Doctor (20/20) and iOS Metro export succeeded. The browser test uses a temporary profile, local demo and mocked Supabase login. PGlite executes the real migration with test auth roles and two simulated clients. No pre-existing test suite was present. Build output included browser data age, chunk size and terminal color warnings.

Hosted signup, email delivery, physical iPhone behavior, real cross-device sync, offline cold starts, notification delivery, and EAS signing still require external setup and device verification. No deployment has been performed.

## Project history and rights

Based on [Tahaallilou/FocusFlow-v1.0](https://github.com/Tahaallilou/FocusFlow-v1.0). The original repository had no explicit license file. Verify permissions for code and assets before distributing. The [initial audit](PROJECT_ANALYSIS.md), [checklist](TASKS.md) and [change inventory](CHANGES.md) document the work.
