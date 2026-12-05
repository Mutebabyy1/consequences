// Standalone stand-in for the Muse `@hatch/space-sdk` server surface.
//
// The game's server code (game/actions.ts) was written against the Muse
// Spaces runtime, which provides exactly three things this shim replaces:
//
//   1. `defineAction` — in Muse it registers an action with the platform;
//      here it simply returns the definition so server.ts can dispatch to
//      it over HTTP. Request/response validation still happens in
//      server.ts, using the same Zod schemas the game declares.
//   2. `z` — re-exported from Zod, identical to the Muse runtime.
//   3. The `Ctx` / `ActionsModule` types — erased at runtime; the real ctx
//      (SQLite database + inference) is built in lib/ctx.ts.
//
// Nothing about the game's logic changes: game/actions.ts and
// game/schema.ts in this package are byte-for-byte the files the live
// Muse artifact runs.

import { z } from "zod";

export { z };

export interface ActionDef {
  description?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  request: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  response: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (ctx: any, args: any) => Promise<any>;
}

export function defineAction(def: ActionDef): ActionDef {
  return def;
}

// Type-only surface used by game/actions.ts. The standalone ctx object is
// assembled in lib/ctx.ts and structurally provides everything handlers
// touch: ctx.db(), ctx.inference.complete(), ctx.invalidateQueries().
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Ctx = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ActionsModule = Record<string, ActionDef>;
