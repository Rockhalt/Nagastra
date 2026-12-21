# Nagastra — Snakebite Emergency, Anti-Venom Locator & Rescue App

Nagastra is a native **React Native (Expo SDK 58 + TypeScript)** mobile app for **Android & iOS** with offline-first caching, live internet sync via **Supabase**, GPS hospital lookup, camera/photo reporting, one-tap `112` calling, and **English, Marathi (मराठी), and Hindi (हिंदी)** localization.

## Download for Android (v1.0.0)

- **[Download Nagastra (.apk)](https://expo.dev/artifacts/eas/hieD-sKnor5kUByXux_EByhCiZESGxpxAsNDPDHnNF0.apk)**

> **Note:** When you tap the link above, **Nagastra is downloading** via your browser's download manager.

### Install on Android
1. Download the `.apk` file on your phone.
2. Tap the downloaded file and allow **Install unknown apps** if prompted.
3. Open **Nagastra** — sign up, sign in, or tap **Continue as Guest** (the **SOS 112** button works on every screen without login).

## Features
- **Emergency & First Aid**: Persistent **SOS 112** button on every screen, one-tap `112` calling, **Bite Me** emergency hospital launcher, live bite timer with 15/30/60-min reminders, 100% offline step-by-step first aid guide with **voice read-aloud (EN/MR/HI)**, **Doctor Summary Card** with Bite Site & Symptom Tracker, one-tap **SMS (offline) / WhatsApp / Share**, and "What NOT to do" warnings.
- **Hospital & Anti-Venom (ASV) Locator**: GPS distance sorting, 4-state ASV status (`Available`, `Unavailable`, `Verification Overdue` >24h auto-flagged, `Not Reported`), "Last confirmed" timestamps, one-tap call & Google Maps navigation, forgiving place-name search (`Nallasopara`, `Dahanu Road`, etc.), virtualized `FlatList`, and **900 unique real facilities** (**623 hospitals** + **277 primary clinics** with amber `112`/ASV safety warnings) across Dahanu Road → Churchgate & 33 Maharashtra districts. *(Directory entries © OpenStreetMap contributors, ODbL.)*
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
2. In **SQL Editor**, run [supabase/schema.sql](supabase/schema.sql), [supabase/seed.sql](supabase/seed.sql), and optionally [supabase/seed_corridor_osm.sql](supabase/seed_corridor_osm.sql) for the full 900-facility directory.
3. Under **Authentication → Sign In / Providers → Email**, turn **Confirm email** OFF for instant mobile signup without SMTP (or configure custom SMTP).
4. Add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (`anon` / publishable key only) to `.env` for local runs and **expo.dev → Project → Environment variables** for EAS builds.

## Build Your Own Android `.apk` (EAS Build)
```bash
npx --yes eas-cli@latest login
npx --yes eas-cli@latest env:push --environment preview --path .env --force
npx --yes eas-cli@latest build -p android --profile preview
```
