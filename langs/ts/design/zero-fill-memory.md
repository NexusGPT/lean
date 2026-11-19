# Unwritten memory reads zeros (lane m-host-module-witness)

## Rule

Inside lean's runs, memory a program did not write reads the same on both sides and on every run: zeros, as a fresh page reads. Zeros are what Buffer.alloc, a typed array and an ArrayBuffer already give, so the two forms of an allocation agree on the content and differ only in the call.

## Where

`exec/run.mjs memoryFlags()`: Node's `--zero-fill-buffers` on every process lean starts to run unit code. It is applied in two places:
- `workerFlagsFrom`: the lane B worker and the new-unit children;
- pr.mjs: the ledger worker, whose in-process runs are the units no parent holds.

Node fills each allocation itself, so every door is covered:
- Buffer.allocUnsafe and allocUnsafeSlow;
- a slice of the buffer pool;
- the `buffer` module's Buffer as well as the global one.

Measured on node 24 (out/forecast/wbuild/zf-plain.txt and zf-zero.txt): without the flag, allocUnsafe(64) after a pool write and allocUnsafe(8192) are not zeros; with it, both read zeros.

## A true difference stays

`exec/run.mjs bufferDoors(env)`: the sandbox's global Buffer records each call of an unsafe door as a request of the side's trace (`global:Buffer.allocUnsafe`, its arguments).
- An old side that zero-fills (Buffer.alloc) and a new side that hands out unwritten memory differ by that request.
- Before this change the witness control dropped that difference as noise, because the new side differed from itself.
- Limit: the platform's `buffer` module keeps the zero fill but not the request.

## Switch

`LEAN_BREAK=zero-fill-memory`.

## Test

`tests/zero-fill-memory.mjs`. Red before: (a) ASK "differs from itself", and (b) the true difference dropped as noise.
