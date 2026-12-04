# Architecture

Next.js App Router, TypeScript, SCSS modules, pnpm, Biome, Vitest. One placeholder route (`/`). `AGENTS.md` is written by `next dev`; it points to the installed version's docs in `node_modules/next/dist/docs/`.

```
src/
  app/
    layout.tsx          root layout: <html lang="en">, site metadata from constants.ts, globals.scss, Vercel <Analytics />
    page.tsx            placeholder home page: h1 SITE_NAME, p SITE_DESCRIPTION
    globals.scss        box-sizing reset, body margin 0
  posts/
    extensions.ts       postExtensions: the one Tiptap extension list used to parse, write and render posts (and by the editor)
    markdown.ts         parseMarkdown(md) → Tiptap JSON, serializeMarkdown(doc) → Markdown; one module-scope MarkdownManager with its own Marked instance
    render.ts           renderPostBody(doc) → React element, via @tiptap/static-renderer/pm/react
    markdown.test.ts    round trips for the standard blocks, no-DOM check, H1 and raw HTML pins, link HTML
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

## Posts

Posts are Markdown. `postExtensions` is StarterKit with `code`, `codeBlock`, `strike`, `underline` and `horizontalRule` off, headings limited to H2 and H3, and Link without `target`/`rel`. The Markdown side is `@tiptap/markdown` (on `marked` 17); rendering is `@tiptap/static-renderer`. Both run in Node with no DOM.

- All `@tiptap/*` packages are pinned to one exact version: their peer dependencies on `@tiptap/core`/`@tiptap/pm` are exact.
- `MarkdownManager` registers its tokenizers on the global `marked` singleton unless it is given `marked: new Marked()`. Any other Markdown manager or editor `Markdown` extension needs its own instance too.
- `# H1` and `####`+ headings parse as paragraphs. Raw HTML parses as literal text on the server (the browser editor would parse it), so posts contain no raw HTML.
- Parsed JSON omits default attrs. A hard break is written as two trailing spaces. `serializeMarkdown` output is the canonical form; Markdown → Markdown is identical only from canonical input.

Tests: `pnpm test` (Vitest, Node environment, `src/**/*.test.ts`; pure logic only, no DOM). Lint: `pnpm lint` (`biome check`: lint, format, import order; includes the `next` and `react` rule domains). Biome does not type-check; `pnpm exec tsc --noEmit` does.
