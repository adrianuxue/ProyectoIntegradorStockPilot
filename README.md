# StockPilot

StockPilot is an inventory management system: you manage products and categories, record stock movements (entries/exits/adjustments), and monitor totals and low-stock items on a dashboard. Authentication is JWT-based with three roles (`SUPERADMIN`, `ADMIN`, and `USER`).

This repository contains everything needed to run and deploy it: a React frontend, a Spring Boot backend, a MySQL database, Docker Compose orchestration, and a Jenkins pipeline for CI/CD on AWS EC2.

## Technologies

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite |
| Backend | Spring Boot 4.2 (Java 17), Spring Security, Spring Data JPA |
| Database | MySQL 8 |
| Migrations | Flyway (`V1__init.sql`, `V2__updated_at.sql`), `ddl-auto=none` |
| Auth | JWT (jjwt 0.13.0), BCrypt password hashing |
| API docs | SpringDoc OpenAPI (Swagger UI at `/swagger-ui.html`, docs at `/v3/api-docs`) |
| Web server / proxy | Nginx (serves the SPA, reverse-proxies the API) |
| Packaging | Docker + Docker Compose |
| CI/CD | Jenkins (declarative pipeline, containerized builds, AWS EC2) |

## Architecture

The browser only ever talks to Nginx. The shared HTTPS reverse proxy on the EC2 instance routes each project's subdomain to that project's frontend container; the frontend nginx serves the React SPA at the root and forwards `/api` requests to the Spring Boot backend, which reaches the shared MySQL over an internal network. No container publishes ports to the host.

```
Browser
   |
   |  http://localhost:5173  (local dev, Vite)  |  https://stockpilot[-test].elias-mb.duckdns.org  (via shared proxy)
   v
+--------------------------+           +----------------------+        +------------------+
|  frontend (nginx)        |   /api/   |       backend        |        | mysql-compartida |
|  SPA static files (root) | --------> |  Spring Boot :8080   | -----> |  MySQL :3306     |
|  proxies /api -> backend |           |  JWT auth, Swagger   |        |  stockpilot_test |
+--------------------------+           |  SUPERADMIN bootstrap|        |  stockpilot_prod |
   internal "app" network              +----------------------+        +------------------+
       + proxy-net                        internal "app" + db-net         db-net, shared
```

## Deployment architecture (shared EC2)

StockPilot deploys to a shared EC2 instance — one Nginx proxy, one Jenkins, one shared MySQL — using **one subdomain per project**, with the SPA at the root and the API under the relative `/api` path.

| Environment | SPA URL | API URL |
|---|---|---|
| Local dev (Vite) | `http://localhost:5173/` | `http://localhost:5173/api/...` (Vite proxies `/api` to `localhost:8080`) |
| Shared proxy (test) | `https://stockpilot-test.elias-mb.duckdns.org/` | `https://stockpilot-test.elias-mb.duckdns.org/api/...` |
| Shared proxy (prod) | `https://stockpilot.elias-mb.duckdns.org/` | `https://stockpilot.elias-mb.duckdns.org/api/...` |

How a request flows:

- The shared nginx maps the project subdomain to the **frontend container** (`stockpilot-<APP_ENV>-frontend:80`) over the external `proxy-net` network.
- The frontend container's nginx serves the SPA at the root and proxies `/api/` and Swagger paths to the **backend container** (`backend:8080`) over the internal `app` network — no path rewrite needed, the backend serves `/api` directly.
- The backend reaches the **shared MySQL** (`mysql-compartida`) over the external `db-net` network, using the per-environment database (`stockpilot_test` / `stockpilot_prod`).

`APP_ENV` (`test` or `prod`) names the containers and images (`stockpilot-<APP_ENV>-backend` / `stockpilot-frontend`), so both environments run side by side. There are **no published ports anywhere**: the only entry point is the shared HTTPS proxy.

## Folder structure

```
IntegradoraCoker/
├── Jenkinsfile                  # Branch-driven CI/CD pipeline (TEST/PROD, for EC2 agent)
├── docker-compose.yml           # mysql + backend + frontend orchestration
├── .env.example                 # copy to .env and fill in real values
├── .gitignore
├── stockpilot-backend/          # Spring Boot API (Java 17, Maven wrapper)
│   ├── Dockerfile               # multi-stage Maven build -> JRE runtime
│   ├── pom.xml
│   ├── mvnw / mvnw.cmd
│   └── src/
└── stockpilot-frontend/         # React SPA (Vite)
    ├── Dockerfile               # multi-stage node build -> nginx
    ├── nginx.conf               # SPA at root + /api & Swagger reverse proxy
    ├── vite.config.js
    └── src/
```

## Prerequisites

| Scenario | Requirements |
|---|---|
| Local dev (no Docker) | JDK 17+, Node 20+, MySQL 8 installed locally |
| Local with Docker | Docker 24+ and Docker Compose v2 |
| CI/CD (AWS EC2) | Ubuntu 22/24 LTS, Jenkins, Docker + Compose plugin, Git |

## Run locally without Docker

### 1. Database

Create the database and an application user in your local MySQL 8:

```sql
CREATE DATABASE stockpilot_db;
CREATE USER 'stockpilot'@'localhost' IDENTIFIED BY 'your_password';
GRANT ALL PRIVILEGES ON stockpilot_db.* TO 'stockpilot'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Backend (port 8080)

Set the environment variables, then start it with the Maven wrapper.

PowerShell (Windows):

```powershell
$env:DB_HOST="localhost"; $env:DB_PORT="3306"; $env:DB_NAME="stockpilot_db"
$env:DB_USER="stockpilot"; $env:DB_PASSWORD="your_password"
$env:JWT_SECRET="change_me_at_least_32_characters_long"
$env:APP_SUPERADMIN_EMAIL="superadmin@example.com"
$env:APP_SUPERADMIN_PASSWORD="ChangeMeSuper2026!"
.\mvnw.cmd spring-boot:run
```

Linux/macOS:

```bash
export DB_HOST=localhost DB_PORT=3306 DB_NAME=stockpilot_db
export DB_USER=stockpilot DB_PASSWORD=your_password
export JWT_SECRET=change_me_at_least_32_characters_long
export APP_SUPERADMIN_EMAIL=superadmin@example.com
export APP_SUPERADMIN_PASSWORD=ChangeMeSuper2026!
./mvnw spring-boot:run
```

Swagger UI is then available at http://localhost:8080/swagger-ui.html.

### 3. Frontend (port 5173)

```bash
cd stockpilot-frontend
npm install
npm run dev
```

Open the SPA at http://localhost:5173/ (the Vite dev server proxies `/api` requests to `http://localhost:8080`).

## Run with Docker Compose

```bash
cp .env.example .env   # edit values — never commit .env
docker compose --env-file .env up -d --build
```

`APP_ENV` in `.env` (`test` or `prod`) names the containers and images (`stockpilot-<APP_ENV>-backend` / `-frontend`). No ports are published to the host: the frontend is reachable only through the shared HTTPS reverse proxy (external `proxy-net` network), and the backend is only reachable from the frontend nginx and the shared MySQL network (`db-net`).

**Swagger:** in production, Swagger UI is proxied by the frontend nginx at `https://<subdomain>/swagger-ui.html`. For local development, run the backend directly (`mvnw spring-boot:run`) and open http://localhost:8080/swagger-ui.html.

## SuperAdmin bootstrap

The initial SUPERADMIN account is **env-driven**: there are no fixed credentials in the code.

- On startup, **only when the `users` table is empty**, the backend creates a SUPERADMIN from `APP_SUPERADMIN_EMAIL` + `APP_SUPERADMIN_PASSWORD`.
- If either variable is empty/missing, the bootstrap is **skipped** — and the application logs a **warning** at startup telling you no SUPERADMIN was created. Do not ignore it: without a SUPERADMIN nobody can manage users.
- Example `.env` entries:

```env
APP_SUPERADMIN_EMAIL=superadmin@example.com
APP_SUPERADMIN_PASSWORD=ChangeMeSuper2026!
```

The values in `.env.example` are illustrative only — replace them with strong, unique values (Jenkins injects real ones from the per-environment `stockpilot-env-test` / `stockpilot-env-prod` file credentials at deploy time).

## Roles & permissions

| Role | Capabilities |
|---|---|
| `SUPERADMIN` | Everything, including full CRUD over users (`/api/usuarios`) |
| `ADMIN` | Products, categories, movements (read + write) and dashboard |
| `USER` | Read-only queries (products, categories, movements, dashboard) |

| Endpoint | SUPERADMIN | ADMIN | USER |
|---|---|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | Public | Public | Public |
| `GET /api/productos`, `GET /api/categorias`, `GET /api/movimientos*`, `GET /api/dashboard/resumen` | ✅ | ✅ | ✅ |
| `POST/PUT/DELETE /api/productos` | ✅ | ✅ | ❌ |
| `POST/PUT/DELETE /api/categorias` | ✅ | ✅ | ❌ |
| `POST /api/movimientos` | ✅ | ✅ | ❌ |
| `GET/POST /api/usuarios`, `PUT/DELETE /api/usuarios/{id}` | ✅ | ❌ | ❌ |

## Data persistence

The app does not run its own MySQL: it connects to the **shared MySQL instance** (`mysql-compartida`) on the EC2 host over the external `db-net` network, using one database per environment (`stockpilot_test` / `stockpilot_prod`).

- `docker compose down` — stops and removes the app containers; **the shared database keeps its data**.
- Never point `DB_NAME` at a database you don't own, and never drop data in the shared instance casually — it is shared with other projects.

## Database migrations (Flyway)

The schema is managed by Flyway, not by Hibernate:

- `V1__init.sql` — full initial schema (users, products, categories, movements).
- `V2__updated_at.sql` — adds/normalizes `updated_at` audit columns.
- `spring.flyway.baseline-on-migrate=true`: a **pre-existing database** (created before Flyway) is baselined on first run — its data is **kept** and only the pending migrations apply. A **fresh database** gets the full schema from `V1` onward.
- JPA is configured with `ddl-auto=none`: Hibernate never alters the schema; Flyway is the single source of truth.

## Environment variables

| Variable | Used by | Purpose | Default |
|---|---|---|---|
| `APP_ENV` | compose | `test` or `prod`: names containers and images (`stockpilot-<APP_ENV>-*`) | — (required) |
| `DB_HOST` | backend | MySQL hostname (`mysql-compartida` on the shared instance) | `localhost` |
| `DB_PORT` | backend | MySQL port | `3306` |
| `DB_NAME` | backend | Database name (`stockpilot_test` / `stockpilot_prod`) | `stockpilot_db` |
| `DB_USER` | backend | Application MySQL user (non-root, per environment) | `stockpilot` |
| `DB_PASSWORD` | backend | Application MySQL user password | — |
| `JWT_SECRET` | backend | Token signing key, **min 32 chars** | dev-only fallback |
| `JWT_EXPIRATION_MS` | backend | Token lifetime | `86400000` (24 h) |
| `CORS_ALLOWED_ORIGINS` | backend | Allowed browser origins (same-origin via proxy; only the Vite dev origin matters) | `http://localhost:5173` |
| `APP_SUPERADMIN_EMAIL` | backend | SUPERADMIN bootstrap email (empty = skip) | — |
| `APP_SUPERADMIN_PASSWORD` | backend | SUPERADMIN bootstrap password (empty = skip) | — |

Real secrets are not committed: they live in the Jenkins file credentials `stockpilot-env-test` and `stockpilot-env-prod` (one `.env` file per environment).

## API endpoints

All endpoints are served under `/api/` and reached through the frontend nginx proxy (relative `/api` path from the SPA).

| Method & path | Auth | Description |
|---|---|---|
| `POST /api/auth/register` | Public | Create a new user account |
| `POST /api/auth/login` | Public | Exchange credentials for a JWT |
| `GET /api/productos` | USER+ | List products. Query params: `search`, `categoryId`, `lowStock` |
| `POST /api/productos` | ADMIN | Create product |
| `PUT /api/productos/{id}` | ADMIN | Update product |
| `DELETE /api/productos/{id}` | ADMIN | Delete product |
| `GET /api/categorias` | USER+ | List categories |
| `POST /api/categorias` | ADMIN | Create category |
| `PUT /api/categorias/{id}` | ADMIN | Update category |
| `DELETE /api/categorias/{id}` | ADMIN | Delete category |
| `GET /api/movimientos` | USER+ | List movements. Query params: `productId`, `type`, `dateFrom`, `dateTo` |
| `GET /api/movimientos/{id}` | USER+ | Get one movement |
| `POST /api/movimientos` | ADMIN | Register a stock movement |
| `GET /api/dashboard/resumen` | USER+ | Totals, low-stock counts, recent activity |
| `GET /api/usuarios` | SUPERADMIN | List users |
| `POST /api/usuarios` | SUPERADMIN | Create user |
| `PUT /api/usuarios/{id}` | SUPERADMIN | Update user |
| `DELETE /api/usuarios/{id}` | SUPERADMIN | Delete user |

`USER+` means USER, ADMIN, and SUPERADMIN (any authenticated user).

## Git & GitHub

Branch flow:

```
main  ->  develop  --(PR)-->  test  --(PR)-->  prod
```

- `main` and `develop` trigger **CI only** (build + tests, no deploy; the pipeline marks them `NOT_BUILT`).
- `test` deploys the **TEST** environment (`stockpilot-test-backend` / `-frontend`, database `stockpilot_test`).
- `prod` deploys the **PROD** environment (`stockpilot-prod-backend` / `-frontend`, database `stockpilot_prod`).

Branch protection recipe (GitHub → repository **Settings → Branches → Add branch protection rule**, one rule per protected branch `test` and `prod`):

- Require a pull request before merging: **on**.
- Required approvals: **1**.
- Do not allow bypassing (include administrators), and leave "allow force pushes"/"allow deletions" **off**.
- Result: nobody can push directly to `test`/`prod`; changes arrive only via PRs from `develop` (or `main` → `develop`).

**Honesty note:** the GitHub remote for this repo is intended to be created as `stockpilot`, but the `gh` CLI was **not available** on the development machine, so the remote was **not created or configured automatically**. Create it manually:

```bash
# On github.com: New repository -> name "stockpilot" (private), then locally:
git remote add origin https://github.com/YOUR-GITHUB-USER/stockpilot.git
git push -u origin main develop test prod
```

## Jenkins CI/CD on AWS EC2

One declarative `Jenkinsfile` drives the pipeline, run as a **multibranch Pipeline job**: branch `test` deploys the TEST environment, branch `prod` deploys PROD, and any other branch (main, develop, PRs) is marked `NOT_BUILT`.

### 1. Provision the EC2 instance

- Ubuntu 22/24 LTS, 2 GB RAM shared by 3 projects × 2 environments (that is why the backend JVM is capped at `-Xmx256m`).
- Security group (public): **8080** (Jenkins UI), **80**, **443** (shared nginx). Nothing else: no app container publishes ports — everything is reached through the shared HTTPS proxy.

### 2. Install Jenkins, Docker, Git

```bash
# Jenkins LTS (Ubuntu)
sudo apt update && sudo apt install -y fontconfig openjdk-17-jdk
sudo wget -O /usr/share/keyrings/jenkins-keyring.asc \
  https://pkg.jenkins.io/debian-stable/jenkins.io-2023.key
echo "deb [signed-by=/usr/share/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" \
  | sudo tee /etc/apt/sources.list.d/jenkins.list > /dev/null
sudo apt update && sudo apt install -y jenkins

# Docker + Compose plugin
sudo apt install -y docker.io git
sudo mkdir -p /usr/local/lib/docker/cli-plugins
sudo curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 \
  -o /usr/local/lib/docker/cli-plugins/docker-compose

# Let Jenkins run Docker (required for containerized builds)
sudo usermod -aG docker jenkins
sudo systemctl restart jenkins
```

Install the **Git** and **GitHub Integration** plugins (Manage Jenkins → Plugins).

### 3. Create Jenkins credentials

Manage Jenkins → Credentials. Create these **exact IDs**:

| ID | Kind | Value |
|---|---|---|
| `github-credentials` | Username with password | GitHub username + PAT (repo read access) |
| `stockpilot-env-test` | Secret file | The TEST environment's `.env` file (based on `.env.example`) |
| `stockpilot-env-prod` | Secret file | The PROD environment's `.env` file |

Secrets (DB credentials, JWT secret, superadmin bootstrap) live inside those `.env` files — never in the repo and never as loose Jenkins variables.

### 4. Create the pipeline

New Item → **Multibranch Pipeline** → name `stockpilot`. Add the Git source (your repository URL, `github-credentials`), script path `Jenkinsfile`. Jenkins discovers `main`, `develop`, `test`, `prod` and runs the pipeline per branch; `BRANCH_NAME` drives the environment selection and the `stockpilot-env-<BRANCH_NAME>` credential lookup.

### Webhook (to be configured — not configured yet)

GitHub webhooks for automatic triggers are **planned but not configured yet**: they require Jenkins to be reachable from the internet (e.g. via the shared nginx or a public DNS name). Once it is, add for each repository/branch you want auto-triggered:

- GitHub → repository **Settings → Webhooks → Add webhook**
- Payload URL: `https://<jenkins-domain>/github-webhook/`
- Content type: `application/json`, trigger on *push* events.

### Pipeline stages

Validar rama (only `test`/`prod` deploy; others are `NOT_BUILT`) → Tests backend (`mvn -B test` inside `maven:3.9-eclipse-temurin-17`, with JUnit report publishing) → Redes compartidas (create `proxy-net`/`db-net` if missing) → Parar servicios (`docker compose down`) → Construir imágenes (`build --no-cache`) → Levantar (`up -d --force-recreate`) → Limpiar (`docker image prune -f`).

The compose stages run with `--env-file "$ENV_FILE"`, where `ENV_FILE` is the per-branch file credential (`stockpilot-env-test` / `stockpilot-env-prod`). `COMPOSE_PROJECT_NAME` is set to `stockpilot-<BRANCH_NAME>` so the two environments never collide. The agent only needs Docker — no JDK, Maven, or Node on the host.

## EC2 & shared infrastructure (FUTURE — not implemented yet)

The target is **one EC2 instance** shared by three applications (StockPilot + two others):

- Single shared **Nginx** reverse proxy on ports 80/443, with **one subdomain per app** (`stockpilot.elias-mb.duckdns.org` for StockPilot).
- **DuckDNS** for the domain, **Certbot** for TLS certificates.
- A **shared MySQL 8** instance hosting one database per app and environment (`stockpilot_test`, `stockpilot_prod`).
- **One Jenkins** for all three apps (no duplicated CI).

⚠️ **The shared proxy/DuckDNS/Jenkins layer is NOT set up yet.** The repo already matches the guide's contract (compose with no published ports, external `proxy-net`/`db-net` networks, shared `mysql-compartida`), so the server-side setup plugs in without further repo changes.

Allowed public ports on the instance: **8080** (Jenkins), **80**, **443**, and **3306** (restricted by security group source IP). StockPilot containers publish **no ports at all** — the only entry point is the shared HTTPS proxy.

## Local image verification (per guide section 6)

Because compose depends on the external `proxy-net`/`db-net` networks and the shared MySQL, local verification only builds the images (no `up`):

```bash
docker network create proxy-net
docker network create db-net
cp .env.example .env    # APP_ENV=test and your values
docker compose --env-file .env build
```

If both images build cleanly, the repo is deployment-ready. The full stack only runs on the EC2 instance, where the shared MySQL and proxy exist.

## Security notes

- Passwords are hashed with BCrypt; sessions use signed JWTs with role checks (`SUPERADMIN`/`ADMIN`/`USER`). `/api/usuarios` is SUPERADMIN-only.
- The SUPERADMIN bootstrap is env-driven — no fixed credentials exist; a warning is logged when it is skipped.
- Secrets live only in environment variables (`.env*` files, mode 600 via `umask 077` in Jenkins) or Jenkins credentials — never in source code, Docker images, git, or pipeline logs.
- No container publishes ports to the host; the only public entry point is the shared HTTPS proxy on the EC2 instance.
- `.gitignore` blocks `.env` and build artifacts; only `.env.example` (no real values) is tracked.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Backend logs `Communications link failure` | The shared MySQL is unreachable: check `DB_HOST` (`mysql-compartida`) and that the container is attached to `db-net`. |
| Frontend reachable but API calls fail | Backend not up. `docker compose logs -f backend`. |
| `Access denied for user ...` | Wrong `DB_USER`/`DB_PASSWORD` for the shared database; fix the Jenkins env credential values. |
| Swagger 404 | The frontend nginx proxies Swagger paths; use `https://stockpilot[-test].elias-mb.duckdns.org/swagger-ui.html` (on the EC2 host there is no published backend port). |
| "No SUPERADMIN was created" warning at startup | `APP_SUPERADMIN_EMAIL`/`APP_SUPERADMIN_PASSWORD` are empty and the users table was empty. Set them in the env credential and redeploy. |
| Anything else | `docker compose logs -f` on the instance to see live output. |
