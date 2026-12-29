# Windows and iPhone setup

The live web app is at https://ziko-20.github.io/Focuuuuuus-/ and uses the existing Focus project. For this deployment skip the migration and keep that production Site URL in Supabase Auth. The setup steps below also cover independent installations. On the original Windows checkout, publish reviewed commits using `git push personal main`. In a fresh clone of Ziko-20/Focuuuuuus- use `git push origin main`. The workflow runs tests and builds the PWA with the project path.

## 1. Install or refresh dependencies

Use Windows PowerShell with Node 24 and npm 11. The repository has separate lockfiles. Both installs were already run in this workspace. For a new checkout run the following.

```powershell
Set-Location "$HOME\Documents\focus\FocusFlow-v1.0"
node --version
npm.cmd ci
npm.cmd --prefix mobile ci
```

To preview without an account, skip to steps 4 and 5 and choose Local demo in each client. Demo workspaces stay separate. To move demo entries to an account, export a backup and import it after sign-in.

## 2. Configure PostgreSQL and Auth

Use a new Supabase project you control. A free project is sufficient for initial testing. This step creates the hosted backend. No Express process is needed. Keep the database password in your password manager. Check project limits before choosing a plan.

1. In Supabase SQL Editor, run the entire migration once as the project administrator. Copy it with the command below. It creates a private flow schema, grants access through RLS and adds two public RPCs. Keep flow out of Data API exposed schemas. Leave public available. No fixtures are required.
2. Under Authentication enable Email and password. Keep email confirmation enabled. Set Site URL to http://localhost:5173 for local confirmation on the PC and add your own HTTPS origin when deploying. Open confirmation links on the PC while Vite is running. Then sign in separately on iPhone.
3. From Connect or Settings → API Keys copy the project URL and **publishable** key. Both clients must use the same project. Never put a database password, secret key, JWT secret or service role key in either client. Client environment variables are bundled and readable. See [Supabase keys](https://supabase.com/docs/guides/getting-started/api-keys) and [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

```powershell
Get-Content -Raw .\supabase\migrations\202612290001_focus.sql | Set-Clipboard
```

For deployment to another empty project repeat the migration and Auth configuration there. Do not rerun this initial migration on a populated schema. Back up the database before applying future migrations. The embedded tests create fake auth roles only in memory. Never run that test bootstrap in Supabase.

## 3. Configure the clients

From the repository root, create the ignored files only if missing.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
if (!(Test-Path mobile\.env)) { Copy-Item mobile\.env.example mobile\.env }
notepad.exe .env
notepad.exe mobile\.env
```

Root .env example

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
```

mobile/.env example

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
```

Replace all examples. Leave both values blank for local demo. Restart both servers after changes.

## 4. Start the web app and migrate

```powershell
Set-Location "$HOME\Documents\focus\FocusFlow-v1.0"
npm.cmd run dev
```

Open http://localhost:5173 or the URL Vite prints. Register using a fresh password. The old demo stored passwords in plaintext. Change any reused passwords elsewhere. Legacy accounts do not grant access to cloud data.

In the original browser profile and origin (including port), sign in and wait for **Synced**. Export a backup under Settings before merging into an existing account. Choose **Import legacy browser data** only if the old records belong to you. The earlier browser keys were shared by all users. Import excludes authentication, leaves the source keys intact, keeps current IDs on collision and applies imported settings. Check counts and export again. If necessary, use **Import Data** with a previous JSON export. Do not run the original standalone seed-data.js against real browser storage. Clear All Data is a synced action. Use only on a workspace you intend to empty.

To view Vite in Safari on trusted home Wi-Fi instead, stop Vite with Ctrl+C and run the following.

```powershell
ipconfig
npm.cmd run dev -- --host 0.0.0.0
```

Open http://PC_IPV4:5173 on iPhone using the Wi-Fi adapter's IPv4 address. Allow Node only on private networks. Use the local demo on unencrypted LAN HTTP. Use HTTPS for real accounts away from localhost. Safari has its own storage.

## 5. Open the native app

In a second PowerShell window run the following.

```powershell
Set-Location "$HOME\Documents\focus\FocusFlow-v1.0\mobile"
npx.cmd expo start --go --lan --clear
```

1. Install Expo Go from the iPhone App Store. Use a version compatible with SDK 58.
2. Connect the phone and PC to the same trusted Wi-Fi. Allow local network access for Expo Go. Permit Node on private networks if prompted.
3. Scan the terminal QR code in Camera and tap Open in Expo Go. Keep Metro running. If it stalls check Windows Firewall, VPNs and guest Wi-Fi client isolation. The Metro port is usually 8081. Do not use localhost on the phone to reach the PC.
4. Sign in to the same account. Create a task on the PC. Check the phone after 15 seconds or tap the sync status. Edit it on the phone and verify it on the PC.
5. Under More → Settings enable deadline alerts. Allow notifications. Set Focus to one minute. Start a session, lock the screen and reopen after the deadline. Verify one history entry and one notification. Test pause, resume and force-quit separately. iOS controls delivery. The phone reconciles reminders on app sync and records expired sessions when running again.
6. With a previously loaded account, disconnect Internet access, add a note and reconnect. Verify it reaches the PC once. Expo Go may need Metro to reload JavaScript. Use a signed preview for cold starts without the PC. Test another account for an empty workspace.

See [Expo startup](https://docs.expo.dev/get-started/start-developing/) and [local notifications](https://docs.expo.dev/versions/latest/sdk/notifications/). No remote push service is required.

## 6. Verify or deploy the web client

```powershell
Set-Location "$HOME\Documents\focus\FocusFlow-v1.0"
npm.cmd run lint
npm.cmd test
npm.cmd run smoke
npm.cmd run build
npm.cmd run preview
```

Smoke requires installed Microsoft Edge. Stop preview with Ctrl+C. For a private web deployment, configure both VITE variables at build time, serve only root dist over HTTPS and rewrite unknown application routes to /index.html. Update Supabase Auth URLs. Check distribution rights before sharing. The hosted backend remains Supabase.

```powershell
Set-Location mobile
npm.cmd run typecheck
npm.cmd run bundle
npx.cmd --yes expo-doctor
```

The bundle is a JavaScript export, not an installable IPA.

## 7. Optional signed iPhone preview

Expo Go testing needs no paid Apple membership. To install a standalone build from Windows use EAS cloud signing and an Apple Developer Program team. [Apple enrollment](https://developer.apple.com/help/account/membership/program-enrollment) generally costs US$99 per year or local equivalent. Check [Expo quotas and pricing](https://expo.dev/pricing) before starting. EAS uploads project source. Only proceed if you accept this and any applicable costs.

Review mobile/app.json and replace com.zakaria.focusflow if unavailable. Keep mobile within this Git repository so the build includes shared and src/utils. From mobile run the following.

```powershell
npx.cmd --yes eas-cli@latest login
npx.cmd --yes eas-cli@latest init
npx.cmd --yes eas-cli@latest device:create
```

Register the iPhone via the displayed link. In the EAS project dashboard create EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY for the preview environment. Ignored .env files are not the deployment configuration. Then run the following.

```powershell
npx.cmd --yes eas-cli@latest build --platform ios --profile preview
```

Select the Apple team and registered phone. Follow signing prompts and open the private install link on that phone. Keep the link private. Rebuild for newly registered devices. This preview runs without Metro. If the App Store Expo Go version cannot open SDK 58, this preview is also a fallback. No App Store submission is required. See [EAS setup](https://docs.expo.dev/build/setup/) and [internal distribution](https://docs.expo.dev/build/internal-distribution/).
