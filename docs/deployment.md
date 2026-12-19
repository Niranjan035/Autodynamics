# MOTTRIX Deployment Guide

Target topology: **Vercel** (frontend), **Render** (Spring Boot API), **managed MySQL 8** (external provider or hosted database), **GitHub** (source).

This guide documents configuration only. It does not contain credentials. Replace every `<...>` placeholder.

---

## 1. Prerequisites

| Item | Requirement |
|---|---|
| Source control | A GitHub repository containing this project |
| Frontend host | Vercel account/project |
| Backend host | Render account with a Web Service |
| Database | MySQL 8.0+ managed instance with a dedicated application user |
| Local tools | Node.js 22.12+, Java 21, Git (Docker optional) |

The workspace is currently **not a Git repository**. Initializing and pushing to GitHub is an external account action and is not performed here.

---

## 2. Push the source to GitHub

From the project root:

```powershell
git init
git add .
git commit -m "MOTTRIX production deployment"
git branch -M main
git remote add origin https://github.com/<owner>/<repo>.git
git push -u origin main
```

The root `.gitignore` excludes `frontend/node_modules`, `frontend/dist`, `backend/target`, and every `.env*` file except `.env.example`. **Verify no secret is staged** before the first push:

```powershell
git status --short
git ls-files | Select-String -Pattern "\.env$|\.env\.local|target/|node_modules|dist/"
```

The last command must print nothing.

---

## 3. MySQL setup

Use a **dedicated application user**, never `root`.

```sql
CREATE DATABASE mottrix
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

CREATE USER 'mottrix'@'%' IDENTIFIED BY '<strong-password>';

GRANT SELECT, INSERT, UPDATE, DELETE,
      CREATE, ALTER, INDEX, DROP, REFERENCES
  ON mottrix.* TO 'mottrix'@'%';

FLUSH PRIVILEGES;
```

Flyway needs `CREATE`, `ALTER`, `INDEX`, `DROP`, and `REFERENCES` to apply migrations. If your provider's proxy account model cannot grant DDL, apply migrations once with a migration user and grant the runtime user only `SELECT, INSERT, UPDATE, DELETE`.

### JDBC URL

```text
jdbc:mysql://<host>:3306/mottrix?useUnicode=true&characterEncoding=utf8&serverTimezone=UTC&useSSL=true&requireSSL=true
```

- Use `useSSL=false&allowPublicKeyRetrieval=true` only for a local MySQL container.
- Most managed providers require TLS; check the provider's certificate instructions. If they supply a CA, add `sslMode=VERIFY_IDENTITY` and configure the JVM truststore, or use the provider's documented parameters.
- Flyway runs automatically on backend startup (`spring.flyway.enabled=true`, `validate-on-migrate=true`, `clean-disabled=true` in `prod`).
- Hibernate uses `ddl-auto: validate`; it never creates the schema.

### Verify migrations against a real database

With a reachable MySQL instance:

```powershell
cd backend
$env:MYSQLHOST="localhost"
$env:MYSQLPORT="3306"
$env:MYSQLDATABASE="mottrix"
$env:MYSQLUSER="mottrix"
$env:MYSQLPASSWORD="<password>"
# Optional override: $env:MOTTRIX_DB_URL="jdbc:mysql://..."
$env:SPRING_PROFILES_ACTIVE="prod"
$env:MOTTRIX_CORS_ALLOWED_ORIGINS="http://localhost:5173"
.\mvnw.cmd spring-boot:run
```

Expected: Flyway applies `V1__create_vehicles.sql` and `V2__create_simulation_runs.sql`, then the API starts. Confirm:

```sql
SELECT installed_rank, version, description, success
FROM mottrix.flyway_schema_history;
```

Then round-trip a vehicle and a simulation snapshot through the API (see §7).

---

## 4. Backend on Render

### Option A — Render Blueprint (`render.yaml`, recommended)

`render.yaml` in the repository root defines the `mottrix-api` web service with `dockerfilePath: ./backend/Dockerfile` and `dockerContext: ./backend`. The Docker build context must be `backend/`; otherwise Docker looks for `src/` at the repository root and fails with `"/src": not found`.

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint**, select the repository, and apply.
3. Render prompts for every `sync: false` environment variable. Fill in the values from §6.
4. Set the health check path to `/actuator/health` (already in the blueprint).

### Option B — Manual Web Service

1. **New → Web Service**, connect the GitHub repository.
2. **Language/Runtime:** Docker.
3. **Root Directory:** leave empty (repository root).
4. **Dockerfile Path:** `backend/Dockerfile`.
5. **Docker Context:** `backend`.
6. **Health Check Path:** `/actuator/health`.
7. Add the environment variables from §6.

> If your Render service instead sets **Root Directory** to `backend`, then use Dockerfile Path `Dockerfile` and Docker Context `.` (both relative to that root). Never leave the context at the repository root while the Dockerfile copies `src/`.

### Port binding

Render injects `PORT`. `application.yml` binds `${PORT:${MOTTRIX_PORT:8080}}`, so the API listens on the assigned port. Do **not** set `MOTTRIX_PORT` on Render.

### Startup behavior

- The container builds the executable JAR with the committed Maven Wrapper (`./mvnw -B -DskipTests package`).
- `SPRING_PROFILES_ACTIVE=prod` activates `application-prod.yml`.
- If MySQL is unreachable or migrations fail, startup fails and `/actuator/health` stays unhealthy. Render will report the failure instead of serving a half-started API.
- Actuator exposes only `health` and `info`.

---

## 5. Frontend on Vercel

1. **Add New → Project** and import the GitHub repository.
2. **Root Directory:** `frontend`.
3. Framework Preset: **Vite** (also declared in `frontend/vercel.json`).
4. Build Command: `npm run build`.
5. Output Directory: `dist`.
6. Install Command: `npm ci`.
7. Add environment variables from §6 under **Settings → Environment Variables** for Production (and Preview if desired).
8. Deploy.

`frontend/vercel.json` rewrites every unmatched path to `/index.html`, so deep links such as `/runs/<id>` and `/vehicles/<id>/engine` survive a refresh. Hashed assets are served with immutable caching, and basic security headers are applied.

> **Production guard:** when `VITE_DATA_SOURCE=api` and no `VITE_API_BASE_URL` is set in a production build, the frontend refuses to start instead of silently calling the frontend host. Local mode (`VITE_DATA_SOURCE=local`) does not need an API URL.

---

## 6. Required environment variables

### Vercel (frontend)

| Variable | Required | Example | Notes |
|---|---|---|---|
| `VITE_DATA_SOURCE` | Yes for API mode | `api` | `local` keeps browser-only storage. |
| `VITE_API_BASE_URL` | Yes for API mode | `https://mottrix-api.onrender.com/api/v1` | Include `/api/v1`; no trailing slash. |
| `VITE_API_TIMEOUT_MS` | Optional | `15000` | Request timeout in milliseconds. |

Vite embeds these values at build time. **Redeploy after changing them.**

### Render (backend)

| Variable | Required | Example | Notes |
|---|---|---|---|
| `SPRING_PROFILES_ACTIVE` | Yes | `prod` | Activates production config. |
| `MYSQLHOST` | Yes* | `db-host` | Render-style database host. |
| `MYSQLPORT` | Yes* | `3306` | Database port. |
| `MYSQLDATABASE` | Yes* | `mottrix` | Database name. |
| `MYSQLUSER` | Yes* | `mottrix` | Dedicated app user, not root. |
| `MYSQLPASSWORD` | Yes* | `<secret>` | Mark as secret in Render. |
| `MOTTRIX_DB_URL` | Optional override | `jdbc:mysql://db-host:3306/mottrix?...` | Full JDBC URL; wins over `MYSQL*`. |
| `MOTTRIX_DB_USERNAME` | Optional override | `mottrix` | Wins over `MYSQLUSER`. |
| `MOTTRIX_DB_PASSWORD` | Optional override | `<secret>` | Wins over `MYSQLPASSWORD`. |
| `MOTTRIX_CORS_ALLOWED_ORIGINS` | Yes | `https://mottrix.vercel.app` | Comma-separated exact origins. No `*`. |
| `MOTTRIX_DB_POOL_SIZE` | Optional | `5` | Keep within the database connection limit. |
| `MOTTRIX_DB_MIN_IDLE` | Optional | `2` | |
| `MOTTRIX_DB_CONNECTION_TIMEOUT_MS` | Optional | `10000` | |
| `MOTTRIX_MAX_REQUEST_BYTES` | Optional | `2200000` | Request-size guard. |
| `MOTTRIX_MAX_SNAPSHOT_BYTES` | Optional | `2000000` | Snapshot-size guard. |

`PORT` is injected by Render; do not set it manually.

Add each Vercel Preview origin to `MOTTRIX_CORS_ALLOWED_ORIGINS` if preview deployments must call the API. Wildcards are rejected at startup.

---

## 7. Integration verification

### Health

```powershell
curl.exe -i https://<render-service>.onrender.com/actuator/health
```

Expected: `HTTP 200` and `{"status":"UP"}`. A `DOWN` status usually means MySQL is unreachable.

### CORS preflight

```powershell
curl.exe -i -X OPTIONS https://<render-service>.onrender.com/api/v1/vehicles `
  -H "Origin: https://<vercel-domain>" `
  -H "Access-Control-Request-Method: GET"
```

Expected: the response contains `Access-Control-Allow-Origin: https://<vercel-domain>`. If it does not, the origin is missing from `MOTTRIX_CORS_ALLOWED_ORIGINS` (or has a trailing path/typo).

### Product workflow in API mode

Open the Vercel deployment and verify:

1. Create a vehicle from a preset and from a blank form.
2. Edit it; clone it; delete a clone.
3. Open each of the six modules, validate parameters, and run.
4. Save a snapshot and confirm it appears under **Saved runs**.
5. Open the saved run, reproduce it, and confirm the result is unchanged.
6. Delete the saved run.

Also verify error surfaces by stopping the API (or using a wrong URL): the UI must show a network error, not fabricated data.

### Snapshot round-trip via HTTP

```powershell
# List snapshots
curl.exe https://<render-service>.onrender.com/api/v1/simulations

# Fetch one snapshot (id comes from the list)
curl.exe https://<render-service>.onrender.com/api/v1/simulations/<id>
```

The returned `envelope` must match what the frontend saved. The backend stores the envelope verbatim and never recalculates physics (ADR-005).

---

## 8. Security checklist

- [x] No credentials committed; `.env*` ignored except examples.
- [x] CORS is an explicit allowlist and rejects `*`.
- [x] Request and snapshot size limits enforced.
- [x] Errors return RFC 9457 Problem Details without stack traces or SQL.
- [x] `VEHICLE` normalization envelopes are rejected as snapshots.
- [x] Production Flyway `clean` disabled.
- [x] Container runs as an unprivileged user.
- [ ] Rotate the database password if it was ever shared in chat or logs.
- [ ] Restrict the managed database firewall to Render's egress addresses where the provider supports it.

---

## 9. Known verification limits

- Live MySQL/Flyway and API-mode end-to-end checks require database credentials and a deployed backend; they could not be executed in this workspace.
- Vercel rewrites and Render runtime behavior are configuration-verified locally but only fully verifiable after deployment.
- Cross-browser and assistive-technology audits remain outstanding.

See [Final Deployment Readiness Report](planning/final-deployment-readiness-report.md).
