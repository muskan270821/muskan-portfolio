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

/** On phones the links live in a panel that opens from the menu button. */
export function setUpMenu(): void {
  const header = document.querySelector<HTMLElement>('.header')!;
  const button = header.querySelector<HTMLButtonElement>('.menu')!;
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  const set = (open: boolean) => button.setAttribute('aria-expanded', String(open));
  header.classList.add('header--menu');
  button.addEventListener('click', () => set(!isOpen()));
  document.addEventListener('click', (event) => {
    const target = event.target as Element;
    if (!header.contains(target) || target.closest('.nav a')) set(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !isOpen()) return;
    set(false);
    button.focus();
  });
  header.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !header.contains(event.relatedTarget as Node)) set(false);
  });
}
