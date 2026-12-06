/** UI strings for the editor and dashboard. Clients are mostly Greek-speaking (D-007). */
const en = {
  signIn: 'Sign in', signOut: 'Sign out', email: 'Email', password: 'Password', forgot: 'Forgot password?',
  resetSent: 'If this email has an account, a reset link has been sent.', signInFailed: 'Wrong email or password.',
  noAccess: 'This account has no edit access to this site.', edit: 'Edit text', save: 'Save', cancel: 'Cancel',
  saving: 'Saving…', saved: 'Saved', saveFailed: 'Could not save. Check your connection and try again.',
  unsaved: 'unsaved changes', history: 'History', undo: 'Undo', close: 'Close', stats: 'Statistics', bold: 'Bold',
  italic: 'Italic', link: 'Link', linkPrompt: 'Link address (https://…, /page, mailto:…)', noHistory: 'No changes yet.',
  leaveWarning: 'You have unsaved changes.', editing: 'Editing', language: 'Language', exit: 'Exit editing',
  loading: 'Loading…', range: 'Period', days: 'days', visitors: 'Visitors', pageviews: 'Pageviews',
  avgTime: 'Avg. time on page', bounce: 'Bounce rate', topPages: 'Top pages', entryPages: 'Entry pages',
  sources: 'Sources', campaigns: 'Campaigns', countries: 'Countries (approx.)', devices: 'Devices', browsers: 'Browsers',
  os: 'Operating systems', languages: 'Visitor languages', locales: 'Site language', notFound: 'Pages not found (404)',
  outbound: 'Outbound links', vitals: 'Speed (Core Web Vitals)', hours: 'Pageviews by hour (UTC)', noData: 'No data yet',
  privacyNote: 'Collected without cookies or personal data. Visitors are counted by referrer, so numbers are estimates.',
  editSite: 'Edit the site', daily: 'Daily traffic',
};
export type Strings = typeof en;
const el: Strings = {
  signIn: 'Σύνδεση', signOut: 'Αποσύνδεση', email: 'Email', password: 'Κωδικός', forgot: 'Ξεχάσατε τον κωδικό;',
  resetSent: 'Αν υπάρχει λογαριασμός με αυτό το email, στάλθηκε σύνδεσμος επαναφοράς.', signInFailed: 'Λάθος email ή κωδικός.',
  noAccess: 'Αυτός ο λογαριασμός δεν έχει δικαίωμα επεξεργασίας σε αυτόν τον ιστότοπο.', edit: 'Επεξεργασία κειμένων',
  save: 'Αποθήκευση', cancel: 'Ακύρωση', saving: 'Αποθήκευση…', saved: 'Αποθηκεύτηκε',
  saveFailed: 'Η αποθήκευση απέτυχε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.', unsaved: 'μη αποθηκευμένες αλλαγές',
  history: 'Ιστορικό', undo: 'Αναίρεση', close: 'Κλείσιμο', stats: 'Στατιστικά', bold: 'Έντονα', italic: 'Πλάγια',
  link: 'Σύνδεσμος', linkPrompt: 'Διεύθυνση συνδέσμου (https://…, /σελίδα, mailto:…)', noHistory: 'Καμία αλλαγή ακόμα.',
  leaveWarning: 'Έχετε μη αποθηκευμένες αλλαγές.', editing: 'Επεξεργασία', language: 'Γλώσσα', exit: 'Έξοδος από επεξεργασία',
  loading: 'Φόρτωση…', range: 'Περίοδος', days: 'ημέρες', visitors: 'Επισκέπτες', pageviews: 'Προβολές σελίδων',
  avgTime: 'Μέσος χρόνος σε σελίδα', bounce: 'Ποσοστό εγκατάλειψης', topPages: 'Δημοφιλείς σελίδες', entryPages: 'Σελίδες εισόδου',
  sources: 'Πηγές', campaigns: 'Καμπάνιες', countries: 'Χώρες (κατά προσέγγιση)', devices: 'Συσκευές', browsers: 'Φυλλομετρητές',
  os: 'Λειτουργικά συστήματα', languages: 'Γλώσσες επισκεπτών', locales: 'Γλώσσα ιστότοπου', notFound: 'Σελίδες που δεν βρέθηκαν (404)',
  outbound: 'Εξωτερικοί σύνδεσμοι', vitals: 'Ταχύτητα (Core Web Vitals)', hours: 'Προβολές ανά ώρα (UTC)', noData: 'Δεν υπάρχουν δεδομένα ακόμα',
  privacyNote: 'Συλλέγονται χωρίς cookies και χωρίς προσωπικά δεδομένα. Οι επισκέπτες μετρώνται με βάση την προέλευση, άρα οι αριθμοί είναι εκτιμήσεις.',
  editSite: 'Επεξεργασία ιστότοπου', daily: 'Ημερήσια κίνηση',
};
export function strings(locale: 'el' | 'en'): Strings {
  return locale === 'el' ? el : en;
}
