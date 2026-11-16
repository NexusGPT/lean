// (lane m-tail-proof, design/typed-child.md) The typed reading in a process of its own: pr.mjs writes its arguments to a
// file, this process reads them, runs typedReading, writes the result's entries as JSON, and exits, so the programs the
// reading builds (one per tsconfig, emit on) are let go with it and never sit beside the head readings pr.mjs keeps.
// node typed-child.mjs <arguments.json> <result.json>
import fs from 'node:fs';
import { typedReading } from './typed.mjs';
import { budgetClock } from './ci/group-clock.mjs';
const [inFile, outFile] = process.argv.slice(2);
const a = JSON.parse(fs.readFileSync(inFile, 'utf8'));
if (process.env.LEAN_MEM_TRACE) fs.appendFileSync(process.env.LEAN_MEM_TRACE, JSON.stringify({ typedChild: process.pid, changes: a.changes.length }) + '\n'); // (a measuring aid) the reading ran apart
// the run's budget clock, the same one pr.mjs reads (the process group's CPU, which this process is part of)
const clock = a.budget ? budgetClock('budget-clock-cpu', a.budget.clock) : null;
const out = typedReading({ root: a.root, project: a.project, changes: a.changes, wanted: a.wanted ? new Set(a.wanted) : null, over: clock ? () => clock.over(a.budget.seconds) : null });
fs.writeFileSync(outFile, JSON.stringify([...out]));
