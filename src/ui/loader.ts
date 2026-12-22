import gsap from 'gsap';

const WORDS = ['WordPress', 'Elementor', 'WooCommerce', 'Gutenberg', 'Figma', 'Divi', 'Avada'];

/**
 * Fills the name while the hero photo and fonts load, then lifts away in columns.
 * Resolves as the curtain starts to open, so the hero can enter underneath it.
 */
export async function runLoader(): Promise<void> {
  const root = document.documentElement;
  if (!root.classList.contains('loading')) return;

  const loader = document.querySelector<HTMLElement>('.loader')!;
  const count = loader.querySelector('.loader__count')!;
  const word = loader.querySelector('.loader__word')!;
  const fill = loader.querySelector('.loader__fill');
  const state = { value: 0 };
  const draw = () => {
    const value = Math.round(state.value);
    count.textContent = String(value);
    word.textContent = WORDS[Math.min(WORDS.length - 1, Math.floor((value / 100) * WORDS.length))];
    gsap.set(fill, { clipPath: `inset(${100 - value}% -5% 0% -5%)` });
  };

  const portrait = document.querySelector<HTMLImageElement>('.hero__her img')!;
  const photo = loader.querySelector<HTMLImageElement>('.loader__her')!;
  const ready = Promise.race([
    Promise.all([portrait.decode().catch(() => undefined), document.fonts.ready]),
    new Promise((resolve) => setTimeout(resolve, 3500)),
  ]);

  // Give the preloader photo a moment to arrive, but never hold the page for it.
  await Promise.race([photo.decode().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, 1200))]);
  gsap.to(photo, { y: 0, opacity: 1, duration: 0.9, ease: 'expo.out' });

  await gsap.to(state, { value: 82, duration: 1.3, ease: 'power2.inOut', onUpdate: draw });
  await ready;
  await gsap.to(state, { value: 100, duration: 0.5, ease: 'power2.out', onUpdate: draw });

  scrollTo(0, location.hash ? scrollY : 0);
  gsap
    .timeline({
      onComplete: () => {
        root.classList.remove('loading');
        loader.remove();
      },
    })
    .to('.loader__name, .loader__word, .loader__count', { yPercent: -60, opacity: 0, duration: 0.45, ease: 'power3.in' })
    .to(photo, { yPercent: 104, duration: 0.6, ease: 'power3.in' }, 0)
    .to('.loader__cols i', { yPercent: -101, duration: 0.85, stagger: 0.07, ease: 'expo.inOut' }, 0.25);
  await new Promise((resolve) => setTimeout(resolve, 650));
}
