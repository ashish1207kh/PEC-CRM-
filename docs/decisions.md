# CampusOne — Architecture & Design Decisions

| ID | Topic | Decision | Rationale & License/Standard Check |
| :--- | :--- | :--- | :--- |
| D-01 | Monorepo | `pnpm@9.15.0` + `turbo@2.3+` | Deterministic lockfile, fast workspace builds (MIT). |
| D-02 | Web UI & Font | Next.js 15 + Tailwind CSS 3.4 + `@fontsource/inter` | SSR/App Router, self-hosted WOFF2 Inter font ensures zero external CDN requests (MIT/OFL-1.1). |
| D-03 | Backend API | NestJS 10 + TypeScript 5 + Prisma 6 + PostgreSQL 16 | Modular monolith, strong DI, strict DTO validation, transaction-scoped `SET LOCAL` RLS (MIT/Apache-2.0/PostgreSQL License). |
| D-04 | Queue & Storage | Redis 7 + BullMQ + MinIO (Apache-2.0 / AGPLv3 note) | Note: MinIO uses AGPLv3/Apache-2.0 depending on version; self-hosted internal use only is compliant without modification. Alternative if strict permissive needed: RustFS / Garage (Apache-2.0/AGPLv3) or local volume + signed Nginx/Caddy internal store. |
| D-05 | AI Marks Engine | Python FastAPI + OpenCV + PaddleOCR (local model weights) | Runs offline on campus GPU/CPU server. Apache-2.0 / MIT. Pre-bundled weights in `/models` volume so zero runtime model download occurs. |
| D-06 | Mobile Client | Capacitor (MIT) wrapping `apps/web` responsive UI + native offline QR scanner plugin | Single UI codebase for Web, iPhone Safari, and Android APK. Zero Firebase/Play Services dependencies. |
| D-07 | Android 2027 Sideloading | Register college Organization Account on Android Developer Console (ADC) | Official Google 2027 non-Play distribution rule requires verified identity + `applicationId` + signing cert SHA-256 to avoid install block on certified Android 8+ devices. Limited account (50-device cap) is insufficient for campus scale. |
| D-08 | Reverse Proxy & TLS | Caddy (`tls internal` local CA) | Automatic internal root CA & mTLS/HTTPS inside campus LAN. Document CA cert installation steps for Windows, macOS, Android (`network_security_config.xml`), and iOS Safari. |
| D-09 | Multi-Role Context | Explicit active role in JWT/session + profile role switcher | Prevents privilege confusion when e.g. an HOD teaches a class as Faculty; every endpoint checks active role + scope. |
| D-10 | DPDP Compliance | Purpose notice, verifiable parental consent (under 18), access/correction workflow | Aligns with DPDP Act & Rules (Rule 10 verifiable guardian consent, zero child tracking/profiling, 3-yr inactivity erasure rule vs statutory academic retention). |
| D-11 | PEC Brand Palette & Logo | Primary `#981A1E`, Accent `#110C2D`, local `public/pec-logo.png` | Extracted directly from `https://prathyusha.edu.in` CSS; 8.39:1 & 18.85:1 contrast on white pass WCAG 2.2 AA/AAA; logo stored locally (0 external runtime requests). |
