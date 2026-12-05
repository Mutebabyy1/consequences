// Drizzle schema for this space.
//
// Consequence RPG keeps exactly one save slot: a single row whose `data`
// column holds the whole game state as JSON (current run + endings found).
// The story itself is authored content in the client, not database rows.

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const gameSaves = sqliteTable("game_saves", {
  id: integer("id").primaryKey(),
  data: text("data").notNull(),
  // When this ledger was first created. Set once, on the insert that
  // brings the ledger into being; later saves never move it. Rows that
  // predate the column stay null — their creation day is not recorded
  // anywhere, and nothing downstream pretends otherwise.
  createdAt: integer("created_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Creator Mode: the player's own characters and worlds/scenarios. These
// persist independently of any campaign or free-play run.
export const customCharacters = sqliteTable("custom_characters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  role: text("role").notNull().default(""),
  personality: text("personality").notNull(),
  appearance: text("appearance").notNull().default(""),
  backstory: text("backstory").notNull().default(""),
  secret: text("secret").notNull().default(""),
  // Round eight: the character's identity, as JSON
  // ({skin, heritage, gender, orientation, languages[]}) — every field
  // optional, stored as given so the creator's own words survive.
  identity: text("identity").notNull().default(""),
  startRelationship: integer("start_relationship").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const customWorlds = sqliteTable("custom_worlds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  setting: text("setting").notNull(),
  opening: text("opening").notNull(),
  era: text("era").notNull().default(""),
  tone: text("tone").notNull().default(""),
  powers: text("powers").notNull().default(""),
  dangers: text("dangers").notNull().default(""),
  conflict: text("conflict").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Shared (multiplayer) worlds: one row per shared Vesskar — its whole
// common state (factions, the dead, the attributed chronicle, votes,
// group events, the group's name) as JSON — plus one row per Warden in
// it, each holding that player's own state as JSON. Players drop in and
// out freely; the world persists on the server between visits.
export const mpWorlds = sqliteTable("mp_worlds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  hostToken: text("host_token").notNull(),
  state: text("state").notNull(),
  closed: integer("closed").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const mpPlayers = sqliteTable("mp_players", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  worldId: integer("world_id").notNull(),
  token: text("token").notNull(),
  name: text("name").notNull(),
  state: text("state").notNull(),
  lastSeen: integer("last_seen", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
