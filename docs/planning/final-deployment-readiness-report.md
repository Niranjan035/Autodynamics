# Final Deployment Readiness Report

**Date:** 2026-12-17
**Target:** Vercel (frontend) · Render (backend) · managed MySQL 8 · GitHub
**Scope:** Production configuration and deployment blockers only. No product redesign and no repeated development work.

---

## 1. Issues discovered

| # | Issue | Severity | Classification |
|---|---|---|---|
| 1 | The workspace is not a Git repository and has no GitHub remote, so nothing can be deployed from source yet. | Blocker | **BLOCKED** (external account action) |
| 2 | No root `.gitignore`. A root-level `git add .` would have staged `node_modules`, `dist`, `target`, and any local `.env`. | Security blocker | **FIXED** |
| 3 | `server.port` ignored Render's injected `PORT`, so the service would bind to 8080 and fail routing. | Deployment blocker | **FIXED** |
| 4 | No Vercel SPA rewrite. A refresh on `/runs/<id>` or `/vehicles/<id>/engine` would 404. | Deployment blocker | **FIXED** |
| 5 | The HTTP client silently defaulted to `http://localhost:8080` when `VITE_API_BASE_URL` was missing. | Production misconfiguration | **FIXED** |
| 6 | No Render build/start definition or container packaging. | Deployment blocker | **FIXED** (configuration); image build **NOT VERIFIED** |
| 7 | CORS accepted any configured string, including `*` or an empty list, and did not normalize trailing slashes. | Security/robustness | **FIXED** |
| 8 | Production datasource had no pool/timeout tuning and no explicit Flyway validation settings. | Hardening | **FIXED** |
| 9 | MySQL/Flyway have never run against a live server in this environment. | Blocker for DB confidence | **BLOCKED** |
| 10 | Docker daemon is unavailable, so the Render image cannot be built locally. | Verification gap | **NOT VERIFIED** |
| 11 | Vercel rewrites, Render runtime, CORS preflight, and API connectivity can only be confirmed after deployment. | Verification gap | **NOT VERIFIED** |
| 12 | Cross-browser and assistive-technology audit is outstanding. | Quality gap | **NOT VERIFIED** |

---

## 2. Issues fixed

- Added a root `.gitignore` covering build output, dependencies, logs, editor files, the Maven wrapper JAR, and all `.env*` files except examples.
- Changed the server port to `${PORT:${MOTTRIX_PORT:8080}}` so Render's `PORT` wins while local overrides still work.
- Added `frontend/vercel.json`: Vite framework, `npm run build`, `dist`, SPA rewrite, security headers, and immutable asset caching.
- Removed the hardcoded `localhost:8080` API fallback. The fallback is now relative `/api/v1`, and a production build with `VITE_DATA_SOURCE=api` but no `VITE_API_BASE_URL` fails loudly at startup.
- Added `backend/Dockerfile` (multi-stage Temurin 21 build/runtime, unprivileged user), `backend/.dockerignore`, and root `render.yaml`.
- Hardened `WebConfig`: trims whitespace and trailing slashes, rejects an empty allowlist, and rejects `*`. Covered by `WebConfigTest`.
- Hardened `application-prod.yml`: configurable Hikari pool/timeouts, fail-fast initialization, Flyway enabled with `validate-on-migrate`, `baseline-on-migrate=false`, `out-of-order=false`, and `clean-disabled=true`.
- Rewrote `backend/.env.example` and `frontend/.env.example` with local and production guidance.
- Added `docs/deployment.md` with exact Vercel, Render, MySQL, GitHub, and integration steps.

---

## 3. Files changed

| File | Change |
|---|---|
| `.gitignore` | New root ignore rules. |
| `backend/src/main/resources/application.yml` | `PORT`-aware server binding. |
| `backend/src/main/resources/application-prod.yml` | Pool, timeout, and Flyway hardening. |
| `backend/src/main/java/com/mottrix/config/WebConfig.java` | CORS normalization and allowlist enforcement. |
| `backend/src/test/java/com/mottrix/config/WebConfigTest.java` | New CORS tests (3). |
| `backend/Dockerfile` | New multi-stage production image. |
| `backend/.dockerignore` | New build-context exclusions. |
| `backend/.env.example` | Production and local variable documentation. |
| `render.yaml` | New Render Blueprint (Docker web service). |
| `frontend/vercel.json` | New Vercel build, rewrite, caching, and header config. |
| `frontend/.env.example` | Updated API URL guidance. |
| `frontend/src/services/api/config.ts` | Removed localhost default; added production guard. |
| `frontend/vite.config.ts` | Raised jsdom test timeouts for slow Recharts renders. |
| `docs/deployment.md` | New deployment guide. |
| `docs/planning/final-deployment-readiness-report.md` | This report. |

No existing page, component, engine model, or API contract was redesigned.

---

## 4. Frontend deployment configuration (Vercel)

| Setting | Value | Status |
|---|---|---|
| Root Directory | `frontend` | **READY** (project setting) |
| Framework Preset | Vite | **READY** |
| Install Command | `npm ci` | **READY** |
| Build Command | `npm run build` | **READY** (verified locally) |
| Output Directory | `dist` | **READY** |
| SPA fallback | `/(.*)` → `/index.html` via `vercel.json` | **FIXED**, runtime **NOT VERIFIED** |
| `VITE_DATA_SOURCE` | `api` for backend mode | **READY** (set in Vercel) |
| `VITE_API_BASE_URL` | `https://<render-service>.onrender.com/api/v1` | **BLOCKED** until Render URL exists |
| `VITE_API_TIMEOUT_MS` | `15000` (optional) | **READY** |

A production-mode build with `VITE_DATA_SOURCE=api` and a sample API URL succeeded; the URL was embedded and no `localhost:8080` string remained in the output.

---

## 5. Backend deployment configuration (Render)

| Setting | Value | Status |
|---|---|---|
| Runtime | Docker | **READY** (config) |
| Root Directory | Repository root (no `rootDir` override) | **FIXED** |
| Dockerfile | `backend/Dockerfile` | **READY** |
| Docker Context | `backend` | **FIXED** |
| Build | `./mvnw -B -DskipTests package` inside the image | **READY** (Maven package verified locally) |
| Start | `java -jar /app/app.jar` | **READY** |
| Port | Render `PORT` via `${PORT:...}` | **FIXED** |
| Profile | `SPRING_PROFILES_ACTIVE=prod` | **READY** |
| Health check | `/actuator/health` | **READY** (endpoint exists) |
| Migrations | Flyway on startup | **READY** (config); live run **BLOCKED** |
| Container user | Unprivileged (`mottrix`, uid 10001) | **READY** |
| Docker image build | Local daemon unavailable | **NOT VERIFIED** |
| Render Blueprint schema | YAML syntax valid | **NOT VERIFIED** against Render's live schema |

The Blueprint is at repository root because Render reads `render.yaml` from the connected repository root. The Docker build context is `backend/`.

---

## 6. Database configuration

| Item | Requirement | Status |
|---|---|---|
| Engine | MySQL 8.0+ (migrations use `CHECK`, `JSON`, `DATETIME(6)`, `utf8mb4_0900_ai_ci`) | **READY** (design) |
| App user | Dedicated, non-root | **BLOCKED** (external provider action) |
| Grants | DML plus `CREATE, ALTER, INDEX, DROP, REFERENCES` for Flyway | **BLOCKED** (external provider action) |
| `MYSQLHOST`, `MYSQLPORT`, `MYSQLDATABASE` | Render-style connection target | **BLOCKED** until credentials exist |
| `MYSQLUSER`, `MYSQLPASSWORD` | Dedicated app user and secret | **BLOCKED** |
| `MOTTRIX_DB_URL` (optional) | Full JDBC URL override with TLS parameters | **READY** (supported) |
| Schema creation | Flyway V1/V2 on startup | **NOT VERIFIED** (never run live) |
| Connection failure | Fail-fast startup; health endpoint reports DOWN | **READY** (config) |

Render's own managed database offerings are not assumed to include MySQL. Any managed MySQL 8 provider works as long as the JDBC URL and credentials are supplied. Do not use the provider's root account.

---

## 7. Required environment variables

### Vercel

```text
VITE_DATA_SOURCE=api
VITE_API_BASE_URL=https://<render-service>.onrender.com/api/v1
VITE_API_TIMEOUT_MS=15000
```

### Render

```text
SPRING_PROFILES_ACTIVE=prod
MYSQLHOST=<host>
MYSQLPORT=3306
MYSQLDATABASE=mottrix
MYSQLUSER=<app-user>
MYSQLPASSWORD=<secret>
# Optional: MOTTRIX_DB_URL overrides the assembled JDBC URL.
MOTTRIX_CORS_ALLOWED_ORIGINS=https://<vercel-domain>
MOTTRIX_DB_POOL_SIZE=5
MOTTRIX_DB_MIN_IDLE=2
MOTTRIX_DB_CONNECTION_TIMEOUT_MS=10000
```

`PORT` is provided by Render and must not be set manually. Do not add a wildcard to the CORS allowlist; the backend rejects it at startup.

---

## 8. Actual verification results

Executed locally on 2026-12-17:

| Check | Command | Result |
|---|---|---|
| Frontend typecheck | `npm run typecheck` | **PASS** |
| Frontend lint | `npm run lint` | **PASS** |
| Frontend tests | `npm run test -- --run` | **PASS** — 6 files, 40 tests. One earlier run had a transient failure; four subsequent full runs passed after raising the jsdom timeout. |
| Frontend build (local mode) | `npm run build` | **PASS** |
| Frontend build (API mode) | `VITE_DATA_SOURCE=api VITE_API_BASE_URL=... npm run build` | **PASS** — API URL embedded, no localhost URL |
| Backend compile | `./mvnw -DskipTests compile` | **PASS** |
| Backend tests | `./mvnw test` | **PASS** — 17 tests (3 CORS, 2 database-configuration) |
| Backend package | `./mvnw -q -DskipTests package` | **PASS** — executable JAR 57,595,473 bytes |
| `vercel.json` JSON parse | Node `JSON.parse` | **PASS** |
| `render.yaml` YAML parse | SnakeYAML | **PASS** (syntax only) |
| Docker image build | `docker build` | **NOT RUN** — Docker daemon unavailable |
| Flyway against MySQL | Startup against live DB | **NOT RUN** — no credentials |
| Vehicle persistence / snapshot round-trip against MySQL | API calls | **NOT RUN** — no live backend |
| CORS preflight against deployed API | `curl OPTIONS` | **NOT RUN** |
| Vercel deep-link refresh | Deployed browser check | **NOT RUN** |
| Cross-browser / assistive technology | Manual audit | **NOT RUN** |

No unexecuted check is claimed as passed.

---

## 9. Remaining blockers

1. **GitHub repository/remote** — create the repository and push the source. Requires GitHub account access.
2. **Managed MySQL instance and credentials** — required before Flyway or API connectivity can be verified.
3. **Render service creation** — produces the backend URL needed by Vercel.
4. **Vercel project creation** and the production domain needed by the backend CORS allowlist.
5. **Docker daemon** — unavailable locally, so the Render image is configuration-reviewed but not built here.
6. **Cross-browser/AT audit** — deferred.

Items 1–4 are external account actions. They cannot be completed from this workspace and no successful result is invented.

---

## 10. Exact deployment sequence

1. **Push source:**
   ```powershell
   git init
   git add .
   git commit -m "MOTTRIX production deployment"
   git branch -M main
   git remote add origin https://github.com/<owner>/<repo>.git
   git push -u origin main
   ```
   Confirm no `.env`, `node_modules`, `dist`, or `target` is tracked.
2. **Create MySQL:** database `mottrix`, dedicated user, grants from §6 of `docs/deployment.md`. Record host, port, database, user, password, and TLS requirements.
3. **Create the Render Web Service** from `render.yaml` (Blueprint) or manually (Docker, Root Directory empty, Dockerfile Path `backend/Dockerfile`, Docker Context `backend`, health `/actuator/health`). Set the Render environment variables from §7, using the MySQL values. Deploy.
4. **Verify Render:** open `https://<render-service>.onrender.com/actuator/health` and confirm `{"status":"UP"}`. Check startup logs for successful Flyway migration and no credential leakage.
5. **Create the Vercel project:** import the same repository, root `frontend`, framework Vite, build `npm run build`, output `dist`. Set `VITE_DATA_SOURCE=api`, `VITE_API_BASE_URL=https://<render-service>.onrender.com/api/v1`, and optionally `VITE_API_TIMEOUT_MS=15000`. Deploy.
6. **Close the CORS loop:** set Render `MOTTRIX_CORS_ALLOWED_ORIGINS` to the exact Vercel production origin (for example `https://mottrix.vercel.app`), then redeploy/restart the backend.
7. **Verify integration:** run the health and CORS preflight commands in `docs/deployment.md`, then exercise vehicle create/edit/clone/delete, all six modules, snapshot save/reopen/reproduce/delete, and an API-down error state.
8. **Harden:** rotate any database password shared during setup, restrict database network access where supported, and enable provider backups.
9. **Follow up:** schedule the cross-browser/assistive-technology audit and a CI workflow once the GitHub repository exists.

See [Deployment Guide](../deployment.md) for command details.
