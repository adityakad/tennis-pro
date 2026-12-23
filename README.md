# Tennis Pro

ATP and WTA rankings, player profiles, match results and head-to-head records, built on real tour data.

**Live:** https://tennis-pro-vluk.onrender.com · **API docs:** https://tennis-pro-api.onrender.com/swagger

The app has two parts:
- **API**: ASP.NET Core (.NET 10) with EF Core and SQLite, OpenAPI/Swagger, and 25 integration tests.
- **Web**: React 19, Vite and three.js. The whole site is a tennis court, and the home page is a 3D stadium with a playable game.

Both run on Render's free plan from a single Blueprint.

```
┌──────────────────────┐   fetch /api/*   ┌────────────────────────────┐
│  web/  React + Vite  │ ───────────────▶ │  api/  ASP.NET Core 10     │
│  static site         │                  │  controllers → EF Core     │
└──────────────────────┘                  │  SQLite seeded from JSON   │
                                          └────────────────────────────┘
                                                       ▲
                                    data/build_seed.py │ CSV → JSON
                                          Jeff Sackmann tennis dataset
```

## What's in it

- **The stadium** (home page): one 3D scene that follows you down the page.
  - *Two tours, net to net:* the men's and women's top tens as towers of ranking points, facing each other across the net.
  - *Rivalries:* every meeting is a shot over the net, bouncing the way that surface makes a ball bounce.
  - *The four Grand Slams:* the court changes surface under you, from clay to a floodlit night session to grass.
  - *Take the racket:* climb the real top ten, from No. 10 to No. 1. Winners get a slow-motion line-call replay.
- **Pick your court:** clay, hard or grass recolours the whole site.
- **For everyone:** three.js loads only after the page is ready. Without 3D you get a painted court, and with reduced motion you get still pictures.

- **Data:**
  - Top 200 players per tour (rankings as of 8 June 2026).
  - Every 2025–26 tour-level match between them: about 6,700 matches.
- **Players:** a paged and searchable ranking list. Each profile has:
  - win/loss record, titles and recent form
  - a win-rate breakdown by surface
  - match history, filterable by surface
- **Matches:** filter by tour, surface, round, tournament or date range.
- **Tournaments:** every event with its champion.
- **Head-to-head:** any two players on the same tour, with their record overall and on each surface, and every meeting.
- **No blank screens:** the site ships with saved copies of the answers people open first (the home page, top-10 profiles, first ranking pages and a few rivalries). They show at once, and live results replace them when the API replies.
- **Write API:** create, update and delete matches. These calls need an `X-Api-Key` header, which is checked with a fixed-time comparison. When no key is configured, writes are turned off and return 403.
- **Production basics:**
  - RFC 7807 problem details for every error
  - validation on all inputs
  - output caching, cleared on every write
  - a per-IP rate limit of 120 requests a minute
  - a `/health` endpoint
  - CORS from config
  - forwarded headers for Render's proxy
  - a container that runs as a non-root user

## API

| Method | Route | |
|---|---|---|
| GET | `/api/meta` | Dataset summary and licence |
| GET | `/api/players?tour=&search=&country=&page=&pageSize=` | Ranked players |
| GET | `/api/players/{id}` | Profile, record, surface splits, form |
| GET | `/api/players/{id}/matches?surface=&page=` | A player's matches |
| GET | `/api/matches?tour=&surface=&tournament=&round=&from=&to=&page=` | Matches, newest first |
| GET | `/api/matches/{id}` | One match |
| POST / PUT / DELETE | `/api/matches[/{id}]` | Needs `X-Api-Key` |
| GET | `/api/tournaments?tour=&surface=` | Events with champions |
| GET | `/api/head-to-head?player1=&player2=` | Rivalry summary |

Full schema: `/openapi/v1.json`. Interactive docs: `/swagger`.

## Run it locally

You need the .NET 10 SDK and Node 22.

```bash
# API on http://localhost:5232 (Development uses admin key "dev-admin-key")
cd api/TennisPro.Api
dotnet run --urls http://localhost:5232

# Web on http://localhost:5173
cd web
cp .env.example .env
npm install
npm run dev
```

Run the tests:

```bash
dotnet test api/TennisPro.Api.Tests
cd web && npm run lint && npm run check:rally
```

The tests start the real app with `WebApplicationFactory`, each suite on its own temporary SQLite database seeded from the real data.

### With Docker only

```bash
docker build -t tennis-pro-api api/TennisPro.Api
docker run -p 5232:8080 -e Cors__AllowedOrigins__0=http://localhost:5173 tennis-pro-api
```

## Pipeline

Every push to `main` goes through GitHub Actions (`.github/workflows/ci.yml`):

1. **Test:** the API integration tests, and the web lint, build and a check of the game's ball physics.
2. **Build:** the API's Docker image, only if step 1 passes.
3. **Smoke test:** `scripts/smoke-test.sh` starts that image and checks its health, seeded data, docs, locked-down writes and non-root user. It also fails if the site's saved results no longer match what the API returns.
4. **Publish:** the tested image goes to GitHub Container Registry, tagged with the commit SHA and `latest`.
5. **Deploy:** Render deploys only after every check passes (`autoDeployTrigger: checksPass`). It builds from the same commit and Dockerfile rather than pulling the published image.

Pull requests run steps 1 to 3. The pipeline stores no SSH keys or deploy secrets.

To run an earlier version locally, use its commit SHA as the tag:

```bash
docker run -p 5232:8080 ghcr.io/adityakad/tennis-pro-api:<commit-sha>
```

To roll back the live site, use **Rollback** on an earlier deploy in Render.

## Deploy

`render.yaml` is a Render Blueprint. Steps:
1. In Render, choose **New → Blueprint** and pick this repo.
2. Render creates the API (Docker) and the web app (static site). It generates the admin key.

If your services get different URLs, update `Cors__AllowedOrigins__0` (the site's URL) and `VITE_API_URL` (the API's URL) in `render.yaml`.

A few things to know about the free plan:
- The API sleeps after 15 minutes idle, so the first request can take up to a minute. Until it answers, the web app shows saved results with a note saying so.
- The SQLite database is rebuilt from the bundled seed on every start. Matches added through the write API last only until the next restart.

## Refreshing the data

```bash
python data/build_seed.py <folder with atp_*/wta_* CSVs>
```

The script:
- keeps the top 200 per tour at the latest ranking date
- keeps 2025+ matches where both players are in that set
- fixes tournament names
- writes `api/TennisPro.Api/Data/Seed/*.json`

Then start the API and refresh the saved copies the site ships with:

```bash
cd web
npm run save -- http://localhost:5232
```

## Data and licence

Tennis data © Jeff Sackmann / Tennis Abstract, licensed [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). It is used here for non-commercial purposes, and the derived seed files carry the same licence. The application code is MIT.
