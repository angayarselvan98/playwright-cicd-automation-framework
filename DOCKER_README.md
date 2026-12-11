# Running the Playwright tests with Docker

The Docker image contains everything needed to run this test suite: Node.js, npm
dependencies, Playwright 1.65.1, the browsers and their system libraries. You do
**not** need Node.js, npm or Playwright on your machine, only Docker.

Your normal local workflow (`npx playwright test`) is unchanged.

---

## 1. Prerequisites

| Requirement | Notes |
|---|---|
| Docker Desktop (macOS / Windows) or Docker Engine (Linux) | <https://docs.docker.com/get-docker/> |
| Docker Compose **v2.24 or newer** | Included with current Docker Desktop. Check with `docker compose version`. |
| Internet access | The tests run against the hosted site. |
| About 3 GB of free disk space | The Playwright base image is large. |

Open a terminal **in the project folder** (the one containing `compose.yaml`) for every command below.

---

## 2. One-time setup: environment files

Settings such as the site URL are read from an env file **when the tests run**.
They are never built into the image.

```bash
cp .env.qa.example .env.qa              # QA (default)
cp .env.staging.example .env.staging    # Staging (edit BASE_URL first)
```

Then edit the copies. They are ignored by both git and Docker, so they will not be committed or baked into the image.

| Variable | Used by | Purpose |
|---|---|---|
| `BASE_URL` | `playwright.config.ts` | Site under test. If unset, defaults to `https://eventhub.rahulshettyacademy.com`. |
| `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` | *(not yet)* | Placeholders. The current specs still hardcode their credentials; see "Known limitations". |

If no env file exists, the tests run against the default URL.

---

## 3. Build the image

```bash
docker compose build
```

This creates the image `cicd-playwright-tests:latest`. The first build downloads the
Playwright base image (~2 GB); later builds are fast.

---

## 4. Run the tests

| What | Command |
|---|---|
| All tests | `docker compose run --rm tests` |
| Smoke tests (`@p0`) | `docker compose run --rm smoke` |
| Regression (whole suite) | `docker compose run --rm regression` |
| One file | `docker compose run --rm tests tests/simple-scenarios.spec.ts` |
| One test by title | `docker compose run --rm tests -g "login page presents the sign-in form"` |
| Tests with a tag | `docker compose run --rm tests --grep @p1` |
| List tests without running them | `docker compose run --rm tests --list` |

**Passing Playwright options:** anything after the service name goes straight to
`npx playwright test`, for example:

```bash
docker compose run --rm tests --workers=1 --retries=0
docker compose run --rm smoke --reporter=list
docker compose run --rm tests tests/booking-flow.spec.js -g "J1"
```

**How smoke and regression are defined.** The suite has no `@smoke` or `@regression`
tags. Following `docs/test-strategy.md`:

- **smoke** runs tests tagged `@p0` (the PR-gate set).
- **regression** runs everything (the "Nightly" set).

To change this without editing any file:

```bash
SMOKE_GREP="@smoke" docker compose run --rm smoke
REGRESSION_GREP="@regression" docker compose run --rm regression
```

**Headless only.** Browsers run headless inside the container. Do not pass `--headed`
(there is no display in the container).

**Container defaults.** The image sets `CI=true`, so the config's CI settings apply:
2 retries, 2 workers and `test.only` is not allowed. To run like a local machine
instead: `docker compose run --rm -e CI= tests`.

---

## 5. Choose the environment (QA or Staging)

`TEST_ENV` picks which env file is loaded: `.env.qa` (default) or `.env.staging`.

```bash
docker compose run --rm smoke                       # QA (default)
TEST_ENV=staging docker compose run --rm smoke      # Staging
```

On Windows PowerShell:

```powershell
$env:TEST_ENV="staging"; docker compose run --rm smoke
```

You can also override a single value for one run:

```bash
docker compose run --rm -e BASE_URL=https://other.example.com tests
```

---

## 6. Reports, screenshots, videos and traces

The project folders are mounted into the container, so results appear on your machine
in the **same place as a local run**:

| Host folder | Contents |
|---|---|
| `playwright-report/` | HTML report (`index.html`) |
| `test-results/` | Screenshots, videos and traces of **failed** tests (per the config: `only-on-failure` / `retain-on-failure`) |

Both folders are cleared at the start of each run, just like a local run.

**Open the HTML report**

- Double-click `playwright-report/index.html`, or
- if Node.js is installed locally: `npx playwright show-report`, or
- with Docker only:

  ```bash
  docker run --rm -it -p 9323:9323 -v "$PWD/playwright-report:/app/playwright-report" \
    --entrypoint npx cicd-playwright-tests:latest \
    playwright show-report --host 0.0.0.0 playwright-report
  ```

  then open <http://localhost:9323>.

**Open a trace:** in the HTML report, open a failed test and click the trace. Or drag
`test-results/<test>/trace.zip` onto <https://trace.playwright.dev> (it runs in your
browser; the file is not uploaded).

**Linux hosts only:** files created by the container are owned by `root`. To take
ownership: `sudo chown -R "$USER" playwright-report test-results`.

---

## 7. Rebuild after framework changes

The tests are copied into the image when it is built, so rebuild after you change
tests, config, `package.json` or `package-lock.json`:

```bash
docker compose build
```

Dependencies are cached and reinstalled only when `package.json` or `package-lock.json`
changes. To force a completely clean build: `docker compose build --no-cache`.

**Upgrading Playwright:** after updating `@playwright/test`, set the same version in
the `PLAYWRIGHT_VERSION` line of the `Dockerfile`. The browsers in the image must match
the npm package. The build checks this and fails if they do not.

---

## 8. Share the image with GitHub Container Registry (GHCR)

Team members can download a ready-made image instead of building it.

### Publish (maintainer)

1. Create a GitHub personal access token (classic) with the `write:packages` scope.
2. Log in, tag and push. Replace `OWNER` with your GitHub user or org name, in lowercase:

   ```bash
   echo "$GHCR_TOKEN" | docker login ghcr.io -u OWNER --password-stdin

   docker compose build
   docker tag cicd-playwright-tests:latest ghcr.io/OWNER/cicd-playwright-tests:1.0.0
   docker tag cicd-playwright-tests:latest ghcr.io/OWNER/cicd-playwright-tests:latest
   docker push ghcr.io/OWNER/cicd-playwright-tests:1.0.0
   docker push ghcr.io/OWNER/cicd-playwright-tests:latest
   ```

3. Building on an Apple Silicon Mac? Publish for both Intel and ARM machines:

   ```bash
   docker buildx build --platform linux/amd64,linux/arm64 \
     -t ghcr.io/OWNER/cicd-playwright-tests:latest --push .
   ```

4. New packages are private. To let teammates pull, go to GitHub → your profile or org →
   **Packages** → `cicd-playwright-tests` → **Package settings**, then grant access
   (or change the visibility).

The image contains no secrets, but it does contain the test code. Keep the package
private unless the repository is public.

### Download and run (team member)

1. Get the project folder (for `compose.yaml` and the `.env.*.example` files), and
   create `.env.qa` as in section 2.
2. Log in with a token that has the `read:packages` scope:

   ```bash
   echo "$GHCR_TOKEN" | docker login ghcr.io -u YOUR_GITHUB_USER --password-stdin
   ```

3. Point Compose at the published image, pull it and run:

   ```bash
   export IMAGE_NAME=ghcr.io/OWNER/cicd-playwright-tests IMAGE_TAG=latest
   docker compose pull tests
   docker compose run --rm --no-build smoke
   ```

---

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| `env_file ... required` / unknown key `path` | Update Docker Compose to v2.24 or newer. |
| `Executable doesn't exist at /ms-playwright/...` | The Playwright version in `package-lock.json` and the `Dockerfile` do not match. Align them and rebuild. |
| Chromium crashes, `Target closed`, `out of memory` | Make sure `ipc: host` (or `shm_size: "2gb"`) is set in `compose.yaml`. |
| `No tests found` | Your `--grep`, file path or title does not match any test. Check with `docker compose run --rm tests --list`. |
| Run is stuck after finishing | Make sure `PLAYWRIGHT_HTML_OPEN` is not overridden to `always` / `on-failure`. |
| Tests changed but the old ones run | Rebuild: `docker compose build`. |

---

## 10. Known limitations

- **Hardcoded credentials in the specs.** `tests/simple-scenarios.spec.ts` and
  `tests/booking-flow.spec.js` set `USER_EMAIL` / `USER_PASSWORD` in code, so these
  credentials are inside the image and in git history. It is the public demo account
  documented for EventHub, but any real account must come from `process.env` instead.
  The Docker setup is ready for that (`TEST_USER_EMAIL` / `TEST_USER_PASSWORD`).
- **Only Chromium is enabled** in `playwright.config.ts`. Firefox and WebKit are
  installed in the image, but `--project=firefox` will fail until those projects are
  uncommented in the config.
- **QA and Staging both point at one site** until you set a real staging `BASE_URL`.
