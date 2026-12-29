---
title: Testing
description: Write Playwright-style end-to-end tests in tests/ and run them interactively in the admin UI or headlessly with sluurp test and coverage reporting.
section: Testing
order: 1
---

# Testing

Write Playwright-style end-to-end and API tests in `tests/` and execute them interactively inside the admin UI or headlessly in CI with `sluurp test`.

Sluurp includes a built-in test runner that drives whichever local Chrome, Edge, or Chromium installation is already on your machine—no separate Node.js or Playwright installation required:

```tsx title="tests/notes.test.tsx"
import { expect, test } from "sluurp/test";

test("adds a note", async ({ page }) => {
  await page.goto("/notes");
  await page.getByLabel("Title").fill("Milk");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText("Milk")).toBeVisible();
});

test("requires authentication to list notes", async ({ request, admin }) => {
  expect((await request.get("/api/collections/notes/records")).status).toBe(403);
  expect((await admin.get("/api/collections/notes/records")).ok).toBe(true);
});
```

Features:

- Familiar Playwright locator API with auto-waiting actions and retrying assertions
- Live visual test runner in the admin UI with auto-run on save
- Headless CI runner (`sluurp test`) with `lcov.info` coverage output
- Built-in support for testing plugins directly from a plugin repository
- Type-driven mock data (`mock<T>()`) and Standard Schema validation (`schemaOf<T>()`)

## Writing tests

Each test receives three fixtures:

- `page`: a fresh browser frame exposing `goto`, `reload`, `locator`, `getByRole`, `getByText`, `getByLabel`, `getByPlaceholder`, and `getByTestId`, with actions including `click`, `fill`, `press`, `check`, `hover`, and `textContent`.
- `request`: an unauthenticated HTTP client targeting your app's API.
- `admin`: a superuser-authenticated HTTP client for test setup and assertions.

Locator actions automatically wait until target elements are attached and visible—and inside islands, wait until hydration finishes.

Assertions on `page` or locators retry for up to 5 seconds (matching Playwright), supporting `toBeVisible`, `toBeHidden`, `toHaveText`, `toContainText`, `toHaveCount`, `toHaveValue`, `toHaveAttribute`, `toBeChecked`, `toBeEnabled`, `toBeDisabled`, `toHaveURL`, and `toHaveTitle`. Plain value assertions check once; use `expect.poll(() => value)` to retry arbitrary async checks.

Organize suites with `test.describe`, `test.beforeEach`, `test.afterEach`, `test.beforeAll`, `test.afterAll`, `test.only`, and `test.skip`.

## Running tests in the admin UI

Open **Tests** in the admin sidebar to browse and execute test files while watching each test drive your live app frame. Click any test result to inspect individual steps and failure details. Enable **Auto-run** to re-run modified test files immediately on save (or re-run the entire suite when app source files change).

## Running tests headlessly

```sh title="Terminal"
sluurp test --public app
```

Sluurp boots your app against a clean temporary database, runs all test files in headless Chrome, Edge, or Chromium, streams results to stdout, and exits with code `1` on failure.

- `--grep <pattern>`: filter tests by name
- `--browser-path <path>` or `SLUURP_BROWSER`: specify a browser executable
- `--no-browser`: start the runner without launching a browser and print a local URL you can open manually to watch tests live

Plugins can be tested directly from their folder (`sluurp test --public plugins/invoices`). Sluurp scaffolds a temporary host app, copies sibling plugins from the repository, and installs remaining dependencies from the registry.

## Code coverage

```sh title="Terminal"
sluurp test --public app --coverage
```

Prints per-file line coverage for browser-executed app code and writes `coverage/lcov.info` for editors and CI coverage services. Server-rendered routes execute outside the browser and are not included in browser coverage.

## Generating mock data from TypeScript types

Import `mock<T>()` and `schemaOf<T>()` from `sluurp/schema` to generate deterministic sample data or JSON Schemas directly from TypeScript interfaces declared in the same file:

```ts title="components/customer-list.stories.tsx"
import { mock, schemaOf } from "sluurp/schema";

interface Customer { name: string; email: string; age: number; plan: "free" | "pro" }

const customers = mock<Customer>(20);  // 20 deterministic mock records
const one = mock<Customer>();          // single mock record
const shape = schemaOf<Customer>();    // JSON Schema + Standard Schema validator
```

Generated values match field names and types realistically (names for `name`, emails for `email`, amounts for `price`, valid union members) and remain deterministic across runs.

`schemaOf<T>()` implements [Standard Schema](https://standardschema.dev), so it works anywhere Zod schemas are accepted—including route/hook `input` validation, React Hook Form resolvers, and `ctx.ai`. Call `shape["~standard"].validate(value)` to validate values directly.

## Component story tests

Component stories can also define interactive `play` functions that execute in Storyboard's **Test** tab. See [Storyboard](/docs/storyboard).
