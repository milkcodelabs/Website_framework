// Default (fallback) texts per locale. Editors override them live; these are used until they do.
export const defaults = {
  el: {
    nav: { home: 'Αρχική', about: 'Σχετικά', lang: 'English' },
    footer: { note: '© 2026 Starter. Με επιφύλαξη παντός δικαιώματος.' },
    home: {
      title: 'Καλώς ήρθατε',
      intro: 'Αυτό είναι ένα παράδειγμα ιστότοπου. Όλα τα κείμενα μπορούν να αλλάξουν <b>απευθείας στη σελίδα</b>.',
      cta: 'Μάθετε περισσότερα',
    },
    about: { title: 'Σχετικά με εμάς', body: 'Γράψτε εδώ την ιστορία σας.' },
    notFound: { title: 'Η σελίδα δεν βρέθηκε', back: 'Επιστροφή στην αρχική' },
  },
  en: {
    nav: { home: 'Home', about: 'About', lang: 'Ελληνικά' },
    footer: { note: '© 2026 Starter. All rights reserved.' },
    home: {
      title: 'Welcome',
      intro: 'This is an example site. All text can be changed <b>directly on the page</b>.',
      cta: 'Learn more',
    },
    about: { title: 'About us', body: 'Tell your story here.' },
    notFound: { title: 'Page not found', back: 'Back to home' },
  },
} as const;

export type Locale = keyof typeof defaults;
export const t = (locale: string | undefined) => defaults[(locale as Locale) in defaults ? (locale as Locale) : 'el'];
export const href = (locale: string | undefined, path: string) => (locale && locale !== 'el' ? `/${locale}${path}` : path);
