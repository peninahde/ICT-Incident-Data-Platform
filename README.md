# IATED — Internal Database

## Running locally (for review and testing)

**You need two things installed:** [GitHub Desktop](https://desktop.github.com) and [Docker Desktop](https://www.docker.com/products/docker-desktop). No coding tools, no terminal, no IDE.

### First time only — download the project

**Option A — GitHub Desktop (easier for updates)**
1. Open **GitHub Desktop** → **File → Clone Repository**
2. Find **iated** in the list → the default save location is fine → click **Clone**
3. Once it finishes, click **Show in Explorer** to open the folder — this is where `start.bat` lives

**Option B — GitHub website (no app needed)**
1. Go to the repository on github.com
2. Click the green **Code** button → **Download ZIP**
3. Extract the ZIP somewhere easy to find (e.g. your Desktop or Documents)
4. Open the extracted folder — `start.bat` is inside

> **Getting updates (Option B):** Re-download and extract the ZIP again, replacing the old folder, then run `start.bat`.

### Every time — starting the site

1. Open **Docker Desktop** and wait until the bottom-left shows a green icon and says **Engine running**. You can minimise it after.
2. Open the project folder and double-click the start script for your system:
   - **Windows:** double-click **`start.bat`**
   - **Mac:** double-click **`start.command`**
     > First time on Mac only: right-click `start.command` → **Open** → **Open** (to get past the Mac security warning). After that, double-click works normally.
3. A terminal window runs for ~30 seconds then closes. Your browser will open automatically.
4. The site is at **http://localhost**

You do not need to open any code, edit any files, or keep any windows open. The site runs in the background until you shut down your computer.

**Test logins:**

| Role  | Email | Password |
|-------|-------|----------|
| Admin | admin@iated.org | ***REMOVED*** |
| Intern | intern@iated.org | ***REMOVED*** |

**When there's an update:** Open GitHub Desktop → click **Fetch origin** → **Pull origin** → double-click `start.bat` again.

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
