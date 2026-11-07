'use strict';
module.exports = {
  setupFiles: [require.resolve('./setupEnvironment.js')],
  testEnvironment: 'node',
  modulePathIgnorePatterns: ['/build/'],
};
