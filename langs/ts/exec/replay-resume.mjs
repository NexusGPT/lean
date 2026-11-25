#!/usr/bin/env node
// Explicit search of units for which exact replay retired every kept witness.
// Its supervisor uses the same CPU and wall accounting as exact replay.
import {runReplayList} from './replay-batch.mjs';
await runReplayList({resume:true});
