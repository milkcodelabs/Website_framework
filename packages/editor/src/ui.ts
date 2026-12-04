/** Small shared UI pieces (login form, shadow-root panel) used by the editor and dashboard. */
import type { AuthProvider, EditorUser } from '@wf/core';
import type { Strings } from './i18n.js';

export const BASE_CSS = `
:host{all:initial}
*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.panel{background:#fff;color:#191919;border:1px solid #ddd;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.15);padding:12px;font-size:14px;line-height:1.4}
button{font:inherit;border:1px solid #ccc;background:#f6f6f6;color:#191919;border-radius:6px;padding:6px 10px;cursor:pointer}
button.primary{background:#257de0;border-color:#257de0;color:#fff}
button:disabled{opacity:.5;cursor:default}
input{font:inherit;border:1px solid #ccc;border-radius:6px;padding:7px 9px;width:100%}
label{display:block;margin:6px 0 2px;color:#555;font-size:13px}
.row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.muted{color:#666;font-size:12px}
.err{color:#b3261e;font-size:13px}
.mt{margin-top:10px}
a{color:#257de0}
@media (prefers-color-scheme: dark){
 .panel{background:#222;color:#efefef;border-color:#444}
 button{background:#333;color:#efefef;border-color:#555}
 input{background:#191919;color:#efefef;border-color:#555}
 label,.muted{color:#aaa}
}`;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {},
  ...children: (Node | string | null | false)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  const { class: cls, ...rest } = props;
  if (cls) el.className = cls;
  Object.assign(el, rest);
  for (const c of children) if (c) el.append(c);
  return el;
}

export function createShadowHost(id: string, css: string): { host: HTMLElement; root: ShadowRoot } {
  document.getElementById(id)?.remove();
  const host = h('div', { id });
  host.setAttribute('data-wf-ui', '');
  document.body.append(host);
  const root = host.attachShadow({ mode: 'open' });
  root.append(h('style', { textContent: BASE_CSS + css }));
  return { host, root };
}

/** Renders a sign-in form; resolves with the signed-in user (with an allowed role). */
export function loginForm(auth: AuthProvider, t: Strings, onDone: (u: EditorUser) => void): HTMLElement {
  const email = h('input', { type: 'email', autocomplete: 'username', required: true });
  const password = h('input', { type: 'password', autocomplete: 'current-password', required: true });
  const msg = h('div', { class: 'err' });
  const submit = h('button', { class: 'primary', type: 'submit', textContent: t.signIn });
  const forgot = h('button', { type: 'button', textContent: t.forgot });
  const form = h(
    'form',
    {},
    h('label', { textContent: t.email }), email,
    h('label', { textContent: t.password }), password,
    h('div', { class: 'row mt' }, submit, forgot),
    msg,
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    submit.disabled = true;
    try {
      const u = await auth.signIn(email.value, password.value);
      if (!u.role) {
        msg.textContent = t.noAccess;
        await auth.signOut();
      } else onDone(u);
    } catch {
      msg.textContent = t.signInFailed;
    } finally {
      submit.disabled = false;
    }
  });
  forgot.addEventListener('click', async () => {
    if (!email.value) {
      email.focus();
      return;
    }
    try {
      await auth.sendPasswordReset(email.value);
    } catch {
      /* do not reveal whether the account exists */
    }
    msg.textContent = t.resetSent;
  });
  return form;
}

/** Resolves with the current allowed user, showing the login form in `container` if needed. */
export function requireUser(auth: AuthProvider, t: Strings, container: HTMLElement): Promise<EditorUser> {
  return new Promise((resolve) => {
    let shown = false;
    let done = false;
    let off = () => {};
    const finish = (u: EditorUser) => {
      if (done) return; // auth callbacks are async and may arrive after the form already resolved
      done = true;
      off();
      container.replaceChildren();
      resolve(u);
    };
    off = auth.onChange((u) => {
      if (done) return;
      if (u?.role) finish(u);
      else if (!shown) {
        shown = true;
        container.replaceChildren(loginForm(auth, t, finish));
      }
    });
  });
}
