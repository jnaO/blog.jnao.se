# Architecture

Next.js App Router, TypeScript, SCSS modules, pnpm, Biome, Vitest. One placeholder route (`/`). `AGENTS.md` is written by `next dev`; it points to the installed version's docs in `node_modules/next/dist/docs/`.

```
src/
  app/
    layout.tsx          root layout: <html lang="en">, site metadata from constants.ts, globals.scss, Vercel <Analytics />
    page.tsx            placeholder home page: h1 SITE_NAME, p SITE_DESCRIPTION
    globals.scss        box-sizing reset, body margin 0
  constants.ts          SITE_URL (https origin, no trailing slash), SITE_NAME, SITE_DESCRIPTION
  constants.test.ts     asserts SITE_URL is a bare https origin
next.config.ts          allowedDevOrigins for LAN dev access
pnpm-workspace.yaml     allowBuilds
.github/
  workflows/ci.yml     lint, test, tsc, build on pull requests and pushes to main
  workflows/deploy.yml production deploy on pushes to main, preview deploy on same-repo pull requests, via the Vercel CLI (vercel pull/build/deploy --prebuilt). The repo is SHA-256, which Vercel's Git integration cannot clone, so the Git integration is disconnected. Needs repo secrets VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID.
  dependabot.yml        weekly npm and GitHub Actions updates
```

pnpm blocks dependency build scripts unless listed in `allowBuilds` in `pnpm-workspace.yaml`. A new dependency with a build script needs an entry there (`true` to run it, `false` to skip it), or `pnpm install --frozen-lockfile` reports an ignored build script.

Tests: `pnpm test` (Vitest, Node environment, `src/**/*.test.ts`; pure logic only, no DOM). Lint: `pnpm lint` (`biome check`: lint, format, import order; includes the `next` and `react` rule domains). Biome does not type-check; `pnpm exec tsc --noEmit` does.
