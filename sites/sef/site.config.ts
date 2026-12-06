import { defineSite } from '@wf/core';

// Shaping Education Forum. Greek only for now (D-009: add 'en' to locales to enable English).
// The Firebase web config values are public identifiers, not secrets.
// Firestore must be created in eur3 (D-010) before live editing works; until then builds use the texts in code.
const useEmulator = process.env.WF_EMULATOR === '1';

export default defineSite({
  id: 'sef',
  name: 'Shaping Education Forum',
  url: 'https://shaping-education-forum.web.app',
  locales: ['el'],
  defaultLocale: 'el',
  adminLocale: 'el',
  backend: {
    kind: 'firebase',
    apiKey: useEmulator ? 'demo-key' : 'REPLACE_WITH_FIREBASE_WEB_API_KEY',
    projectId: useEmulator ? 'demo-sef' : 'shaping-education-forum',
    ...(useEmulator ? { emulator: { host: '127.0.0.1', firestorePort: 8080, authPort: 9099 } } : {}),
  },
  analytics: { enabled: true, webVitals: false, outbound: true },
});
