# worker-last-words: a worker that dies before its verdict leaves its own words in the row

## What was missing

The lane B worker (exec/worker.mjs) runs each unit in a child process. When the child exited before a verdict, the row
said `harness: the lane B worker exited (code N | SIGNAL) before a verdict; pending: <phase>` and nothing more: the
worker's stderr was inherited, so the escaped error's words (lean's `unhandled rejection outside a unit run: Error: ...`
line, Node's `FATAL ERROR ... heap out of memory`) reached only the process log, never the record. The fake-context bug
(react devtools, `fault: ...__leanContext.toJSON`) was in the records for days as `exited (code 1)`.

## The rule

The worker's stderr is piped: every byte passes through to the parent's stderr as before, and the last 4,000 characters
are kept. A worker that exits before a verdict leaves `...; pending: <phase>; its last words: <lines>`: from the last line
that names an error (`lean: `, `FATAL ERROR`, an `Error:`), at most 4 lines and 500 characters; the last 3 lines when none
names one.

## Limits

- Words a worker writes after its last error line beyond 4 lines are cut.
- A worker killed at its bound (spin-bound) is unchanged: that row names the bound already.

## Switch and test

`LEAN_BREAK=worker-last-words`: the stderr is inherited, as before. Test: `tests/worker-last-words.mjs`, using
`LEAN_WORKER_CRASH_TEST=late-rejection` (exec/worker.mjs: a rejection nothing handles, made after the run, the worker
dies before its reply): the row names code 1, the phase and the error's words; under `--break` the code and the phase only.
