import { fileURLToPath } from 'node:url';
// the runner's alias comes from a plugin's call, which lean does not read: lean's loader holds `host-fork` as a handle
const own = () => ({ name: 'own', config: () => ({ resolve: { alias: { 'host-fork': fileURLToPath(new URL('./fork/config.ts', import.meta.url)) } } }) });
export default { plugins: [own()], test: { environment: 'node' } };
