/* Shaping Education Forum — site script (no dependencies). Bundled by Astro from src/layouts/Base.astro. */

/* ==== SETTINGS: edit these in one place ==== */
const SITE = {
  // Paste the registration form URL here (e.g. a Google Form). While empty,
  // every "Δήλωσε συμμετοχή" button goes to the registration section instead.
  registrationFormUrl: "https://docs.google.com/forms/d/e/1FAIpQLSdXlnoHtwfPyutEaLYE5hHTUBLTO7R3ZJs1sJqz-Jm1Cn0r8Q/viewform",
};
/* =========================================== */

document.documentElement.classList.add("js");

// Registration buttons
document.querySelectorAll("[data-register]").forEach((a) => {
  if (SITE.registrationFormUrl) {
    a.href = SITE.registrationFormUrl;
    a.target = "_blank";
    a.rel = "noopener";
  }
});

// Links inside editable text lose data-register / target="_blank" (the text sanitiser keeps only href, D-008),
// so handle them on click: links to the register section open the form, external links open in a new tab.
// Skipped while the text is being edited (contenteditable).
document.addEventListener("click", (e) => {
  const a = e.target instanceof Element ? e.target.closest("[data-edit] a[href]") : null;
  if (!a || a.closest("[contenteditable='true']") || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
  const href = a.getAttribute("href");
  const url = href.endsWith("#register") && SITE.registrationFormUrl ? SITE.registrationFormUrl : /^https?:/i.test(href) ? href : null;
  if (!url) return;
  e.preventDefault();
  window.open(url, "_blank", "noopener");
});

// Sticky header shadow
const header = document.querySelector(".site-header");
const onScroll = () => header && header.classList.toggle("is-scrolled", window.scrollY > 8);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

// Mobile navigation
const toggle = document.querySelector(".nav-toggle");
if (toggle) {
  const setOpen = (open) => {
    document.body.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Κλείσιμο μενού" : "Άνοιγμα μενού");
  };
  toggle.addEventListener("click", () => setOpen(!document.body.classList.contains("nav-open")));
  document.querySelectorAll(".nav a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (e) => e.key === "Escape" && setOpen(false));
  window.matchMedia("(min-width: 1181px)").addEventListener("change", (e) => e.matches && setOpen(false));
}

// In-page sub navigation: highlight the section in view
const subLinks = [...document.querySelectorAll(".subnav a[href^='#']")];
if (subLinks.length && "IntersectionObserver" in window) {
  const map = new Map(subLinks.map((a) => [a.getAttribute("href").slice(1), a]));
  const so = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (en.isIntersecting) {
        subLinks.forEach((l) => l.classList.remove("is-active"));
        const link = map.get(en.target.id);
        if (link) {
          link.classList.add("is-active");
          // Keep the active pill visible in the (horizontally scrollable) bar.
          // Only scroll the bar itself: scrollIntoView() would also scroll the
          // page and cancel an in-progress smooth scroll (the "jump" bug).
          const bar = link.closest("ul");
          const l = link.offsetLeft, r = l + link.offsetWidth;
          if (l < bar.scrollLeft || r > bar.scrollLeft + bar.clientWidth) {
            bar.scrollTo({ left: l - 16, behavior: "smooth" });
          }
        }
      }
    }),
    { rootMargin: "-40% 0px -55% 0px" }
  );
  map.forEach((_, id) => { const s = document.getElementById(id); if (s) so.observe(s); });
}

// Anchor offset: land sections below the sticky header (+ section bar, if any)
const setScrollOffset = () => {
  const h = (header ? header.offsetHeight : 0) + (document.querySelector(".subnav")?.offsetHeight || 0);
  document.documentElement.style.scrollPaddingTop = h + 16 + "px";
};
setScrollOffset();
window.addEventListener("resize", setScrollOffset);

// Footer year
document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
