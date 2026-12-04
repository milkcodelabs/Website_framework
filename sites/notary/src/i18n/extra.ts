// Texts that were hardcoded in the original site's components. They are editable now, so they need keys.
// Keys missing in a locale fall back to Greek, exactly like ui.ts.
const contactInfo = {
  'brand.name': 'Παρασκευή Αποστόλου',
  'info.phone': '+30 2310 272 121',
  'info.email': 'paraskeviapostolou@yahoo.gr',
  'footer.addr': 'Μητροπόλεως 20, Θεσσαλονίκη<br />Τ.Κ. 546 24, 6ος Όροφος',
  'footer.owner': 'Paraskevi Apostolou.',
  'footer.phoneLabel': 'Phone:',
  'footer.emailLabel': 'Email:',
  'nav.language': 'Language',
};

export const extra: Record<string, Record<string, string>> = {
  el: {
    ...contactInfo,
    'footer.nav': 'Πλοήγηση',
    'footer.loc': 'Στοιχεία Έδρας',
    'footer.rights': 'Με επιφύλαξη παντός δικαιώματος.',
    'contact.map.show': 'Εμφάνιση χάρτη',
    'contact.map.note': 'Ο χάρτης φορτώνεται από την Google μόνο αν τον ανοίξετε.',
    'contact.map.open': 'Άνοιγμα στους Χάρτες Google',
  },
  en: {
    'footer.nav': 'Navigation',
    'footer.loc': 'Location',
    'footer.rights': 'All rights reserved.',
    'contact.map.show': 'Show map',
    'contact.map.note': 'The map is loaded from Google only when you open it.',
    'contact.map.open': 'Open in Google Maps',
  },
  bg: { 'footer.nav': 'Навигация', 'footer.loc': 'Местоположение', 'footer.rights': 'Всички права запазени.',
    'contact.map.show': 'Покажи картата', 'contact.map.note': 'Картата се зарежда от Google само ако я отворите.', 'contact.map.open': 'Отвори в Google Maps' },
  sq: { 'footer.nav': 'Lundrimi', 'footer.loc': 'Vendndodhja', 'footer.rights': 'Të gjitha të drejtat e rezervuara.',
    'contact.map.show': 'Shfaq hartën', 'contact.map.note': 'Harta ngarkohet nga Google vetëm nëse e hapni.', 'contact.map.open': 'Hap në Google Maps' },
  fr: { 'footer.nav': 'Navigation', 'footer.loc': 'Emplacement', 'footer.rights': 'Tous droits réservés.',
    'contact.map.show': 'Afficher la carte', 'contact.map.note': 'La carte est chargée depuis Google uniquement si vous l’ouvrez.', 'contact.map.open': 'Ouvrir dans Google Maps' },
  de: { 'footer.nav': 'Navigation', 'footer.loc': 'Standort', 'footer.rights': 'Alle Rechte vorbehalten.',
    'contact.map.show': 'Karte anzeigen', 'contact.map.note': 'Die Karte wird erst beim Öffnen von Google geladen.', 'contact.map.open': 'In Google Maps öffnen' },
  he: {
    'contact.map.show': 'הצג מפה',
    'contact.map.note': 'המפה נטענת מ-Google רק אם תפתחו אותה.',
    'contact.map.open': 'פתח ב-Google Maps',
  },
};

// Not editable (used in attributes or alert boxes), only localised in code. Greek in the original for every language.
export const formMessages: Record<string, { sending: string; sent: string; failed: string }> = {
  el: {
    sending: 'Αποστολή...',
    sent: 'Το μήνυμά σας στάλθηκε με επιτυχία!',
    failed: 'Υπήρξε κάποιο σφάλμα. Παρακαλώ δοκιμάστε ξανά.',
  },
};
