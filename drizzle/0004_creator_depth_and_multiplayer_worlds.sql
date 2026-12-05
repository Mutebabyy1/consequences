ALTER TABLE custom_characters ADD COLUMN backstory TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE custom_characters ADD COLUMN secret TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE custom_worlds ADD COLUMN era TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE custom_worlds ADD COLUMN tone TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE custom_worlds ADD COLUMN powers TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE custom_worlds ADD COLUMN dangers TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE custom_worlds ADD COLUMN conflict TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE mp_worlds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  host_token TEXT NOT NULL,
  state TEXT NOT NULL,
  closed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE mp_players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  world_id INTEGER NOT NULL,
  token TEXT NOT NULL,
  name TEXT NOT NULL,
  state TEXT NOT NULL,
  last_seen INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
