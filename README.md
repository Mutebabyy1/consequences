# Consequences — standalone deploy package

The complete game (Version 38 — The Harbor, Organized: view-switching
organization, What's New, performance and integrity work, on top of Version 37 and Version 36's typed-words
preset matching, the Organized Harbor & the Afterlife Book, the
Wide Harbor: the shared Harbor Board of gigs and bounties, the
Drowned Quarter, the Ferryman's road, nine classes, live NPC
texting, the Undertide below the city — plus hunger & hearth,
framing, and all earlier systems), exported from
Muse as a self-contained package for a generic host: built client,
the game's own unmodified server code, and a small standalone host
(SQLite persistence, `PORT`/`0.0.0.0`, environment-only config).

**To deploy, follow [DEPLOY.md](./DEPLOY.md)** — Railway and Render
steps, start command, and environment variables, start to finish.

Quick local run (Bun): `bun install && bun run server.ts` →
http://localhost:3000
