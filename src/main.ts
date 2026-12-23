import '@fontsource-variable/archivo/standard.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/loader.css';
import './styles/hero.css';
import './styles/sections.css';
import { startGaze } from './ui/gaze';
import { runLoader } from './ui/loader';
import { prepareHero, startMotion } from './ui/motion';
import { setUpMenu, trackSections } from './ui/nav';
import { paintSilk } from './ui/silk';

// With the preloader the page opens at the top, also after a reload further down.
if (document.documentElement.classList.contains('loading') && !location.hash) {
  history.scrollRestoration = 'manual';
  scrollTo(0, 0);
}

trackSections();
setUpMenu();
startMotion();

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelectorAll<HTMLCanvasElement>('.silk').forEach((canvas) => paintSilk(canvas, still));

const enterHero = prepareHero();
void runLoader().then(() => {
  enterHero();
  // Her head starts to follow the cursor once the entrance has played.
  if (!still) setTimeout(() => void startGaze(), 1500);
});
