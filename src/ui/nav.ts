/** Marks the nav link for the section currently in view. */
export function trackSections(): void {
  const links = new Map<Element, HTMLAnchorElement>();
  document.querySelectorAll<HTMLAnchorElement>('.nav a').forEach((link) => {
    const section = document.querySelector(link.hash);
    if (section) links.set(section, link);
  });

  const last = Array.from(links.keys()).pop();
  let middle: Element | undefined;
  let atEnd = false;
  const mark = () => {
    const current = atEnd ? last : middle;
    links.forEach((link, section) => {
      if (section === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) middle = target;
        else if (middle === target) middle = undefined;
      }
      mark();
    },
    // A thin line 40% down the screen, so only one section matches at a time.
    { rootMargin: '-40% 0px -59.9% 0px' },
  );
  // The last section is too short to reach that line, so it counts once it is nearly all visible.
  if (last) {
    new IntersectionObserver(
      ([entry]) => {
        atEnd = entry.intersectionRatio > 0.85;
        mark();
      },
      { threshold: [0.85, 0.9] },
    ).observe(last);
  }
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
