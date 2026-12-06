# Test everything locally (Windows 11)

Everything runs on your own laptop against the Firebase emulators: no Firebase project, no account, no cost.
One command starts the emulators, a demo site with demo editor logins, and the overview panel.
Last checked: 2026-12-06 (all steps below were run end to end).

## 1. Install the tools (once)

| Tool | Version | Get it |
|------|---------|--------|
| Git | any | https://git-scm.com/download/win |
| Node.js | 24 LTS (at least 22.13) | https://nodejs.org |
| pnpm | 10 | in PowerShell: `corepack enable` (or `npm install -g pnpm@10`) |
| Java | **21 or newer** (the Firestore emulator needs it) | https://adoptium.net (Temurin 21, tick "Set JAVA_HOME") |

Check in a new PowerShell window: `node -v`, `pnpm -v`, `java -version`.

## 2. Get the code and start the demo

```powershell
git clone https://github.com/milkcodelabs/Website_framework.git
cd Website_framework
pnpm install
pnpm build
pnpm demo
```

When it is ready it prints a box with these addresses (open them in your normal browser):

| What | Address | Login |
|------|---------|-------|
| Demo site (visitor view) | http://localhost:4321/ | none |
| Edit the text (as a client) | http://localhost:4321/#edit | `editor@demo.gr` / `demo-password` |
| Statistics dashboard | http://localhost:4321/admin/ | same, or `owner@demo.gr` / `demo-password` |
| Overview panel | http://localhost:4800/ | none |
| Emulator UI (raw data) | http://127.0.0.1:4000/ | none |

Stop with **Ctrl+C** and wait a few seconds: the emulators save edits and statistics to `.demo/`.
Running `pnpm demo` again rebuilds the site and keeps your data. Delete the `.demo` folder to start fresh.
If Windows Firewall asks about Java or Node, "Private networks" is enough (everything stays on your PC).

### Demo a real site instead of the starter

```powershell
pnpm demo notary     # sites/notary (7 languages, real photos)
pnpm demo sef        # sites/sef
```

Same addresses and logins as above. Each site keeps its own data in `.demo/<site>/` (delete that folder to start fresh).
Only one demo can run at a time (they share the ports). Checked end to end for `notary` on 2026-12-06.

## 3. What to try, mapped to your requirements

Tick each box as you go.

**R5 · No cookies, no storage for visitors**
- [ ] Open http://localhost:4321/ in a **private/InPrivate window**. Click around both pages and switch language.
- [ ] F12 → Application → Cookies, Local storage, Session storage, IndexedDB: all empty for `localhost:4321`.
  (Only do this check as a visitor. After you sign in as an editor, Firebase keeps the editor's login, which is fine.)

**R2 · Clients edit all text on the live site, no redeploy**
- [ ] Go to http://localhost:4321/#edit, sign in as `editor@demo.gr`. The editor bar is in Greek.
- [ ] Click the heading, change it, try **B**, *I* and the 🔗 link button on a paragraph, then **Save**.
- [ ] Edit a nav or footer text (shared by all pages) and check it changed on the other page too.
- [ ] Open the site in another (private) window: the new text shows at once, no rebuild.
- [ ] **History** lists your change with your email; **Undo** brings the old text back.
- [ ] Stop the demo and run `pnpm demo` again, then right-click → View page source: the edited text is now
  inside the HTML itself (the rebuild "bakes" it in, D-004).

**Security · Only invited editors can change anything**
- [ ] Sign out, then try to sign in with a made-up email: refused.
- [ ] In the Emulator UI → Firestore, look at `editors/`: only the two demo users are there. Rules block everyone else
  (the automated rules tests check the same thing: `pnpm test:rules`).

**Multi-language per site (D-009)**
- [ ] Visit http://localhost:4321/en/ : English version. Edit the Greek heading but not the English one, then
  press **Collect now** in the panel: it warns "1 edited text(s) not translated yet".

**R4 · Statistics dashboard for signed-in users**
- [ ] Visit a few pages as a visitor (private window), also http://localhost:4321/does-not-exist/ (a 404).
- [ ] Open http://localhost:4321/admin/ and sign in: visitors, pageviews, time on page, bounce rate, top and entry pages,
  sources, devices, browsers, OS, countries, languages, outbound clicks and 404s. Today's numbers show straight away.
- [ ] Your own visits while signed in to the editor (`#edit`) are **not** counted.

**R7 · Local overview panel**
- [ ] Open http://localhost:4800/ and press **Collect now**: last text edit (who and which page), visitors today /
  7 days / 30 days, uptime, broken links, missing translations, Firebase usage estimate.
- [ ] Click the site name for the per-page view.
- In the demo the Windows notifications and the daily scheduled task are off. They need a real site:
  see [overview-panel.md](overview-panel.md) (`install-task 09:00`).

**R1 · Fully custom sites**
- [ ] Open `templates/starter-site/src/` : plain Astro pages and your own HTML/CSS. The framework only adds
  `<WfHead />` in the head and `<Editable k="…">text</Editable>` around texts. Change some CSS or add a page,
  stop and re-run `pnpm demo`.

**R3 · Near $0 cost** — not measurable locally. The panel shows an estimate of the Spark quota share; the numbers
behind it are in [requirements.md](../context/requirements.md). A real check needs one deployed site.

**R6 · Firebase now, other hosts later** — by design: all Firebase code lives in `packages/firebase`, the rest talks
to the interfaces in `packages/core`. Nothing to click.

## 4. Automated tests (optional)

```powershell
pnpm test          # 32 unit tests
pnpm test:rules    # security rules on the emulator
```

## Troubleshooting

- **"Port … is already in use"**: an earlier demo or emulator is still running. Close that window, or restart PowerShell.
- **Emulators stop at once**: Java is missing or older than 21 (`java -version`).
