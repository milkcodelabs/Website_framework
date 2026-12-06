# Creating a new site

1. **Repo**: create a new repo from `templates/starter-site` (D-005). Until packages are published, develop inside this monorepo.
2. **Firebase project** (one per site, D-006) at https://console.firebase.google.com:
   - Stay on the **Spark** plan (D-002).
   - Firestore: create the `(default)` database in **eur3** (EU), or a Greek region if Firestore offers one (D-010). The location cannot be changed later.
   - Authentication → Sign-in method → enable **Email/Password** (D-012).
   - Project settings → add a Web app → copy `apiKey`, `projectId`, `appId` into `site.config.ts` and `.firebaserc`.
   - Project settings → Service accounts → generate a key, save it as `apps/overview-panel/keys/<site>.json` (never commit it).
3. **Configure** `site.config.ts`: id, name, url, locales, defaultLocale, adminLocale.
4. **Build pages** with `<WfHead />` in the layout head and `<Editable k="…">default</Editable>` around every text.
   Use `global` for nav/footer texts and `plain` where formatting must not be allowed.
5. **Deploy**: `pnpm deploy` (builds, deploys Hosting and the Firestore rules from `@wf/firebase`).
6. **Add the client**: `wf-panel invite <site> client@email.gr` and send them the printed link. They edit at `https://site/#edit`
   and see statistics at `https://site/admin/`.
7. **Panel**: add the site to `apps/overview-panel/sites.local.json`.
8. **Privacy policy**: mention cookieless, anonymous statistics stored in the EU, and that editor sign-in uses Firebase Auth.

Local development without a Firebase project: from the repo root, `pnpm demo` runs the starter site on the emulators
with demo editor logins and the panel ([local-testing.md](local-testing.md)). For hot reload while building pages:
`pnpm emulators` in one terminal and `pnpm dev:emulator` in another (in the site folder), then add a user in the Auth
emulator UI (http://localhost:4000) plus an `editors/{uid}` doc with `role: "editor"`.
