# Website framework

Build fully custom websites (Astro) whose text clients can edit in place, with cookieless built-in statistics,
$0 hosting on the Firebase Spark plan, and a local overview panel for all sites.

- [Requirements and context](docs/context/requirements.md) · [Gotchas](docs/context/gotchas.md)
- [Architecture overview](docs/architecture/overview.md) · [Original proposal](docs/architecture/proposal.md)
- [Decision log](docs/decisions/README.md)
- **Try it locally: `pnpm install && pnpm build && pnpm demo`** · [step-by-step test guide](docs/guides/local-testing.md)
- Guides: [Create a new site](docs/guides/new-site.md) · [Overview panel on Windows](docs/guides/overview-panel.md)

## Develop

Requires Node ≥ 22.13, pnpm 10, and Java 21+ for the Firebase emulators.

```sh
pnpm install
pnpm build          # all packages and the panel
pnpm test           # unit tests
pnpm test:rules     # security rules + adapters on the Firestore emulator
pnpm test:e2e       # full browser flow on the emulators (needs Playwright's Chromium)
pnpm site:build     # build the starter site
pnpm demo           # emulators + demo site + editor logins + overview panel, all local
```
