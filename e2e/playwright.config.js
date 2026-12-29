import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests for the website and the examples it shows, against Sluurp checked out beside this repository.
 *
 * These run against the real binary on a real SQLite file, not a mock: the
 * defects worth catching here — an API rule refusing a write, a bundle
 * promotion changing what is served, a component's class name disagreeing with
 * the stylesheet — only exist when the whole thing is assembled.
 */
export default defineConfig({
  testDir: "./tests",
  // Each test file boots its own server and database (support/server.js), so
  // files run side by side; inside a file, tests run in order, as they share
  // that worker's data.
  //
  // Half the cores, not all of them. Each worker is a browser and a server,
  // and with every core taken the machine's own work (an editor, a build)
  // slowed simple steps past their timeouts. Measured on 16 cores: 16
  // workers 38 s, 8 workers 42 s, 4 workers 52 s, and with 6 cores kept
  // busy, 8 and 4 stayed clean where 16 did not. In CI, 4: a runner has
  // 2–4 cores, and half of that would be one or two.
  workers: process.env.CI ? 4 : "50%",
  fullyParallel: false,
  // A failing assertion here means a real defect; a retry would only hide a
  // flaky test, which is worth finding rather than papering over.
  retries: 0,
  // Ten seconds for a thing to appear, not the default five. The binary is
  // usually the debug build (see support/server.js), and the translation
  // test drives two browsers and a live session at once: under a full run it
  // occasionally took more than five to draw a page, failing at a different
  // step each time — slowness, not a defect, and not something a retry
  // should hide either.
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    // Set by the global setup, which starts the server on a port the OS
    // chose. Workers are spawned after that runs and inherit it, which is
    // what makes a config read at import time end up with the right address.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // Firefox as well: what is quick in one engine (a canvas measuring text,
  // a font loading) is not always so in the other, and people use both.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  ],
});
