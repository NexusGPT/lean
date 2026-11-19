// (m-go-kinds, design/sandbox-allow-list.md "Trust") lean's own git: one closed command for every git lean runs in a
// checkout (pr.mjs, convert.mjs, exec/run.mjs, exec/sandbox-list.mjs). A unit's code runs in that checkout's process
// tree; where a project's list let it write there, a .git config, a hook or an attributes filter of its own must not run
// when lean runs git after it. The settings are the checker's (harness/sidegit.py): no global or system configuration,
// an empty HOME, fsmonitor off, an empty hooks folder, no credential helper, no prompt, https the only protocol, no
// signature verified.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { broken } from '../break.mjs';

let empty = null;
// (lane m-merge-lean, design/temp-left.md) the empty folder goes when this process exits; before, every process left one
// (2,516 on machine 1). LEAN_BREAK=temp-left: kept, as before
const emptyDir = () => { if (!empty || !fs.existsSync(empty)) { empty = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-git-empty-')); const made = empty; if (!broken('temp-left')) process.once('exit', () => { try { fs.rmSync(made, { recursive: true, force: true }); } catch { /* gone or refused */ } }); } return empty; };
export const CLOSED_CONFIG = ['core.fsmonitor=false', 'credential.helper=', 'protocol.allow=never', 'protocol.https.allow=always',
  'submodule.recurse=false', 'log.showSignature=false', 'gpg.program=/bin/false',
  'diff.ignoreSubmodules=all', 'status.submoduleSummary=false']; // (round ten-b) git status never looks into a gitlink folder (its own config's filters)
export const closedArgs = () => [...CLOSED_CONFIG, `core.hooksPath=${emptyDir()}`].flatMap((c) => ['-c', c]);
export const closedEnv = (base = process.env) => ({ ...base, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0',
  GIT_CONFIG_COUNT: '0', GIT_CONFIG_PARAMETERS: '', GIT_ASKPASS: '/bin/false', SSH_ASKPASS: '/bin/false', HOME: emptyDir(), XDG_CONFIG_HOME: emptyDir() });
// spawnSync('git', args, options) with the closed settings before `args` and the closed environment over options.env
export const closedSpawn = (args, options = {}) => spawnSync('git', [...closedArgs(), ...args], { ...options, env: closedEnv(options.env ?? process.env) });
// (m-go-kinds) lean's OWN repository (its version and record head), never a checkout under check: the closed command
// with safe.directory for that repository alone, in the command's scope. The secured install reads a lean copy owned by
// root as the test user; the closed command drops the global configuration and with it any safe.directory entry
const ownTop = (dir) => { for (let d = path.resolve(dir); ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, '.git'))) return fs.realpathSync(d); if (path.dirname(d) === d) return path.resolve(dir); } };
export const ownRepoSpawn = (dir, args, options = {}) => closedSpawn(['-c', `safe.directory=${ownTop(dir)}`, '-C', dir, ...args], options);
