import { defineConfig, devices } from "@playwright/test";

const APP_PORT = 3199;
const FAKE_GROQ_PORT = 4012;
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  // Software WebGL (SwiftShader) shares the CPU: the home hero shader and the
  // /viewer scene starved each other when spec files ran in parallel workers.
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Headless has no GPU: software WebGL so the /viewer scene renders.
        launchOptions: {
          args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
        },
      },
    },
  ],
  webServer: [
    {
      // The model is faked: the real route and tool run against this server.
      command: "node e2e/fake-groq.mjs",
      url: `http://localhost:${FAKE_GROQ_PORT}/health`,
      env: { FAKE_GROQ_PORT: String(FAKE_GROQ_PORT) },
      reuseExistingServer: !isCI,
    },
    {
      // Production build, like CI and deploy: `npm run build` must run first.
      command: `npx next start -p ${APP_PORT}`,
      url: `http://localhost:${APP_PORT}`,
      env: {
        GROQ_API_KEY: "e2e-not-a-real-key",
        GROQ_BASE_URL: `http://localhost:${FAKE_GROQ_PORT}/openai/v1`,
        CHAT_RATE_LIMIT_PER_MIN: "100",
      },
      reuseExistingServer: !isCI,
      timeout: 60_000,
    },
  ],
});
