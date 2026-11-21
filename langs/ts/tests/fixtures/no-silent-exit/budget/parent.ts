// a walk through the environment that never ends, while the module loads: each step reads its package's next member,
// and a member read at load is a handle (no leaf there), so the fake path grows by a step per turn and outgrows the fake
// path budget of 400 characters as it is counted (fake.mjs pathSize), so the run asks (ASK budget, never a silent exit).
// The typed inputs reach it no more: the generator stops at depth 9 and a step counts at most 32 characters (7921c8a272)
import * as kit from "settings-kit";
let cursor: any = kit;
for (let i = 0; i < 120; i++) cursor = cursor.next;
export const readSettings = (settings: { on: boolean }): boolean => settings.on && cursor !== undefined;
