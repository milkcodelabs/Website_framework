import { defineSite } from '@wf/core';

// Paraskevi Apostolou, notary in Thessaloniki. Migrated from the standalone Astro site (2026-12-04).
// Firebase web config values are public identifiers, not secrets. Firestore must be in the EU (D-010).
const useEmulator = process.env.WF_EMULATOR === '1';

export default defineSite({
  id: 'notary',
  name: 'Παρασκευή Αποστόλου - Συμβολαιογράφος',
  url: 'https://paraskeviapostolou.gr',
  locales: ['el', 'en', 'bg', 'sq', 'fr', 'de', 'he'],
  defaultLocale: 'el',
  adminLocale: 'el',
  backend: {
    kind: 'firebase',
    apiKey: useEmulator ? 'demo-key' : 'AIzaSyCYmME6mKJx3ujTWQFe7PnvULNjNrEAyRQ',
    projectId: useEmulator ? 'demo-notary' : 'notary-deb74',
    ...(useEmulator ? {} : { appId: '1:408113148228:web:64511f20962426dcd2a711', authDomain: 'notary-deb74.firebaseapp.com' }),
    ...(useEmulator ? { emulator: { host: '127.0.0.1', firestorePort: 8080, authPort: 9099 } } : {}),
  },
  analytics: { enabled: true, webVitals: false, outbound: true },
});
