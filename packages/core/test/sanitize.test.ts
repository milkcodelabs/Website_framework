import { describe, expect, it } from 'vitest';
import { isSafeHref, sanitizeRichText, toPlainText } from '../src/sanitize.js';

describe('sanitizeRichText', () => {
  it('keeps allowed inline formatting', () => {
    expect(sanitizeRichText('Hello <b>bold</b> <em>it</em> <strong>s</strong> <i>i</i>')).toBe(
      'Hello <b>bold</b> <em>it</em> <strong>s</strong> <i>i</i>',
    );
  });
  it('keeps safe links and marks external ones', () => {
    expect(sanitizeRichText('<a href="https://x.gr/a?b=1&amp;c=2" onclick="x()">x</a>')).toBe(
      '<a href="https://x.gr/a?b=1&amp;c=2" rel="noopener noreferrer">x</a>',
    );
    expect(sanitizeRichText('<a href="/contact">c</a>')).toBe('<a href="/contact">c</a>');
    expect(sanitizeRichText("<a href='mailto:a@b.gr'>m</a>")).toBe('<a href="mailto:a@b.gr">m</a>');
  });
  it('drops dangerous links but keeps their text', () => {
    expect(sanitizeRichText('<a href="javascript:alert(1)">x</a> y')).toBe('x y');
    expect(sanitizeRichText('<a href="java&#x09;script:alert(1)">x</a>')).toBe('x');
    expect(sanitizeRichText('<a href="//evil.com">x</a>')).toBe('x');
    expect(sanitizeRichText('<a>x</a>')).toBe('x');
  });
  it('does not let a skipped </a> close an outer link', () => {
    expect(sanitizeRichText('<a href="/a">1 <a href="javascript:x">2</a> 3</a>')).toBe('<a href="/a">1 2 3</a>');
  });
  it('removes scripts, styles, event handlers and unknown tags', () => {
    expect(sanitizeRichText('<script>alert(1)</script>ok')).toBe('ok');
    expect(sanitizeRichText('<img src=x onerror=alert(1)>ok')).toBe('ok');
    expect(sanitizeRichText('<b onmouseover="x">b</b>')).toBe('<b>b</b>');
    expect(sanitizeRichText('<svg><script>x</script></svg>ok')).toBe('ok');
    expect(sanitizeRichText('<h1>T</h1><span style="x">s</span>')).toBe('Ts');
  });
  it('escapes text and stray angle brackets', () => {
    expect(sanitizeRichText('1 < 2 & 3 > 2')).toBe('1 &lt; 2 &amp; 3 &gt; 2');
    expect(sanitizeRichText('&lt;script&gt;')).toBe('&lt;script&gt;');
    expect(sanitizeRichText('"quotes"')).toBe('&quot;quotes&quot;');
  });
  it('closes unclosed tags and ignores stray closers', () => {
    expect(sanitizeRichText('<b>open')).toBe('<b>open</b>');
    expect(sanitizeRichText('x</b></em>')).toBe('x');
    expect(sanitizeRichText('<b><i>x</b>y</i>')).toBe('<b><i>x</i></b>y');
  });
  it('turns contenteditable blocks into line breaks', () => {
    expect(sanitizeRichText('a<div>b</div><div>c</div>')).toBe('ab<br>c');
    expect(sanitizeRichText('a<br/>b<br>c')).toBe('a<br>b<br>c');
  });
  it('keeps Greek text intact', () => {
    expect(sanitizeRichText('Καλώς ήρθατε <b>στην Αθήνα</b>')).toBe('Καλώς ήρθατε <b>στην Αθήνα</b>');
  });
  it('plain mode strips all markup', () => {
    expect(sanitizeRichText('<b>a</b><br>b <script>x</script>', { plain: true })).toBe('a<br>b');
  });
  it('is idempotent', () => {
    const inputs = ['<a href="https://a.gr">x & y</a>', '<b><i>x</b>', 'a<div>b</div>', '1 < 2'];
    for (const i of inputs) {
      const once = sanitizeRichText(i);
      expect(sanitizeRichText(once)).toBe(once);
    }
  });
  it('limits input length', () => {
    expect(sanitizeRichText('<b>' + 'x'.repeat(100), { maxLength: 10 })).toBe('<b>xxxxxxx</b>');
  });
  it('plain text conversion', () => {
    expect(toPlainText('a<br>b &amp; <b>c</b>')).toBe('a\nb & c');
  });
  it('href checks', () => {
    expect(isSafeHref('tel:+302101234567')).toBe(true);
    expect(isSafeHref('#top')).toBe(true);
    expect(isSafeHref('data:text/html,x')).toBe(false);
    expect(isSafeHref('vbscript:x')).toBe(false);
  });
});
