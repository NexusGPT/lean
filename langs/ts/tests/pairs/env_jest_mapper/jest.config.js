module.exports = {
  testEnvironment: 'jsdom',
  moduleNameMapper: {
    '^@app/(.*)$': '<rootDir>/src/$1',
  },
  setupFilesAfterEnv: ['<rootDir>/test/setup.js'],
  globals: {
    __FEATURE__: 'beta',
  },
};
