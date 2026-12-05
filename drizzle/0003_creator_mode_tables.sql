CREATE TABLE custom_characters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  personality TEXT NOT NULL,
  appearance TEXT NOT NULL DEFAULT '',
  start_relationship INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE custom_worlds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  setting TEXT NOT NULL,
  opening TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
