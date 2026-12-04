# Overview panel (Windows)

Requires Node.js ≥ 22.13 (Node 24 LTS recommended) and pnpm.

```powershell
cd Website_framework
pnpm install
pnpm build
cd apps/overview-panel
copy sites.example.json sites.local.json   # then edit: one entry per site, path to its service-account key
node dist/cli.js collect                    # first run
node dist/cli.js install-task 09:00         # daily task; runs at next boot if the PC was off at 09:00
node dist/cli.js serve                      # http://localhost:4800
```

Other commands: `invite <site> <email> [--owner]`, `editors <site>`, `remove-editor <site> <email>`.
Data is stored in `apps/overview-panel/data/overview.sqlite`. Keys, config and data are git-ignored.

Warnings that trigger a Windows notification: site down, SSL expiring within 21 days, broken links,
404 visits, untranslated edited texts, estimated usage above 70 % of a Spark quota, Firebase read errors.
