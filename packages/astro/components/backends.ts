/** Maps a backend kind to its lazily loaded adapter. Add new adapters here (R6). */
import type { EditorBackend, RuntimeConfig } from '@wf/core';

export async function loadBackend(cfg: RuntimeConfig): Promise<EditorBackend> {
  switch (cfg.backend.kind) {
    case 'firebase': {
      const { createFirebaseBackend } = await import('@wf/firebase/client');
      return createFirebaseBackend(cfg.backend);
    }
    default:
      throw new Error(`Unknown backend ${(cfg.backend as { kind: string }).kind}`);
  }
}
