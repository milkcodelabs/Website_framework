# A site in its own folder, and deploying it (D-020)

Checked 2026-12-06 with the notary site (`Projects\notary2`, Firebase project `notary-deb74`).

## Create the folder (PowerShell)

```powershell
mkdir C:\Users\micha\Desktop\Projects\notary2
cd C:\Users\micha\Desktop\Projects\notary2
git clone https://github.com/milkcodelabs/Website_framework.git framework
node framework/scripts/standalone.mjs notary
pnpm run setup          # installs and builds the framework packages
pnpm build              # builds the site into dist/
```

Later framework changes: `pnpm run framework:update`, then `pnpm build`.

## Firebase project, once per site (console.firebase.google.com)

1. **Firestore**: Build → Firestore Database → Create database → location **eur3 (Europe)**, production mode.
   The location can never change (D-010). The deploy puts the framework's security rules in place.
2. **Sign-in**: Build → Authentication → Sign-in method → **Email/Password** → enable (D-012).
3. **Web app key**: Project settings → General → Your apps. If there is no web app, add one. Copy `apiKey` (and `appId`)
   into `site.config.ts`. Or: `npx firebase apps:sdkconfig web --project <project>`. These values are public, not secrets.
4. Stay on the **Spark** plan (D-002).

## Deploy

```powershell
npx firebase login          # once per PC
pnpm deploy                 # astro build + firebase deploy --only hosting,firestore
```

This replaces whatever the project's Hosting served before. Firebase keeps earlier releases: Hosting → Release history → Rollback.

## Add the client's login (by hand in the console)

A login alone is not enough: the framework only lets in users that are listed in `editors`.

1. Authentication → Users → **Add user**: the client's email and a password. Copy the **User UID** shown in the list.
2. Firestore Database → Data → **Start collection** `editors` (or open it) → **Add document**:
   - Document ID: the **User UID** from step 1
   - Field `email` (string): the same email
   - Field `role` (string): `editor` (or `owner` for yourself)
3. The client signs in at `https://<site>/#edit` to edit text and at `https://<site>/admin/` for statistics.

(`wf-panel invite <site> <email>` does the same in one step once the overview panel has the project's service-account key.)
