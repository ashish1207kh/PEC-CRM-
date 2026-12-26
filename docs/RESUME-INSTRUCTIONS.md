# Resume Instructions

1. Read `docs/EXECUTION-STATE.json` and `docs/MASTER-TASKS.md`.
2. Ensure Docker containers (`postgres`, `redis`, `minio`), AI engine (`127.0.0.1:8000`), NestJS API (`127.0.0.1:3001`), and Next.js Web (`127.0.0.1:3008`) are running.
3. Check the first unfinished entry in `EXECUTION-STATE.json -> nextTasks` and implement backend, web, mobile, and tests cleanly.
4. Run full checks (`@campusone/shared-types` build, Prisma generate, API vitest + type-check + build, Web type-check + lint + build + `check-campchamp.cjs`, Mobile type-check + `expo export`, `check-routing.cjs`) before final packaging.
