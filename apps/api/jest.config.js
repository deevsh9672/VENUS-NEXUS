/** @type {import('jest').Config} */
module.exports = {
  coverageDirectory: "coverage",
  collectCoverageFrom: [
    "src/utils/money.ts",
    "src/services/withdrawal.service.ts",
    "src/services/webhook.service.ts",
  ],
  coverageThreshold: {
    global: {
      branches: 60,
      functions: 75,
      lines: 80,
      statements: 80,
    },
  },
  testTimeout: 30000,
  projects: [
    {
      displayName: "unit",
      preset: "ts-jest",
      testEnvironment: "node",
      testMatch: ["<rootDir>/tests/unit/**/*.test.ts"],
      clearMocks: true,
    },
    {
      displayName: "integration",
      preset: "ts-jest",
      testEnvironment: "node",
      testMatch: ["<rootDir>/tests/integration/**/*.test.ts"],
    },
  ],
};
