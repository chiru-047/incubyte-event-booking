/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  clearMocks: true,
  setupFiles: ['<rootDir>/tests/setup/env.ts'],
  globalSetup: '<rootDir>/tests/setup/globalSetup.ts',
  // Integration tests share one SQLite file, so run test files one at a time.
  maxWorkers: 1,
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts'],
};
