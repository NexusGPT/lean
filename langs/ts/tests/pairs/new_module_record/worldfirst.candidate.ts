// (the lead's word, 23 Nov) a module that throws AFTER a call into lean's world (the process model): the throw is kept
// and read as the evaluation's outcome by hs-module-throw alone; the own-throw rule does not cover it
const where = process.cwd();
const raw = where ? '{"max": 10' : '{}';
export const settings: { max: number } = JSON.parse(raw);
