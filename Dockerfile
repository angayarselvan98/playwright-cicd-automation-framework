# syntax=docker/dockerfile:1
#
# Playwright test runner image for this framework.
#
# The base image tag MUST match the @playwright/test version in package-lock.json
# (currently 1.65.1). It already contains:
#   - Node.js LTS + npm
#   - Chromium, Firefox and WebKit builds for Playwright 1.65.1 (in /ms-playwright)
#   - every OS library those browsers need
# so no `npx playwright install` step is required. When you upgrade
# @playwright/test, bump PLAYWRIGHT_VERSION to the same version.
ARG PLAYWRIGHT_VERSION=1.65.1
FROM mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble

WORKDIR /app

# 1. Dependencies first, so this layer is cached until package*.json changes.
#    All packages in package.json are devDependencies, so dev deps must NOT be omitted.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund \
 && npm cache clean --force

# 2. The framework itself (tests, config, tsconfig and any future fixtures/pages/utils).
#    .dockerignore keeps secrets, reports, node_modules, the app source, etc. out.
COPY . .

# 3. Runtime defaults. Each can be overridden with `-e NAME=value` or an env file.
#    CI=true             -> uses the config's CI branch: retries 2, workers 2, forbidOnly.
#    PLAYWRIGHT_HTML_OPEN=never -> the HTML reporter writes the report but never tries
#                           to start a report server inside the container (it would hang).
#    No secrets are set here: credentials and URLs come from the env file at runtime.
ENV CI=true \
    PLAYWRIGHT_HTML_OPEN=never

# Fail the build early if the installed Playwright does not match the bundled browsers.
RUN npx --no-install playwright --version \
 && npx --no-install playwright test --list > /dev/null

# Browsers run headless by default (the config does not set `headless: false`).
# Arguments given to `docker run <image> ...` are appended to `playwright test`.
ENTRYPOINT ["npx", "--no-install", "playwright", "test"]
CMD []
