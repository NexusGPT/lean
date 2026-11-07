'use strict';
// the repository's own wrapper: picks one of two configs by an option and spawns jest with the variables it sets
const { spawn } = require('child_process');
const argv = require('./argv');
function getEnvars() {
  const envars = { NODE_ENV: argv.env || 'development', RELEASE_CHANNEL: argv.experimental ? 'experimental' : 'stable' };
  if (argv.prod) { envars.NODE_ENV = 'production'; }
  return envars;
}
const config = argv.b ? './config.b.js' : './config.a.js';
spawn('node', [require.resolve('jest/bin/jest.js'), '--config', require.resolve(config)], { env: { ...getEnvars(), ...process.env }, stdio: 'inherit' });
