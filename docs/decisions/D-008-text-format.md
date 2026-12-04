# D-008: Editable text is plain text plus bold, italic and links

- Status: Accepted
- Date: 2026-12-04
- Decided by: Michael (accepted Claude's recommendation)

## Decision
Editors can use `<strong>`/`<b>`, `<em>`/`<i>`, `<a href>` (http, https, mailto, tel and relative links only) and `<br>`. Everything else is stripped
by a whitelist sanitiser on save **and** on render. An element can opt into plain-text-only with `plain`.

## Consequences
Clients cannot break the layout. Headings/lists/images stay in code. Images would need Storage (Blaze, see D-002).
