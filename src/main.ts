import '@fontsource-variable/archivo/standard.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '@fontsource/caveat/latin-600.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/hero.css';
import './styles/sections.css';
import { startMotion } from './ui/motion';
import { trackSections } from './ui/nav';

trackSections();
startMotion();
