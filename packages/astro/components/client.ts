// Visitor entry. Bundled by Astro into one small cached module; the editor is a separate lazy chunk.
import { startRuntime } from '@wf/runtime';

startRuntime({
  loadEditor: async (cfg) => {
    const [{ startEditor }, { loadBackend }] = await Promise.all([import('@wf/editor'), import('./backends.js')]);
    await startEditor(cfg, loadBackend);
  },
});
