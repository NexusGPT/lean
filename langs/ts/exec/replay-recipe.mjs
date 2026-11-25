// JSON normally turns negative zero into zero. A resumed witness must describe
// the same recipe after a checker has parsed and stored its output.
import {RECIPE_BYTES} from './world-choices.mjs';

export function recipeSelector(data) {
  if (!data?.recipe) return null;
  if (typeof data.exactJSON === 'string') return data.exactJSON;
  return JSON.stringify({recipe:data.recipe,world:data.world ?? null},
    (_, value) => Object.is(value, -0) ? JSON.rawJSON('-0') : value);
}

export function savedRecipe(data) {
  const exactJSON = recipeSelector(data);
  if (!exactJSON || exactJSON === JSON.stringify({recipe:data.recipe,world:data.world ?? null})) return data;
  const saved = {...data, exactJSON};
  return Buffer.byteLength(JSON.stringify(saved)) <= RECIPE_BYTES ? saved :
    {omitted:'the exact numeric recipe exceeds the witness recipe byte bound'};
}

export function restoredRecipe(data) {
  if (!data?.recipe) return null;
  const ordinary = {recipe:data.recipe,world:data.world ?? null};
  if (data.exactJSON === undefined) return ordinary;
  if (typeof data.exactJSON !== 'string' || Buffer.byteLength(JSON.stringify(data)) > RECIPE_BYTES) return null;
  try {
    const exact = JSON.parse(data.exactJSON);
    return JSON.stringify(exact) === JSON.stringify(ordinary) ? exact : null;
  } catch { return null; }
}
