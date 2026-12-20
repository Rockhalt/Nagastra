# Nagastra — Native Mobile App (Android & iOS)

Nagastra is a pure **React Native (Expo SDK 58 + TypeScript)** native mobile application for **Android & iOS** with offline-first data storage, GPS hospital lookup, camera/photo reporting, one-tap `112` calling, and **English, Marathi (मराठी), and Hindi (हिंदी)** localization.

## Features
- **Emergency & First Aid**: Persistent SOS 112 button on every screen, one-tap `112` calling, live bite timer with 15/30/60-min reminders, 100% offline step-by-step first aid guide, and "What NOT to do" warnings.
- **Hospital & ASV Locator**: GPS distance sorting, 4-state ASV status (`Available`, `Unavailable`, `Verification Overdue` >24h auto-flagged, `Not Reported`), "Last confirmed" timestamps, one-tap call & navigation, and **42 hospitals** (including **33 Mumbai hospitals** across public medical colleges, state/BMC peripheral hospitals, private/trust tertiary centres like Breach Candy, Jaslok, Reliance, Hinduja, Lilavati, Kokilaben, and defense).
- **Snake Awareness**: Offline-bundled regional snake photos, educational Venomous vs. Non-Venomous reference, photo picker + ASV coverage matcher, and district seasonal/habitat tips.
- **Rescue & Sightings**: Nearby verified rescuers, GPS rescue request dispatch with accept/decline rerouting, and snake sighting reports with photo & date.
- **Accounts & Portals**: Optional **Citizen Login / Sign Up / Profile** (with auto-prefill and emergency contact), **Hospital Staff Self-Update Portal**, and **Admin / DHO Dashboard**.
- **Native Android Support**: Hardware back button navigation (`BackHandler`), edge-to-edge layout, and Android 13+ `READ_MEDIA_IMAGES` permissions.

## Demo Logins (Offline Mode)
- **Citizen Account**: Mobile `9876543210` / PIN `1234` (or create a new account)
- **Hospital Staff Portal**:
  - `HOSP-PN-01` / PIN `1234` (Sassoon General Hospital, Pune)
  - `HOSP-PN-04` / PIN `1234` (Rural Hospital Mulshi)
  - `HOSP-MUM-01` / PIN `1234` (KEM Hospital, Mumbai)
- **Admin & DHO Dashboard**: PIN `2026`

## Run on Your Phone (Expo Go)
1. Install **Expo Go** on Android (Play Store) or iOS (App Store).
2. Run:
   ```bash
   cd /home/rockhalt/.gemini/antigravity/scratch/nagastra
   npm install
   npm run start -- --clear
   ```
   *(If your phone and laptop are on different networks, use `npx expo start --tunnel --clear`.)*
3. Scan the QR code with Expo Go (Android) or Camera app (iOS).

## Build an Installable Android `.apk` (EAS Build)
`eas.json` is already configured with `development`, `preview` (Android `.apk`), and `production` (Play Store `.aab` / iOS) profiles:

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```
EAS builds the `.apk` in the cloud and prints a download link & QR code to install Nagastra directly on any Android phone without Expo Go.

### Play Store / App Store Release
```bash
eas build -p android --profile production
eas build -p ios --profile production
```

## Optional Supabase Backend Sync
1. Create a project at [supabase.com](https://supabase.com).
2. Run [supabase/schema.sql](supabase/schema.sql) and [supabase/seed.sql](supabase/seed.sql).
3. Copy `.env.example` to `.env` and fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
