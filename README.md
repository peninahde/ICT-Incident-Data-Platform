# IATED — Internal Database

## Running locally (for review and testing)

**You need:** Docker Desktop installed and running (the whale icon in your taskbar).

1. Open Docker Desktop and wait until it says **Engine running** in the bottom-left corner.
2. Double-click **`start.bat`** in this folder.
3. A window will run for ~30 seconds then close. Your browser will open automatically.
4. The site is at **http://localhost**

You do not need to edit any files, run any commands, or keep any windows open. The site runs in the background until you shut down your computer.

**Test logins:**

| Role  | Email | Password |
|-------|-------|----------|
| Admin | admin@iated.org | ***REMOVED*** |
| Intern | intern@iated.org | ***REMOVED*** |

**When there's an update:** Pull latest in GitHub Desktop, then double-click `start.bat` again.

**To stop manually:** Open Docker Desktop → Containers → click Stop next to `iated`.

---

## Developer workflow

**Requirements:** Node 18+, Docker Desktop

### Making changes

```bash
# Frontend changes — rebuild before committing
cd frontend
npm run build
cd ..
git add .
git commit -m "your message"
git push
```

```bash
# Backend changes — no build needed, just commit
git add backend/index.js
git commit -m "your message"
git push
```

### Project structure

```
backend/        Node.js API server
frontend/       React app (Vite)
  dist/         Built output — regenerate with: cd frontend && npm run build
nginx.conf      Reverse proxy config (serves frontend, routes /api to backend)
docker-compose.yml       Local testing
docker-compose.prod.yml  Production server
.env.prod.example        Template for production environment variables
start.bat       One-click startup script for Windows
```

### Environment variables

For local testing: credentials are pre-filled in `docker-compose.yml` — no setup needed.

For the production server: copy `.env.prod.example` to `.env.prod` and fill in the values before running `docker compose -f docker-compose.prod.yml up -d`.
