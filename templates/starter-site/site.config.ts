import { defineSite } from '@wf/core';

// Per-site settings. The Firebase web config values are public identifiers, not secrets.
// Firestore location: create the database in the EU (eur3) - see docs/decisions/D-010.
const useEmulator = process.env.WF_EMULATOR === '1';

export default defineSite({
  id: 'starter',
  name: 'Starter site',
  url: 'https://starter.example.gr',
  locales: ['el', 'en'],
  defaultLocale: 'el',
  adminLocale: 'el',
  backend: {
    kind: 'firebase',
    apiKey: useEmulator ? 'demo-key' : 'REPLACE_WITH_FIREBASE_WEB_API_KEY',
    projectId: useEmulator ? 'demo-starter' : 'REPLACE_WITH_PROJECT_ID',
    ...(useEmulator ? { emulator: { host: '127.0.0.1', firestorePort: 8080, authPort: 9099 } } : {}),
  },
  analytics: { enabled: true, webVitals: false, outbound: true },
});
