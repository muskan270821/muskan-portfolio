import '@fontsource-variable/archivo/standard.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '@fontsource/caveat/latin-600.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/loader.css';
import './styles/hero.css';
import './styles/sections.css';
import './styles/scenes.css';
import { startGaze } from './ui/gaze';
import { runLoader } from './ui/loader';
import { prepareHero, startMotion } from './ui/motion';
import { trackSections } from './ui/nav';
import { paintSilk } from './ui/silk';

trackSections();
startMotion();

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelectorAll<HTMLCanvasElement>('.silk').forEach((canvas) => paintSilk(canvas, still));

if (!still) void startGaze();

const enterHero = prepareHero();
void runLoader().then(enterHero);
