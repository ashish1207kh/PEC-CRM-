# AI Marksheet Engine Deployment (`services/ai-engine`)

## Service Configuration
- FastAPI service (`services/ai-engine/main.py`) using OpenCV + PaddleOCR for printed and handwritten marksheet template extraction.
- Railway container definition in `deploy/railway/Dockerfile.ai-engine` and `deploy/railway/railway.ai.toml`.

## Service-to-Service Authentication
- When `AI_INTERNAL_TOKEN` is configured on Railway, both `apps/api/src/marks/marks.service.ts` (`x-ai-internal-token` request header) and `services/ai-engine/main.py` (`secrets.compare_digest` verification on `/process-sheet`) enforce authenticated internal calls.
- Unauthorized calls return HTTP `401` (`Unauthorized internal AI call`).

## Governance Guardrail
- Extracted marks never overwrite published marks directly; results enter faculty review alongside the scanned sheet and follow the 4-state `FACULTY -> HOD -> EXAM_CELL -> COE` approval pipeline.
