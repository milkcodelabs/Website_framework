# D-004: Text edits go live via a live overlay; a rebuild bakes them into the HTML

- Status: Accepted
- Date: 2026-12-04
- Decided by: Michael (accepted Claude's recommendation)

## Context
R2 wants edits visible without redeploy; SEO and link previews need the text in the HTML.

## Decision
- The visitor runtime reads the page's text document (1 Firestore read) and swaps in overrides immediately.
- A build step fetches current texts and bakes them into the HTML. Each page carries the content `version` it
  was baked with, so the overlay knows when it has nothing to do.
- **Who triggers the rebuild is deferred.** For now it is run manually (`pnpm build && firebase deploy`) or by a
  scheduled CI job per site. Triggering it from the overview panel was explicitly postponed by Michael on 2026-12-04.

## Consequences
One read per pageview. Until a rebuild, search engines see the previously baked text.
