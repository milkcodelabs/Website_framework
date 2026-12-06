/**
 * Whitelist sanitiser for editable text (D-008).
 * Allowed: <b> <strong> <i> <em> <br> and <a href> with http(s), mailto, tel or relative URLs.
 * Everything else is dropped (tags) or escaped (text). Works without a DOM, so it runs in the
 * browser, at build time and in Node. Used on save AND on render.
 */

const SKIPPED_A = 'a:skipped';
const INLINE = new Set(['b', 'strong', 'i', 'em', 'a']);
const VOID = new Set(['br']);

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1]?.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export function isSafeHref(raw: string): boolean {
  // Remove whitespace and control characters browsers ignore inside schemes.
  // eslint-disable-next-line no-control-regex
  const href = decodeEntities(raw).replace(/[\u0000- \u007f]+/g, '');
  if (!href) return false;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(href);
  if (!scheme) return !href.startsWith('//'); // relative path, query or fragment; not protocol-relative
  return ['http', 'https', 'mailto', 'tel'].includes(scheme[1]!.toLowerCase());
}

function readHref(attrs: string): string | null {
  const m = /(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(attrs);
  if (!m) return null;
  return m[1] ?? m[2] ?? m[3] ?? null;
}

const TAG_RE = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>|<!--[\s\S]*?-->|<[!?][^>]*>/g;
/** Elements whose content is removed entirely, not just the tags. */
const DROP_CONTENT = /<(script|style|template|iframe|object|noscript|textarea|title|svg|math)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

export interface SanitizeOptions {
  /** Plain-text-only field: all markup becomes text, line breaks are kept as <br>. */
  plain?: boolean;
  /** Maximum input length in characters. Default 20 000. */
  maxLength?: number;
}

export function sanitizeRichText(input: string, opts: SanitizeOptions = {}): string {
  const max = opts.maxLength ?? 20_000;
  // Length limit applies to the input so the output always stays well-formed.
  let src = String(input ?? '').replace(/\r\n?/g, '\n').slice(0, max);
  if (opts.plain) {
    const text = decodeEntities(src.replace(DROP_CONTENT, '').replace(/<br\s*\/?>/gi, '\n').replace(TAG_RE, ''));
    return escapeHtml(text.trim()).replace(/\n/g, '<br>');
  }
  src = src.replace(DROP_CONTENT, '');
  // Browsers' contenteditable wraps lines in <div>/<p>; turn block boundaries into <br>.
  src = src.replace(/<\/(div|p)\s*>\s*<(div|p)\b[^>]*>/gi, '<br>').replace(/<\/?(div|p)\b[^>]*>/gi, '');

  let out = '';
  const open: string[] = [];
  let last = 0;
  TAG_RE.lastIndex = 0;
  for (let m: RegExpExecArray | null; (m = TAG_RE.exec(src)); ) {
    out += escapeHtml(decodeEntities(src.slice(last, m.index)));
    last = TAG_RE.lastIndex;
    const name = m[1]?.toLowerCase();
    if (!name) continue; // comment, doctype, processing instruction
    const closing = m[0][1] === '/';
    if (VOID.has(name)) {
      if (!closing) out += '<br>';
      continue;
    }
    if (!INLINE.has(name)) continue;
    if (closing) {
      const idx = Math.max(open.lastIndexOf(name), name === 'a' ? open.lastIndexOf(SKIPPED_A) : -1);
      if (idx < 0) continue;
      while (open.length > idx) {
        const t = open.pop()!;
        if (t !== SKIPPED_A) out += `</${t}>`;
      }
      continue;
    }
    if (name === 'a') {
      const href = readHref(m[2] ?? '');
      if (!href || !isSafeHref(href)) {
        open.push(SKIPPED_A); // track it so its </a> is swallowed
        continue;
      }
      const decoded = decodeEntities(href);
      const external = /^https?:/i.test(decoded);
      out += `<a href="${escapeHtml(decoded)}"${external ? ' rel="noopener noreferrer"' : ''}>`;
      open.push('a');
      continue;
    }
    if (open.length >= 16) continue; // nesting limit
    out += `<${name}>`;
    open.push(name);
  }
  out += escapeHtml(decodeEntities(src.slice(last)));
  while (open.length) {
    const t = open.pop()!;
    if (t !== SKIPPED_A) out += `</${t}>`;
  }
  return out.replace(/(<br>\s*){3,}/g, '<br><br>').trim();
}

/** Plain text version of sanitized HTML (for previews, the overview panel and diffs). */
export function toPlainText(html: string): string {
  return decodeEntities(html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ''));
}
