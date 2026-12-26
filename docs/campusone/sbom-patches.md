# CampusOne Software Bill of Materials (SBOM) & Patch Standard

## 1. Runtime & Framework Inventory (Verified from Repo Manifests)

| Layer | Component / Package | Declared Version Range / Image | Location |
|---|---|---|---|
| **Monorepo** | Node Package Manager | `pnpm@9.15.0` | `package.json` |
| **Monorepo** | Build Orchestrator | `turbo@^2.3.3`, `typescript@^5.7.2` | `package.json` |
| **Web Frontend** | Next.js / React | `next@^15.1.0`, `react@^19.0.0`, `react-dom@^19.0.0` | `apps/web/package.json` |
| **Web UI & Fonts** | Tailwind / Icons / Fonts / Charts | `tailwindcss@^3.4.17`, `lucide-react@^0.468.0`, `@fontsource/inter@^5.1.1`, `recharts@^2.15.0` | `apps/web/package.json` |
| **API Backend** | NestJS Core & Platform | `@nestjs/core@^10.4.15`, `@nestjs/common@^10.4.15`, `@nestjs/platform-express@^10.4.15`, `@nestjs/jwt@^10.2.0`, `@nestjs/throttler@^6.3.0`, `@nestjs/swagger@^8.0.7` | `apps/api/package.json` |
| **API Data & Security** | Prisma / Auth / Crypto / Validation | `@prisma/client@^6.1.0`, `prisma@^6.1.0`, `argon2@^0.41.1`, `otplib@^12.0.1`, `class-validator@^0.14.1`, `multer@^1.4.5-lts.1` | `apps/api/package.json` |
| **API Testing** | Vitest & TSX | `vitest@^2.1.8`, `tsx@^4.19.2` | `apps/api/package.json` |
| **Mobile Client** | Expo / React Native | `expo@~52.0.0`, `expo-secure-store@~14.0.0`, `react-native@0.76.5`, `react@18.3.1` | `apps/mobile/package.json` |
| **AI Marksheet Engine** | Python FastAPI / Vision / OCR | `fastapi==0.115.6`, `uvicorn==0.34.0`, `opencv-python-headless==4.10.0.84`, `paddleocr==2.9.1`, `numpy==1.26.4`, `python-multipart==0.0.20` | `services/ai-engine/requirements.txt` |
| **Containers** | PostgreSQL / Redis / MinIO | `postgres:16-alpine`, `redis:7-alpine`, `cgr.dev/chainguard/minio:latest` | `docker-compose.yml` |

## 2. Patch Cadence & Recording Workflow
- **Critical CVEs (Auth, SQL/RLS, RCE, File Upload):** Assess and schedule within 48 hours; log remediation & verification inside `/admin/grc` (`POST /api/v1/grc/patches` -> `patch_records`).
- **Routine Dependency & Base Image Updates:** Monthly verification cycle; record previous version, target version, verification test result (`type-check`, `lint`, `test`, `build`), and approver.
- **Offline On-Campus Constraint:** All web runtime fonts (`@fontsource/inter`) and UI assets are bundled locally with zero external CDN dependencies at runtime.
