# Nagastra — Snakebite Emergency, Anti-Venom Locator & Rescue App

Nagastra is a native **React Native (Expo SDK 58 + TypeScript)** mobile app for **Android & iOS** with offline-first caching, live internet sync via **Supabase**, GPS hospital lookup, camera/photo reporting, one-tap `112` calling, and **English, Marathi (मराठी), and Hindi (हिंदी)** localization.

## Download for Android (v1.0.0)

- **Direct APK Download (EAS Build):** [Download Nagastra v1.0.0 (.apk)](https://expo.dev/artifacts/eas/fPsPmz0IbTRCk2KtkmzflKpy5Lx5G5Oj8rBP4PPVrKY.apk)
- **EAS Build Page:** https://expo.dev/accounts/rockhalt/projects/nagastra/builds/c8c97dad-9a5b-4261-8a42-f8bc190ae3be

![Nagastra Android APK QR Code](./nagastra-apk-qr.png)

> **Note:** Expo EAS artifact links expire after ~14 days (`2027-01-03`). To keep the download permanent, attach the `.apk` file to a **GitHub Release (`v1.0.0`)** in this repository and update the link above.

### Install on Android
1. Download the `.apk` file on your phone (or scan the QR code above).
2. Tap the downloaded file and allow **Install unknown apps** if prompted.
3. Open **Nagastra** — sign up, sign in, or tap **Continue as Guest** (the **SOS 112** button works on every screen without login).

## Features
- **Emergency & First Aid**: Persistent **SOS 112** button on every screen, one-tap `112` calling, live bite timer with 15/30/60-min reminders, 100% offline step-by-step first aid guide, and "What NOT to do" warnings.
- **Hospital & Anti-Venom (ASV) Locator**: GPS distance sorting, 4-state ASV status (`Available`, `Unavailable`, `Verification Overdue` >24h auto-flagged, `Not Reported`), "Last confirmed" timestamps, one-tap call & Google Maps navigation, and **42 hospitals** (including **33 Mumbai hospitals** across public medical colleges, state/BMC peripheral hospitals, private/trust tertiary centres such as Breach Candy, Jaslok, Sir H.N. Reliance, P.D. Hinduja, Lilavati, Kokilaben, and defense).
- **Live Internet + Offline Sync**: `expo-network` connectivity tracking, automatic **offline outbox queue**, two-way **Supabase** sync, pull-to-refresh, and online reverse geocoding for readable GPS addresses.
- **Snake Awareness**: Offline-bundled regional snake photos, educational Venomous vs. Non-Venomous reference, photo picker + **"Check Anti Venom"** coverage matcher, and district seasonal/habitat tips.
- **Rescue & Sightings**: Nearby verified rescuers, GPS rescue request dispatch with accept/decline rerouting, and snake sighting reports with photo & date.
- **Accounts & Portals**: First-launch **Citizen Sign In / Create Account** (synced with **Supabase Auth** & `user_profiles`, auto-logout if a user is deleted from Supabase), **Hospital Staff Self-Update Portal**, and **Admin / DHO Dashboard**.
- **Native Android Polish**: Edge-to-edge safe-area insets for 3-button and gesture navigation bars, hardware back button (`BackHandler`), and Android 13+ `READ_MEDIA_IMAGES` permissions.

## Demo Logins (Offline / Portal Testing)
- **Citizen Account**: Create a new account (real email & 10-digit mobile + 6+ char password) — or offline demo: `9876543210` / `1234`
- **Hospital Staff Portal**:
  - `HOSP-PN-01` / PIN `1234` (Sassoon General Hospital, Pune)
  - `HOSP-PN-04` / PIN `1234` (Rural Hospital Mulshi)
  - `HOSP-MUM-01` / PIN `1234` (KEM Hospital, Mumbai)
- **Admin & DHO Dashboard**: PIN `2026`

## Run Locally (Expo Go)
```bash
npm install
cp .env.example .env
# Add your Supabase Project URL and ANON / Publishable key to .env
npm run start -- --clear
```
*(Never put your Supabase `service_role` or `secret` key in `.env` or client code.)*

## Supabase Setup
1. Create a project at [supabase.com](https://supabase.com) (Mumbai `ap-south-1` recommended).
2. In **SQL Editor**, run [supabase/schema.sql](supabase/schema.sql) and [supabase/seed.sql](supabase/seed.sql).
3. Under **Authentication → Sign In / Providers → Email**, turn **Confirm email** OFF for instant mobile signup without SMTP (or configure custom SMTP).
4. Add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (`anon` / publishable key only) to `.env` for local runs and **expo.dev → Project → Environment variables** for EAS builds.

## Build Your Own Android `.apk` (EAS Build)
```bash
npx --yes eas-cli@latest login
npx --yes eas-cli@latest env:push --environment preview --path .env --force
npx --yes eas-cli@latest build -p android --profile preview
```
