import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
const BASE_URL = `http://localhost:${PORT}`;

// Kept apart from ./build so a bundle that points at the fake API can never be deployed by mistake.
const OUT_DIR = "node_modules/.cache/e2e-build";

export default defineConfig({
    testDir: "./e2e",
    timeout: 60_000,
    expect: { timeout: 10_000 },
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
    use: {
        baseURL: BASE_URL,
        locale: "en-CA",
        timezoneId: "America/Vancouver",
        trace: "retain-on-failure",
    },
    projects: [
        {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] },
        },
    ],
    // Test the production bundle, since that is what a build tool upgrade is most likely to break.
    webServer: {
        command: `npx vite build --outDir ${OUT_DIR} && npx vite preview --outDir ${OUT_DIR} --port ${PORT} --strictPort`,
        url: BASE_URL,
        timeout: 300_000,
        reuseExistingServer: false,
        // These take priority over any local .env file.
        env: {
            VITE_BASE_URL: `${BASE_URL}/mock-api`,
            VITE_DEFAULT_EXTENT: "-15695801,6000000,-5860759.5,9000000",
            VITE_DEFAULT_LANGUAGE: "en",
            VITE_GAMEASUREMENTID: "",
        },
    },
});
