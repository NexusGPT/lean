// A search is possible only when the matching replay retired every witness.
import {conflictingWorld} from './world-choices.mjs';
import {savedRecipe, recipeSelector} from './replay-recipe.mjs';
import {createHash} from 'node:crypto';
import {broken} from '../break.mjs';
import {completingFloor, reachOf, reachRule, sameKeys} from '../reach-row.mjs';
import {runPair} from './run.mjs';
import {keptSignature, retiredWords} from './replay-judge.mjs';

function retiredInputs(kept) {
  const draws = [], quietDraws = [], recipes = [], programs = [];
  for (const w of kept) {
    if (Number.isSafeInteger(w.input) && w.input >= 0) (w.quiet || w.record?.quiet ? quietDraws : draws).push(w.input);
    else if (w.recipeData?.recipe) recipes.push(recipeSelector(w.recipeData));
    else if (Array.isArray(w.programData)) programs.push(JSON.stringify(w.programData));
    else return null;
  }
  return {draws,quietDraws,recipes,programs};
}

export async function resumeUnit(it, judge) {
  const exact = it.exactReplay, ledger = exact?.retirement;
  const words = Number.isSafeInteger(ledger?.count) && ledger.count > 0 ? retiredWords(ledger.count) : null;
  let compared = 0;
  const finish = (verdict, why, extra = {}) => ({verdict,reason:[why,words].filter(Boolean).join('; '),compared,...extra});
  if (broken('retire-ordinary-equal')) return finish('ASK','retirement is disabled');
  const kept = it.kept;
  const conflict = conflictingWorld(exact) || kept?.map(conflictingWorld).find(Boolean);
  if (conflict) return finish('ASK',conflict.why,{worldChoices:conflict.worldChoices});
  if (!it.historyPlan || !ledger?.eligible || ledger.version !== 3 || !words || exact.unit !== it.unit ||
      (exact.result ?? exact.word) !== 'does not repeat' || exact.nonrepeat?.failed !== 'ordinary-equal' ||
      ledger.signature !== keptSignature(createHash,it.unit,it.historyPlan,kept) ||
      !Array.isArray(ledger.retired) || ledger.retired.length !== kept.length ||
      ledger.retired.some((r,i) => r.witness !== i || !['mounted','history'].includes(r.proof) || r.unmatched?.parent !== 0 || r.unmatched?.candidate !== 0 || !r.ordinary?.parent || !r.ordinary?.candidate) ||
      ledger.count !== new Set(kept.map(w=>JSON.stringify([w.input,w.quiet ?? w.record?.quiet]))).size)
    return finish('ASK','the unit, draw plan or complete ordinary-equal retirement does not match');
  const retired = retiredInputs(kept);
  if (!retired) return finish('ASK','a retired input has no repeatable selector');
  const opts = {parent:it.parent,candidate:it.candidate,unit:it.unit,n:it.n,seed:it.seed,
    project:it.project,ms:it.ms,unitSeconds:it.unitSeconds,inProcess:true,recordHead:'resume',retired};
  const r = await runPair(opts);
  const b = r.bound ?? {};
  compared = Math.min(b.sameArgument?.compared ?? 0, b.clockCuts?.completedBoth ?? b.behaviour?.inputs?.drawn ?? 0);
  if (r.verdict === 'WITNESS') {
    let why;
    for (const w of r.witnesses ?? []) {
      const witness = {input:w.input, args:w.args, where:w.where};
      if (!w.where) Object.assign(witness,{parent:w.parent,candidate:w.candidate});
      if (w.recipeData) witness.recipeData = savedRecipe(w.recipeData);
      for (const key of ['programData','worldChoices','through']) {
        if (w[key] !== undefined) witness[key] = w[key];
      }
      const quiet = w.quiet ?? w.record?.quiet;
      if (quiet) witness.quiet = quiet;
      const saved = JSON.parse(JSON.stringify(witness));
      const fresh = await judge(saved);
      if (fresh.result === 'repeats') return finish('WITNESS',fresh.why,{witness:saved,replay:fresh});
      why ??= fresh.why;
    }
    return finish('ASK',why ?? 'the resumed search kept no repeatable witness');
  }
  if (r.verdict !== 'PASS-bounded') return finish('ASK',r.reason ?? 'the resumed comparison ended at ' + r.verdict);
  const row = {unit:it.unit,verdict:r.verdict,reason:r.reason,certificate:{lanes:{B:{bound:b}}}};
  row.reach=reachOf(row);
  sameKeys(row);
  reachRule(row);
  const floor = Math.min(it.n,completingFloor());
  if (row.verdict !== 'PASS-bounded' || row.reach?.measured === false || !row.reach?.targets ||
      row.reach.reached !== row.reach.targets || !row.reach.completing || row.reach.completing.min < floor ||
      compared < floor || r.envDrawn?.complete === false || b.drawsCut || b.budgetSkipped || b.clockCuts?.inputs)
    return finish('ASK',row.verdict === 'ASK' ? row.reason : `after retirement, ${compared} common inputs compared; the reach, floor of ${floor} or time budget is incomplete`, {reach:row.reach});
  return finish('PASS-bounded',`${compared} common inputs compared; every changed statement meets the floor of ${floor}`,{reach:row.reach});
}
