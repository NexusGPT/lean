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
  'control-no-env': { name: null, files: { 'src/app.ts': (k) => `export const label = 'fixed';\n${body(k)}` } },
};
