# Mobile Staging Build Configuration (`apps/mobile`)

## Environment Resolution (`apps/mobile/src/config/env.ts`)
- Reads `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_APP_ENV`.
- In `__DEV__` mode, allows `http://10.0.2.2:3001/api/v1` (Android emulator localhost bridge) when `EXPO_PUBLIC_API_URL` is unset.
- In staging/production builds (`!__DEV__`), strictly requires an `https://` `EXPO_PUBLIC_API_URL`; insecure HTTP endpoints are rejected at build/runtime resolution.

## EAS Profiles (`apps/mobile/eas.json`)
- `development`: local dev client (`EXPO_PUBLIC_APP_ENV=local`).
- `staging`: internal Android APK (`EXPO_PUBLIC_APP_ENV=staging`, paired with `apps/mobile/.env.example` target).
- `production`: Android AAB bundle (`EXPO_PUBLIC_APP_ENV=production`).
