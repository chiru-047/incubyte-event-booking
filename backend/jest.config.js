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
  // These tests use a real database and start Prisma's query engine per
  // file, so the 5s default is too tight for small CI runners. Applies to
  // hooks (beforeEach) as well as tests.
  testTimeout: 30000,
  // On GitHub Actions also report failures as annotations on the run.
  reporters: process.env.GITHUB_ACTIONS ? ['default', 'github-actions'] : ['default'],
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts'],
};
