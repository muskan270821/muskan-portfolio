/** Marks the nav link for the section currently in view. */
export function trackSections(): void {
  const links = new Map<Element, HTMLAnchorElement>();
  document.querySelectorAll<HTMLAnchorElement>('.nav a').forEach((link) => {
    const section = document.querySelector(link.hash);
    if (section) links.set(section, link);
  });

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const link = links.get(target);
        if (isIntersecting) link?.setAttribute('aria-current', 'true');
        else link?.removeAttribute('aria-current');
      }
    },
    // A thin line 40% down the screen, so only one section matches at a time.
    { rootMargin: '-40% 0px -59.9% 0px' },
  );
  links.forEach((_, section) => observer.observe(section));
}
