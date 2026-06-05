# tostada-cli

Scaffold Phoenix + Vite projects with your choice of client framework. Published as [`tostada-cli`](https://www.npmjs.com/package/tostada-cli) on npm.

```bash
npx tostada-cli@latest create
```

## What it does

`tostada-cli create <name>` produces a full project under `<snake_name>/` containing:

- A headless Phoenix backend (from [`gamedev-company/tostada`](https://github.com/gamedev-company/tostada))
- One of four client variants under `client/`
- A shared `Makefile` that orchestrates both halves
- Optional addons (Docker, Threlte model pipeline) layered on top

Every variant ships the same JSON auth flow, the same WebSocket plumbing, and the same `/login` and `/register` SPA routes. You pick the client framework; the rest stays consistent.

## Variants

| Variant | Stack | Default? |
|---|---|---|
| `sveltekit-threlte` | SvelteKit 2 + Threlte 8 + Three.js | ✅ |
| `sveltekit` | Plain SvelteKit 2 (no 3D) | |
| `sveltekit-sv` | SvelteKit via `npx sv create` + Phoenix overlay | |
| `react-shadcn` | Vite + React 19 + Tailwind + shadcn/ui | |

See the [installer docs](https://gamedev-company.github.io/tostada-site/docs/installers) for what each variant includes.

## Usage

### Interactive

Run without arguments and pick from prompts:

```bash
npx tostada-cli@latest create
```

You'll be prompted for project name, deployment hostname, variant, and addons.

### Non-interactive

Pass the project name as a positional argument and any flags you need:

```bash
npx tostada-cli@latest create MyApp                                # default variant (sveltekit-threlte)
npx tostada-cli@latest create MyApp --variant react-shadcn
npx tostada-cli@latest create MyApp --variant sveltekit --addons docker
npx tostada-cli@latest create MyApp --host app.example.com
npx tostada-cli@latest create MyApp --no-install --no-verify       # scaffold only, skip mix/npm
```

### Flags

| Flag | Purpose |
|---|---|
| `--variant <id>` | Pick a client variant (one of the four above) |
| `--host <hostname>` | Set the deployment hostname codemodded throughout config |
| `--addons <modifiers>` | Comma-separated, prefix with `-` to disable or `+`/none to enable: e.g. `--addons -threlte,docker` |
| `--no-install` | Skip `mix deps.get` and `npm install` |
| `--no-verify` | Skip compilation verification |

Project names must be alphabetic CamelCase (`MyGame`, `SpaceInvaders`). The CLI derives:
- `app_snake` for the OTP app + DB name
- `AppModule` for Elixir module prefix
- `App Human` for display copy

## After scaffolding

```bash
cd <generated_snake_name>
make install   # mix deps.get + npm install (skip if --install ran)
make db.setup  # createdb + migrate + seed
make dev       # tmux: Phoenix on :4000 + Vite on :5173
```

Open `http://localhost:5173` and click the login icon to exercise the full auth round-trip.

## Repo layout (for contributors)

```
tostada-cli/
├── packages/tostada/
│   ├── bin.ts                 ← commander entry, npm bin
│   ├── lib/
│   │   ├── cli/create.ts      ← scaffold orchestrator
│   │   ├── core/
│   │   │   ├── template.ts    ← GitHub tarball fetch + client overlay
│   │   │   ├── codemod.ts     ← rename + replaceText
│   │   │   ├── exec.ts        ← stdio-inherit subprocess runner
│   │   │   └── names.ts       ← CamelCase → snake/module/human
│   │   ├── variants/          ← Variant registry + 4 variant defs
│   │   └── addons/            ← Addon registry (threlte, model_pipeline, docker)
│   ├── templates/
│   │   ├── clients/<variant>/ ← full client trees (or overlays for sveltekit-sv)
│   │   └── Makefile.models    ← Threlte-only Makefile snippet
│   └── tests/                 ← Vitest unit tests
├── scripts/
│   ├── validate-variant.sh    ← E2E test for one variant
│   └── validate-all-variants.sh ← runs all four
└── package.json
```

## Development

```bash
pnpm install                          # workspace deps
pnpm test                             # vitest unit suite
pnpm build                            # tsdown → dist/bin.js
pnpm validate:e2e                     # full E2E for react-shadcn (default)
pnpm validate:e2e:sveltekit
pnpm validate:e2e:sveltekit-threlte
pnpm validate:e2e:sveltekit-sv
pnpm validate:e2e:all                 # all four sequentially (~12 min)
```

The E2E harness scaffolds a fresh project, sets up Phoenix, builds the client, boots `mix phx.server`, and asserts the full auth flow (register → cookie → `/api/me` → `/api/socket-token` → logout → re-login + negative cases). Each variant validates 22 assertions.

The CLI sources from the local `tostada` repo when `TOSTADA_LOCAL_TEMPLATE` is set:

```bash
TOSTADA_LOCAL_TEMPLATE=/path/to/tostada \
  node packages/tostada/dist/bin.js create TestApp --variant react-shadcn
```

Without it, the CLI fetches the published `gamedev-company/tostada` tarball from GitHub.

## Releasing

1. Bump the version in `packages/tostada/package.json` and `packages/tostada/bin.ts`
2. `pnpm build`
3. `pnpm validate:e2e:all`
4. `cd packages/tostada && npm publish`

## License

MIT
