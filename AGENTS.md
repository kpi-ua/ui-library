# AGENTS.md

`@kpi-ua/ui` is a shared React component library for Igor Sikorsky Kyiv Polytechnic Institute apps: shadcn-style primitives, Tailwind v4 theme, Exo 2 font, SVG icons, hooks, and better-auth helpers. Published to GitHub Packages (ESM only).

## Stack

- pnpm, TypeScript 6 (do not upgrade to TS 7: breaks typescript-tooling), React 19, Tailwind v4
- Radix (`radix-ui`), `@base-ui/react`, `class-variance-authority`, `react-hook-form` + `zod`
- Build: `tsup` (JS) + `tsc -p tsconfig.build.json` (declarations) + `scripts/copy-css.mjs`
- Lint/format: `oxlint`, `oxfmt` (not ESLint/Prettier)
- Docs/dev: Storybook 10 (`.storybook/`); tests: Vitest
- Releases: Changesets, CI in `.github/workflows/`

## Commands

```sh
pnpm storybook        # dev workbench on :6006
pnpm typecheck        # tsc --noEmit
pnpm lint             # oxlint .   (lint:fix to autofix)
pnpm format           # oxfmt --write . (format:check to verify)
pnpm test             # vitest run
pnpm build            # generate icons + tsup + tsc declarations + copy css
pnpm check-exports    # publint + attw, run after build
pnpm changeset        # record a release note
```

Before finishing a change, run `pnpm lint`, `pnpm typecheck`, and `pnpm format:check`. CI also runs `pnpm test`, `pnpm build`, `pnpm check-exports`.

## Layout

```
src/
  ui/
    primitives/   shadcn-based building blocks (button, input, dialog, ...)
    composed/     components built from primitives (date-picker, upload, multi-select, ...)
    typography/   text components (headers, paragraph, lists, rich-text, ...)
    utility/      non-visual helpers (e.g. Show)
    index.ts      re-exports primitives, composed, typography, utility
  icons/          *.svg sources + generated index.ts
  hooks/          shared hooks
  lib/            cn() and helpers
  auth/server|next   better-auth helpers (optional peers: better-auth, next)
  fonts/next.ts   exo2Font, shipped as source
  styles/         theme.css, fonts.css, index.css
  stories/        non-component stories (icons, tokens, typography, intro)
scripts/          generate-icons.mjs, copy-css.mjs
```

Each component lives in `<name>.tsx` with a sibling `<name>.stories.tsx`.

## Conventions

- Import internal modules through the `@/` alias (e.g. `@/lib/utils`); never `import { cn } from 'cn'`.
- Style with Tailwind classes merged through `cn()`; variants via `cva`. Use theme tokens (`brand-600`, `neutral-*`, `status-*`), not raw colors.
- Components are function components taking `React.ComponentProps<'element'>`; export props interfaces (e.g. `ButtonProps`) and the `*Variants` where useful.
- Formatting (oxfmt): single quotes, semicolons, trailing commas, 2 spaces, 120 columns, sorted imports (external, `@/`, relative).
- Comments only for non-obvious intent; one short line.
- All public components must be exported from the matching `index.ts` (`src/ui/primitives/index.ts`, `composed/index.ts`, `typography/index.ts`, `utility/index.ts`).

## Adding a component

1. Create `src/ui/<group>/<name>.tsx` (for shadcn: `pnpm dlx shadcn@latest add <name>`, then fix the generated `cn` import to `@/lib/utils`; config in `components.json`).
2. Add `<name>.stories.tsx` with `title: 'Primitives/Name'` (or `Composed/`, `Typography/`), `satisfies Meta<typeof Component>`, and `argTypes` controls for variants/sizes.
3. Export it from the group's `index.ts`.
4. Add a changeset (`pnpm changeset`) for any user-visible change.

## Icons

- Drop the `.svg` into `src/icons/`, then run `pnpm generate:icons` (also part of `pnpm build`).
- `src/icons/index.ts` is generated; never edit it by hand. Icon names equal the file name in PascalCase (`WarningCircle.svg` -> `WarningCircle`).
- In stories/components import via `@/icons/Name.svg` or `../../icons`.

## Build and packaging

- Entry points are defined in `tsup.config.ts` and mapped in `package.json` `exports`. A new subpath requires updating both, plus the `check-exports` entrypoints list.
- The UI bundle gets a `"use client"` banner. Do not enable tsup `treeshake` (strips the banner).
- Declarations come from `tsc`, not tsup `dts`. Avoid `.svg` module references in emitted types.
- `next` is external in the auth/fonts bundles; `better-auth` and `next` are optional peers, so do not import them from `ui/`, `hooks/`, or `lib/`.
- `dist/` and `storybook-static/` are build output; never edit or commit them.

## Releases

Versioning is handled by Changesets. Do not bump `package.json` version manually or edit `CHANGELOG.md`; the release workflow on `main` opens the version PR and publishes.
