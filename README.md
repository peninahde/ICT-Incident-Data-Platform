# IATED

A full-stack incident data platform built during a software engineering internship at
[ICT (International Institute for Counter-Terrorism)](https://www.ict.org.il/). IATED lets
researchers submit and review structured incident records and gives analysts a live,
filterable dashboard over the resulting dataset — replacing what had been a manual,
spreadsheet-driven workflow.

**Stack:** React (Vite) · Node.js/Express · PostgreSQL · Docker · nginx · Apache Superset

![IATED analytics dashboard — KPIs, world map, and incident charts](docs/dashboard-screenshot.png)

## Features

- **Role-based data entry & review** — researchers submit incident records through a
  structured form; admins approve or deny submissions before they land in the dataset.
- **Codebook-driven fields** — dropdowns (attack type, weapon type, target type, region,
  country, etc.) are backed by editable codebook tables rather than hardcoded enums.
- **Custom-built analytics dashboard** — KPIs, maps, and charts (bar/line/pie/area) built
  in-house with Recharts, filterable by date, country, region, attack type, target type, and
  weapon type. Started as an Apache Superset embed, then replaced with a purpose-built
  dashboard for tighter control over layout and filtering (Superset remains wired up behind
  a `/dashboard-v1` fallback route, unused in the main flow).
- **Configurable dashboard layout** — admins can add, resize, recolor, and reorder dashboard
  modules from an admin UI; the layout is persisted (`dashboard-config.json`) and served to
  every viewer.
- **Public vs. authenticated views** — a public read-only dashboard for external visibility,
  separate from the authenticated research/admin tooling.
- **Session-based auth** — server-side sessions with bcrypt password hashing, CSRF
  double-submit protection, rate-limited login, and role checks (`admin` / `authenticated`)
  enforced on every mutating endpoint.

## Architecture

```
┌───────────┐      ┌──────────┐      ┌────────────┐
│  frontend │─────▶│  nginx   │─────▶│  backend   │──────┐
│  (React)  │      │ (reverse │      │ (Express)  │      │
└───────────┘      │  proxy)  │      └────────────┘      ▼
                    └──────────┘            │       ┌──────────┐
                                             └──────▶│ postgres │
                                                      └──────────┘
```

nginx serves the built frontend and proxies `/api/*` to the backend; the backend is the
only service that talks to Postgres. Analytics are rendered by the custom Recharts dashboard
above, not by Apache Superset — Superset was the original approach and is still present in
the dev-container profile as a legacy, unused fallback (`/dashboard-v1`).

```
backend/            Node.js/Express API — auth, incident CRUD, codebooks, dashboard data
  codebooks/         Reference CSVs (attack type, country, weapon type, ...)
  db-migrations/      SQL run against a fresh database
frontend/            React app (Vite)
  src/pages/           Login, DataEntry, AdminReview, Codebook, DashboardAdmin,
                       PublicDashboard, SupersetDashboard, UserManagement
nginx.conf           Reverse proxy config (serves frontend, routes /api to backend)
docker-compose.yml         Local / reviewer testing
docker-compose.prod.yml    Production deployment
.devcontainer/              VS Code Dev Container (adds Superset + Redis for local dev)
```

## Running it locally (no coding tools needed)

**You need:** [GitHub Desktop](https://desktop.github.com) and
[Docker Desktop](https://www.docker.com/products/docker-desktop).

1. Clone this repo (GitHub Desktop, or **Code → Download ZIP**).
2. Open **Docker Desktop** and wait for it to say **Engine running**.
3. Double-click the start script for your OS: **`start.bat`** (Windows) or
   **`start.command`** (Mac — first run: right-click → **Open** to bypass the Gatekeeper warning).
4. The site opens automatically at **http://localhost**.

This uses `docker-compose.yml`, which ships with local-only placeholder credentials
(`***REMOVED***` / test accounts below) — nothing sensitive, safe to use out of the box.

**Test logins:**

| Role   | Email             | Password           |
|--------|-------------------|---------------------|
| Admin  | admin@iated.org   | ***REMOVED***    |
| Intern | intern@iated.org  | ***REMOVED***     |

To stop: **Docker Desktop → Containers → Stop** next to `iated`, or `docker compose down`.

## Developer setup

**Requirements:** Node 18+, Docker Desktop.

This repo has two Docker profiles:

- **`docker-compose.yml`** — the reviewer flow above (backend + Postgres + nginx-served
  frontend build). No `.env` needed.
- **`.devcontainer/`** — a full VS Code Dev Container with hot-reload frontend, Superset,
  and Redis. Requires a `.env` file:

  ```bash
  cp .env.example .devcontainer/.env
  # then edit .devcontainer/.env and fill in real values
  ```

Frontend changes need a rebuild before they show up in the Docker (non-devcontainer) flow:

```bash
cd frontend && npm run build && cd ..
```

### Environment variables

| File | Used by | Notes |
|------|---------|-------|
| `.env.example` → `.devcontainer/.env` | VS Code Dev Container | Postgres, backend, and Superset credentials for local dev. |
| `.env.prod.example` → `.env.prod` | `docker-compose.prod.yml` | Real deployment secrets — **set `ADMIN_SEED_PASSWORD`/`INTERN_SEED_PASSWORD`** here or the two test accounts above ship with their public README password. |

## Security notes

- Sessions are server-side (DB-backed), passwords are bcrypt-hashed, and mutating requests
  require a matching CSRF header/cookie pair.
- The `admin@iated.org` / `intern@iated.org` test accounts above are seeded with fixed
  passwords **by design**, for local review only — see `.env.prod.example` for how to
  override them before any real deployment.
- No secrets, `.env` files, or database contents are committed to this repo (see
  `.gitignore`). Real deployments read all credentials from `.env.prod` (untracked).
