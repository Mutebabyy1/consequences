# Deploying Consequences — Railway or Render

This folder is the complete game (Version 38, everything included) packaged
to run on a normal web host. One process serves the game page **and** runs
the multiplayer server — shared worlds, join codes, dawn settlement, chat,
trades, trials, framing, all of it. Nothing about the game changes.

You do **not** need to edit any code. Both hosts below read the settings
straight from this folder (`Dockerfile`, `package.json`).

**Before you start, know these three things:**

1. **The game needs a persistent disk, or saves reset.** All saves and
   shared worlds live in one database file. Both hosts delete a service's
   files when it restarts *unless* you attach the disk/volume in the steps
   below. Do that step — it's the one people skip and regret.
2. **One optional key.** The "type anything" freeform boxes are judged by
   an AI model. Everything else in the game works with no key at all. If
   you want typed actions fully judged, add `OPENAI_API_KEY` (see
   "Environment variables" at the bottom). Without it, typed actions are
   still accepted — the world witnesses them but doesn't score them.
3. **Getting this folder to the host.** Railway and Render deploy from a
   GitHub repo, so the smooth path is: put this folder in a GitHub repo
   (github.com → New repository → upload files, or ask Muse to walk you
   through it), then connect the repo. Both hosts also accept a direct
   deploy from their dashboard/CLI if you'd rather skip GitHub.

---

## Option A — Railway

1. Go to **railway.com** and sign in (GitHub login is fine).
2. Click **New Project → Deploy from GitHub repo** and pick the repo
   holding this folder. (No repo yet? Railway's dashboard also offers
   "Empty project → Deploy from CLI" — the GitHub route is simpler.)
3. Railway detects the `Dockerfile` in this folder automatically. The
   start command is already set by it — you don't type one.
4. **Attach storage (don't skip):** open the service → **Settings →
   Volumes → New Volume**, mount path: `/data`.
5. **Set variables:** service → **Variables** tab → add:
   - `DATA_DIR` = `/data`
   - `OPENAI_API_KEY` = your key *(optional — see note 2 above)*
   - Do **not** set `PORT` — Railway provides it, and the server reads it.
6. **Get your link:** service → **Settings → Networking → Generate
   Domain**. That `*.up.railway.app` address is your public game link.
7. Open the link. You should see the game's front door. Create a Warden,
   then open Multiplayer and create a shared world — the join code it
   shows is what friends use to join you.

**Cost note:** Railway gives a small free trial credit, then it's
pay-as-you-go (a game this size is typically a few dollars a month,
volume included). The service sleeps on no plan only if you turn that
on — leave it off so your testers never hit a sleeping server.

## Option B — Render

1. Go to **render.com** and sign in (GitHub login is fine).
2. Click **New → Web Service** and pick the repo holding this folder.
   (This folder also includes a `render.yaml` blueprint: **New →
   Blueprint** and picking the repo sets everything below up for you,
   disk included — that's the easy path.)
3. If setting it up by hand instead, use:
   - **Runtime:** Docker (it reads this folder's `Dockerfile`)
   - **Start command:** *(leave as the Dockerfile's — `bun run server.ts`)*
   - **Instance type:** Starter or higher. The free instance spins down
     when idle and **cannot keep a disk**, which means saves and worlds
     would reset — fine for a one-night test, wrong for real testers.
4. **Attach storage (don't skip):** service → **Disks → Add Disk**,
   mount path: `/var/data`, size 1 GB.
5. **Set variables:** service → **Environment** tab → add:
   - `DATA_DIR` = `/var/data`
   - `OPENAI_API_KEY` = your key *(optional — see note 2 above)*
   - Do **not** set `PORT` — Render provides it, and the server reads it.
6. **Get your link:** the `*.onrender.com` address at the top of the
   service page is your public game link.
7. Open the link and check the front door, then create a shared world
   in Multiplayer and note its join code.

---

## Environment variables (the whole list)

| Variable | Required | What it does |
|---|---|---|
| `PORT` | set by host | The port the server listens on. Never set it yourself on Railway/Render. |
| `DATA_DIR` | yes, on a disk | Folder holding `consequences.db` — every save and shared world. Must point at the attached volume/disk mount path. Default `./data`. |
| `OPENAI_API_KEY` | optional | Powers the "type anything" freeform judge (solo, Creator free play, multiplayer freeform). Any OpenAI-compatible provider works. |
| `OPENAI_MODEL` | optional | Model for the freeform judge. Default `gpt-4o-mini`. |
| `OPENAI_BASE_URL` | optional | Provider endpoint. Default `https://api.openai.com/v1`. |
| `STATS_PASSWORD` | optional | Your own password for the private player counter at `/stats` (counts only, from the game's own saves). Leave unset and the page does not exist. Never write the value into any file — set it here, on the host, only. |

No other configuration exists. There are no secrets baked into this
package and no accounts system — Wardens are identified by a key stored
in each player's own browser, exactly as in the original.

## Running it on your own machine first (optional)

With [Bun](https://bun.sh) installed, from this folder:

```
bun install
bun run server.ts
```

Then open http://localhost:3000. The server prints its address and
creates `./data/consequences.db` on first boot.

## What's in this folder

- `public/` — the built game (the exact production build players get).
- `game/` — the game's server code and data model, byte-for-byte the
  files the Muse version runs (`actions.ts`, `schema.ts`).
- `server.ts` — the standalone host: serves `public/`, answers the
  game's action calls at `POST /actions`, binds `0.0.0.0:$PORT`.
- `lib/ctx.ts` — the standalone database (SQLite via the game's own
  migrations in `drizzle/`) and the freeform-judge wiring.
- `shim-sdk/` — a tiny stand-in for the Muse platform package the game
  imports, so the unmodified game code runs anywhere.
- `client-src/` — the game's full client source, kept for reference.
  To change how the game *plays or looks*, edit it in Muse and
  re-export; this package deploys the build, it doesn't rebuild it.
- `Dockerfile`, `render.yaml`, `railway.json` — host settings, ready.

## If something's wrong

- **Game loads but multiplayer says a world is gone / saves vanished
  after a redeploy:** `DATA_DIR` isn't on the attached disk, or the disk
  mount path doesn't match the variable. Fix those two to match exactly.
- **Typed actions answer with "the freeform judge is offline":** no
  `OPENAI_API_KEY` is set (or the provider errored — check the service
  logs for `[inference]`). Everything else is unaffected.
- **Host says the build failed:** make sure the *whole folder* was
  uploaded, including `shim-sdk/`, `drizzle/`, and `bun.lock`.
