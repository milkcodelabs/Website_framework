// Page titles and descriptions (from the original tools/build.py). These stay in code: <title> and meta tags
// are not editable on the page.
export const NAV = [
  { href: '/', key: 'nav.home', label: 'Αρχική' },
  { href: '/about/', key: 'nav.about', label: 'Το Forum' },
  { href: '/committees/', key: 'nav.committees', label: 'Επιτροπές' },
  { href: '/participate/', key: 'nav.participate', label: 'Συμμετοχή' },
  { href: '/team/', key: 'nav.team', label: 'Ομάδα' },
  { href: '/faq/', key: 'nav.faq', label: 'Ερωτήσεις' },
  { href: '/contact/', key: 'nav.contact', label: 'Επικοινωνία' },
] as const;

export const PAGES = {
  home: ['Shaping Education Forum 2027 · Θεσσαλονίκη', 'Η εκπαίδευση που θέλουμε ξεκινά από εμάς. 06–07 Φεβρουαρίου 2027, Θεσσαλονίκη. Δωρεάν συμμετοχή.'],
  about: ['Το Forum · Shaping Education Forum', 'Τι είναι το Shaping Education Forum, η φιλοσοφία Speak. Listen. Shape. και το Shaping Education Charter.'],
  committees: ['Επιτροπές · Shaping Education Forum', 'Έξι θεματικές επιτροπές, μία από αυτές online, για το σχολείο του σήμερα και του αύριο.'],
  participate: ['Συμμετοχή · Shaping Education Forum', 'Γίνε μέρος του Shaping Education Forum. Η συμμετοχή είναι δωρεάν. Δε χρειάζεται να έχεις προηγούμενη εμπειρία.'],
  team: ['Ομάδα · Shaping Education Forum', 'Οι άνθρωποι και οι συνεργάτες πίσω από το Shaping Education Forum.'],
  faq: ['Συχνές ερωτήσεις · Shaping Education Forum', 'Απαντήσεις στις πιο συχνές ερωτήσεις για το Shaping Education Forum.'],
  contact: ['Επικοινωνία · Shaping Education Forum', 'Επικοινώνησε με την οργανωτική ομάδα του Shaping Education Forum.'],
  '404': ['Η σελίδα δεν βρέθηκε · Shaping Education Forum', 'Η σελίδα που ζητήσατε δεν βρέθηκε.'],
} as const;

export type PageId = keyof typeof PAGES;
