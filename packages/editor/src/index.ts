/**
 * In-place editor (R2, D-007, D-008). Started by the runtime only in edit mode (`#edit`).
 * Elements marked `data-edit="key"` become editable; `data-edit-page="_global"` marks shared texts;
 * `data-plain` limits an element to plain text.
 */
import type { EditorBackend, EditorUser, Revision, RuntimeConfig } from '@wf/core';
import { GLOBAL_PAGE, sanitizeRichText, toPlainText } from '@wf/core';
import { strings, type Strings } from './i18n.js';
import { createShadowHost, h, requireUser } from './ui.js';

export { strings, type Strings } from './i18n.js';

const CSS = `
.bar{position:fixed;z-index:2147483646;left:50%;bottom:16px;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;max-width:calc(100vw - 24px)}
.history{max-height:50vh;overflow:auto;width:min(520px,calc(100vw - 24px))}
.rev{border-top:1px solid #ddd;padding:8px 0}
.rev:first-child{border-top:0}
.change{margin:4px 0 0 0;font-size:13px}
.change s{color:#b3261e}
.status{min-width:90px}
.fmt button{min-width:34px;font-weight:600}
`;

const PAGE_CSS = `
[data-wf-editing]{outline:2px dashed rgba(37,125,224,.6);outline-offset:3px;border-radius:2px;cursor:text;min-height:1em}
[data-wf-editing]:focus{outline:2px solid #257de0;background:rgba(37,125,224,.06)}
[data-wf-editing][data-wf-dirty]{outline-color:#f2a600}
`;

type BackendLoader = (cfg: RuntimeConfig) => Promise<EditorBackend>;

interface Field {
  el: HTMLElement;
  key: string;
  pageId: string;
  plain: boolean;
  original: string;
}

export async function startEditor(cfg: RuntimeConfig, loadBackend: BackendLoader): Promise<void> {
  if (document.getElementById('wf-editor')) return;
  const t = strings(cfg.adminLocale);
  const { root } = createShadowHost('wf-editor', CSS);
  const bar = h('div', { class: 'bar' });
  const panel = h('div', { class: 'panel', textContent: t.loading });
  bar.append(panel);
  root.append(bar);

  const backend = await loadBackend(cfg);
  const user = await requireUser(backend.auth, t, panel);
  new EditSession(cfg, backend, user, t, panel, bar).start();
}

class EditSession {
  private fields: Field[] = [];
  private status = h('span', { class: 'status muted' });
  private saveBtn: HTMLButtonElement;
  private cancelBtn: HTMLButtonElement;
  private historyBox: HTMLElement | null = null;
  private pageStyle: HTMLStyleElement | null = null;

  constructor(
    private cfg: RuntimeConfig,
    private backend: EditorBackend,
    private user: EditorUser,
    private t: Strings,
    private panel: HTMLElement,
    private bar: HTMLElement,
  ) {
    this.saveBtn = h('button', { class: 'primary', textContent: t.save, disabled: true });
    this.cancelBtn = h('button', { textContent: t.cancel, disabled: true });
  }

  start() {
    const t = this.t;
    const fmt = h('span', { class: 'row fmt' },
      this.fmtButton('B', t.bold, () => document.execCommand('bold')),
      this.fmtButton('I', t.italic, () => document.execCommand('italic')),
      this.fmtButton('🔗', t.link, () => {
        const url = prompt(t.linkPrompt);
        if (url) document.execCommand('createLink', false, url);
      }),
    );
    const historyBtn = h('button', { textContent: t.history });
    historyBtn.addEventListener('click', () => this.toggleHistory());
    const statsLink = h('a', { href: '/admin/', textContent: t.stats });
    const exitBtn = h('button', { textContent: t.exit });
    exitBtn.addEventListener('click', () => this.exit());
    const signOut = h('button', { textContent: t.signOut });
    signOut.addEventListener('click', async () => {
      if (!this.confirmDiscard()) return;
      await this.backend.auth.signOut();
      this.exit();
    });
    this.saveBtn.addEventListener('click', () => this.save());
    this.cancelBtn.addEventListener('click', () => this.cancel());

    this.panel.replaceChildren(
      h('div', { class: 'row' },
        h('strong', { textContent: `${t.editing} · ${this.cfg.locale.toUpperCase()}` }),
        fmt, this.saveBtn, this.cancelBtn, this.status, historyBtn, statsLink, exitBtn, signOut),
      h('div', { class: 'muted', textContent: this.user.email ?? '' }),
    );

    this.pageStyle = h('style', { textContent: PAGE_CSS });
    document.head.append(this.pageStyle);
    this.enableFields();
    this.keepEditHashOnLinks();
    addEventListener('beforeunload', this.onUnload);
  }

  private fmtButton(label: string, title: string, run: () => void) {
    const b = h('button', { textContent: label, title, type: 'button' });
    b.addEventListener('mousedown', (e) => e.preventDefault()); // keep the text selection
    b.addEventListener('click', run);
    return b;
  }

  private enableFields() {
    document.querySelectorAll<HTMLElement>('[data-edit]').forEach((el) => {
      if (el.closest('[data-wf-ui]')) return;
      const plain = el.hasAttribute('data-plain');
      const field: Field = {
        el, plain,
        key: el.dataset.edit!,
        pageId: el.dataset.editPage === GLOBAL_PAGE ? GLOBAL_PAGE : this.cfg.pageId,
        original: sanitizeRichText(el.innerHTML, { plain }),
      };
      el.dataset.editLock = '1'; // stop the runtime overlay from overwriting edits in progress
      el.setAttribute('contenteditable', plain ? 'plaintext-only' : 'true');
      el.setAttribute('data-wf-editing', '');
      el.setAttribute('spellcheck', 'true');
      // Editable text inside links/buttons must not navigate while editing.
      el.addEventListener('click', this.stopNav, true);
      el.addEventListener('input', () => this.refreshDirty());
      el.addEventListener('paste', (e) => {
        e.preventDefault();
        const text = e.clipboardData?.getData('text/plain') ?? '';
        document.execCommand('insertText', false, text);
      });
      el.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          void this.save();
        }
        if (e.key === 'Escape') el.blur();
      });
      this.fields.push(field);
    });
  }

  private stopNav = (e: Event) => {
    if ((e.target as Element).closest('a,button')) e.preventDefault();
  };

  private current(f: Field) {
    return sanitizeRichText(f.el.innerHTML, { plain: f.plain });
  }

  private dirtyFields() {
    return this.fields.filter((f) => this.current(f) !== f.original);
  }

  private refreshDirty() {
    const dirty = new Set(this.dirtyFields());
    for (const f of this.fields) f.el.toggleAttribute('data-wf-dirty', dirty.has(f));
    this.saveBtn.disabled = this.cancelBtn.disabled = dirty.size === 0;
    this.status.textContent = dirty.size ? `${dirty.size} ${this.t.unsaved}` : '';
  }

  private async save() {
    const dirty = this.dirtyFields();
    if (!dirty.length) return;
    this.saveBtn.disabled = true;
    this.status.textContent = this.t.saving;
    const byPage = new Map<string, Record<string, string>>();
    for (const f of dirty) {
      const v = this.current(f);
      byPage.set(f.pageId, { ...(byPage.get(f.pageId) ?? {}), [f.key]: v });
    }
    try {
      for (const [pageId, changes] of byPage) {
        await this.backend.content.saveTexts(this.cfg.locale, pageId, changes, this.user);
      }
      for (const f of dirty) {
        f.original = this.current(f);
        f.el.innerHTML = f.original; // show exactly what was stored
      }
      // The same key may appear several times on a page (e.g. nav and footer): sync copies.
      this.syncDuplicates(dirty);
      this.refreshDirty();
      this.status.textContent = this.t.saved;
      if (this.historyBox) void this.renderHistory();
    } catch (e) {
      console.error('[wf] save failed', e);
      this.status.textContent = this.t.saveFailed;
      this.saveBtn.disabled = false;
    }
  }

  private syncDuplicates(changed: Field[]) {
    for (const c of changed) {
      for (const f of this.fields) {
        if (f !== c && f.key === c.key && f.pageId === c.pageId) {
          f.original = c.original;
          f.el.innerHTML = c.original;
        }
      }
    }
  }

  private cancel() {
    for (const f of this.dirtyFields()) f.el.innerHTML = f.original;
    this.refreshDirty();
  }

  private confirmDiscard() {
    return this.dirtyFields().length === 0 || confirm(this.t.leaveWarning);
  }

  private onUnload = (e: BeforeUnloadEvent) => {
    if (this.dirtyFields().length) {
      e.preventDefault();
      e.returnValue = '';
    }
  };

  /** Keeps edit mode while navigating the site, without storing anything in the browser. */
  private keepEditHashOnLinks() {
    document.addEventListener('click', this.onLinkClick, true);
  }

  private onLinkClick = (e: MouseEvent) => {
    const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || a.closest('[data-wf-editing]') || a.closest('[data-wf-ui]')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.hash) return;
    if (!this.confirmDiscard()) {
      e.preventDefault();
      return;
    }
    url.hash = 'edit';
    a.href = url.toString();
  };

  private async toggleHistory() {
    if (this.historyBox) {
      this.historyBox.remove();
      this.historyBox = null;
      return;
    }
    this.historyBox = h('div', { class: 'panel history', textContent: this.t.loading });
    this.bar.prepend(this.historyBox);
    await this.renderHistory();
  }

  private async renderHistory() {
    const box = this.historyBox!;
    const pages = [this.cfg.pageId];
    if (this.fields.some((f) => f.pageId === GLOBAL_PAGE)) pages.push(GLOBAL_PAGE);
    const revs = (await Promise.all(pages.map((p) => this.backend.content.listRevisions(this.cfg.locale, p, 30))))
      .flat()
      .sort((a, b) => b.at.localeCompare(a.at));
    const close = h('button', { textContent: this.t.close });
    close.addEventListener('click', () => this.toggleHistory());
    box.replaceChildren(
      h('div', { class: 'row' }, h('strong', { textContent: this.t.history }), close),
      ...(revs.length ? revs.map((r) => this.revisionRow(r)) : [h('div', { class: 'muted', textContent: this.t.noHistory })]),
    );
  }

  private revisionRow(r: Revision) {
    const undo = h('button', { textContent: this.t.undo });
    undo.addEventListener('click', async () => {
      undo.disabled = true;
      await this.backend.content.revertRevision(r, this.user);
      if (Object.values(r.changes).some((c) => c.from === null)) {
        // Back to the default text, which only the built page knows: reload, staying in edit mode.
        location.reload();
        return;
      }
      for (const [key, c] of Object.entries(r.changes)) {
        for (const f of this.fields) {
          if (f.key === key && f.pageId === r.pageId) {
            f.original = sanitizeRichText(c.from ?? '', { plain: f.plain });
            f.el.innerHTML = f.original;
          }
        }
      }
      this.refreshDirty();
      await this.renderHistory();
    });
    const when = r.at ? new Date(r.at).toLocaleString(this.cfg.adminLocale === 'el' ? 'el-GR' : 'en-GB') : '';
    return h('div', { class: 'rev' },
      h('div', { class: 'row' }, h('span', { class: 'muted', textContent: `${when} · ${r.by}` }), undo),
      ...Object.entries(r.changes).map(([k, c]) => {
        const line = h('div', { class: 'change' });
        line.append(h('code', { textContent: k + ': ' }), h('s', { textContent: toPlainText(c.from ?? '').slice(0, 80) }), ' → ', toPlainText(c.to).slice(0, 80));
        return line;
      }),
    );
  }

  private exit() {
    if (!this.confirmDiscard()) return;
    removeEventListener('beforeunload', this.onUnload);
    document.removeEventListener('click', this.onLinkClick, true);
    for (const f of this.fields) {
      f.el.removeAttribute('contenteditable');
      f.el.removeAttribute('data-wf-editing');
      f.el.removeAttribute('data-wf-dirty');
      f.el.removeEventListener('click', this.stopNav, true);
      delete f.el.dataset.editLock;
    }
    this.pageStyle?.remove();
    document.getElementById('wf-editor')?.remove();
    history.replaceState(null, '', location.pathname + location.search);
  }
}
