# Pending External Integrations & Runtime Holds

Every external integration requiring paid keys, OAuth secrets, carrier approvals, or host runtimes not pre-installed locally is transparently logged here. Local fallbacks remain functional with explicit integration-status feedback.

1. **Google OAuth 2.0 / OIDC Credentials (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`)**:
   - CampusOne database models, linking policies, domain allow-list configuration UI, and OIDC state/PKCE routes are implemented, but live Google token exchange stays disabled until Prathyusha Engineering College provisions Google Cloud OAuth credentials.
2. **External Messaging Gateways (SMTP / Amazon SES / Indian DLT SMS / Official WhatsApp Business API / FCM / APNs)**:
   - Priority routing, monthly budgets, duplicate suppression, and sandboxed/local queue logging execute locally; live external dispatch awaits vendor API keys and TRAI DLT Entity/Template IDs.
3. **Cloudinary API Keys (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`)**:
   - Sharp local WebP optimization and private vault enforcement operate cleanly on-campus; external Cloudinary delivery sync stays guarded until keys are supplied.
4. **Native PHP 8.3 / Composer / MySQL 8 Host Binaries**:
   - Not pre-installed directly on the Windows host (`php` / `composer` / `mysql` CLI absent); Laravel compatibility module (`services/laravel-api/`) + `docker-compose.laravel.yml` are containerized for Docker execution while NestJS 10 + PostgreSQL 16 (`FORCE RLS`) serves live traffic.
5. **Canela Trial Commercial Display Font Licence**:
   - Do not embed proprietary Canela Trial binaries without commercial license verification; typography CSS falls back cleanly to licensed serif stack (`'Canela', 'Georgia', 'Times New Roman', serif`) alongside self-hosted `Inter`.
6. **Physical NVDA / VoiceOver / TalkBack Manual Screen-Reader Sign-Off & Physical Mobile Stores**:
   - Automated keyboard/ARIA/viewport audits are run via Edge CDP; manual NVDA/VoiceOver assistive tech and Apple/Google Play signing require hardware/vendor accounts.
