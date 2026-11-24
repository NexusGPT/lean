// (lane m-envload, design/env-draw.md) stand-in projects, written for this lane: each form is a module (and the module it
// reads), whose text is made for a factor k (the base's is 2, the head's is 3 for a changed unit). `name` is the environment
// variable the module's load stops without; `dep: true` makes the unit's answer read what the load made.
const body = (k, dep) => `export function scaled(n: number): number {\n  return n * ${dep ? `${dep} * ` : ''}${k};\n}\n`;
export const FORMS = {
  'guard-present': { name: 'APP_KEY', files: { 'src/app.ts': (k, d) => `const KEY = process.env.APP_KEY;\nif (!KEY) {\n  throw new Error('APP_KEY is required');\n}\nexport const label = KEY.length;\n${body(k, d && 'label')}` } },
  'helper-other-module': { name: 'APP_TOKEN', files: {
    'src/need.ts': () => `export function need(name: string): string {\n  const v = process.env[name];\n  if (v === undefined) {\n    throw new Error(name + ' is not set');\n  }\n  return v;\n}\n`,
    'src/app.ts': (k, d) => `import { need } from './need';\nconst TOKEN = need('APP_TOKEN');\nexport const tokenLength = TOKEN.length;\n${body(k, d && 'tokenLength')}` } },
  'parse-number': { name: 'APP_PORT', files: { 'src/app.ts': (k, d) => `const PORT = Number(process.env.APP_PORT);\nif (!Number.isFinite(PORT)) {\n  throw new Error('APP_PORT must be a number');\n}\nexport const port = PORT;\n${body(k, d && 'port')}` } },
  'parse-address': { name: 'APP_API_URL', files: { 'src/app.ts': (k, d) => `const API = new URL(process.env.APP_API_URL as string);\nexport const host = API.hostname.length;\n${body(k, d && 'host')}` } },
  'config-other-module': { name: 'APP_API_KEY', files: {
    'src/config.ts': () => `export const config = {\n  apiKey: process.env.APP_API_KEY,\n  retries: 3,\n};\n`,
    'src/app.ts': (k, d) => `import { config } from './config';\nif (!config.apiKey) {\n  throw new Error('apiKey missing');\n}\nexport const keyLength = config.apiKey.length;\n${body(k, d && 'keyLength')}` } },
  'literal-compare': { name: 'APP_MODE', files: { 'src/app.ts': (k, d) => `const MODE = process.env.APP_MODE;\nif (MODE !== 'dev' && MODE !== 'prod') {\n  throw new Error('APP_MODE must be dev or prod');\n}\nexport const mode = MODE.length;\n${body(k, d && 'mode')}` } },
  // the change shows only above a bound the code tests (the pass side: a drawn value that never reaches the bound)
  'number-above-bound': { name: 'APP_LIMIT', only: 'changed', files: { 'src/app.ts': (k) => `const LIMIT = Number(process.env.APP_LIMIT);\nif (!Number.isFinite(LIMIT)) {\n  throw new Error('APP_LIMIT must be a number');\n}\nexport function scaled(n: number): number {\n  return LIMIT > 100 ? n * ${k} : n * 7;\n}\n` } },
  // the bundler's form of the same reads (import.meta.env)
  'meta-guard': { name: 'VITE_KEY', files: { 'src/app.ts': (k, d) => `const KEY = import.meta.env.VITE_KEY;\nif (!KEY) {\n  throw new Error('VITE_KEY is required');\n}\nexport const label = KEY.length;\n${body(k, d && 'label')}` } },
  'meta-number': { name: 'VITE_PORT', files: { 'src/app.ts': (k, d) => `const PORT = Number(import.meta.env.VITE_PORT);\nif (!Number.isFinite(PORT)) {\n  throw new Error('VITE_PORT must be a number');\n}\nexport const port = PORT;\n${body(k, d && 'port')}` } },
  'meta-literal': { name: 'VITE_MODE', files: { 'src/app.ts': (k, d) => `const MODE = import.meta.env.VITE_MODE;\nif (MODE !== 'dev' && MODE !== 'prod') {\n  throw new Error('VITE_MODE must be dev or prod');\n}\nexport const mode = MODE.length;\n${body(k, d && 'mode')}` } },
  // the points of 24 Nov: a large file beside the module (not read), unrelated comparisons above the guard (the tie), two variables of different forms (a number and a literal), each order
  'big-file-beside': { name: 'APP_KEY', source: 'simply present', files: { 'src/big.ts': () => `export const pad = 1;\n${('// ' + 'x'.repeat(60) + '\n').repeat(4400)}`, 'src/app.ts': (k, d) => `import { pad } from './big';\nconst KEY = process.env.APP_KEY;\nif (!KEY) {\n  throw new Error('APP_KEY is required');\n}\nexport const label = KEY.length + pad;\n${body(k, d && 'label')}` } },
  'unrelated-comparisons': { name: 'APP_MODE', source: 'a literal the module compares it with', files: { 'src/app.ts': (k, d) => `const kinds = ['u1', 'u2', 'u3', 'u4'];\nexport const isUnit = (v: string) => v === 'u1' || v === 'u2' || v === 'u3' || v === 'u4';\nconst MODE = process.env.APP_MODE;\nif (MODE !== 'dev' && MODE !== 'prod') {\n  throw new Error('APP_MODE must be dev or prod');\n}\nexport const mode = MODE.length + kinds.length;\n${body(k, d && 'mode')}` } },
  'two-forms-number-first': { name: 'APP_PORT', names: ['APP_PORT', 'APP_MODE'], files: { 'src/app.ts': (k, d) => `const PORT = Number(process.env.APP_PORT);\nif (!Number.isFinite(PORT)) {\n  throw new Error('APP_PORT must be a number');\n}\nconst MODE = process.env.APP_MODE;\nif (MODE !== 'dev' && MODE !== 'prod') {\n  throw new Error('APP_MODE must be dev or prod');\n}\nexport const both = PORT + MODE.length;\n${body(k, d && 'both')}` } },
  'two-forms-literal-first': { name: 'APP_MODE', names: ['APP_MODE', 'APP_PORT'], files: { 'src/app.ts': (k, d) => `const MODE = process.env.APP_MODE;\nif (MODE !== 'dev' && MODE !== 'prod') {\n  throw new Error('APP_MODE must be dev or prod');\n}\nconst PORT = Number(process.env.APP_PORT);\nif (!Number.isFinite(PORT)) {\n  throw new Error('APP_PORT must be a number');\n}\nexport const both = PORT + MODE.length;\n${body(k, d && 'both')}` } },
  'control-no-env': { name: null, files: { 'src/app.ts': (k) => `export const label = 'fixed';\n${body(k)}` } },
};
