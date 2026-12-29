# Changelog

All notable changes to CampusOne Enterprise ERP & Admissions CRM (Prathyusha Engineering College, Chennai) are documented here following Semantic Versioning (`vMAJOR.MINOR.PATCH`).

## [v2.0.0] - 2026-12-29 — CampusOne Enterprise Phase 2 Release
### Added
- Semantic Versioning (`VERSION`, `CHANGELOG.md`, `RELEASE_NOTES.md`, `CONTRIBUTING.md`, `SECURITY.md`) surfaced discreetly across Login, About, Settings, Admin Dashboard, and System Info.
- Controlled Laravel 11 + MySQL 8 / phpMyAdmin compatibility module (`services/laravel-api/`, `docker-compose.laravel.yml`, `docs/architecture/LARAVEL-MIGRATION-PLAN.md`).
- Standardized Global Design System tokens (`#981A1E` Primary Maroon, `#555555` Secondary Grey, `#EB8240` Highlight Orange, global `10px` radius, spacing tokens, Inter + Canela display fallback).
- PostgreSQL `FORCE ROW LEVEL SECURITY` tables (`phase2-migrations.sql`): `onboarding_progress`, `user_invitations`, `password_reset_tokens`, `external_auth_links`, `user_contact_profiles`, `communication_templates`, `communication_delivery_logs`, `communication_budgets`, `media_assets`, `pdf_document_records`, `accessibility_preferences`.
- Phase 2 frontend journeys: `/welcome`, `/onboarding` (7-step resumable wizard), `/activate?token=...`, `/forgot-password` (hashed token/OTP recovery), Google OIDC policy & account linking, `/notifications` communication inbox + contact preferences, `GlobalImageCropper` (WebP + EXIF stripping + keyboard controls), private vault `%PDF-1.4` financial invoices + accessible HTML views, `AccessibilityProvider`, Super Admin Settings Centre, and Audit Explorer.
- Full INR TCO & Capacity Planning workbook (`docs/costing/CampusOne-Costing-Calculator.xlsx`) and structured 20-folder documentation tree.

## [v1.0.0] - Verified Baseline (`52c7c65`)
### Included
- Multi-tenant college ERP & Admissions CRM across 30 institutional roles and 80 functional modules.
- Next.js 15 App Router web frontend (`apps/web`), NestJS 10 API (`apps/api`), Expo React Native mobile app (`apps/mobile`), Python FastAPI + OpenCV + PaddleOCR AI marksheet service (`services/ai-engine`), and `@campusone/shared-types`.
- PostgreSQL 16 schema with `FORCE ROW LEVEL SECURITY`, Argon2id password hashing, httpOnly JWT + CSRF cookies, TOTP MFA, immutable audit logs, and CampChamp local task assistant.
