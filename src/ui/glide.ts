import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

export const MOUSE = '(hover: hover) and (pointer: fine)';

/**
 * How far an animation may trail behind the scroll position, in seconds. With a mouse the scroll
 * itself glides, so animations stick to it; two delays on top of each other feel sluggish.
 */
export const follow = (seconds: number) => (matchMedia(MOUSE).matches ? true : seconds);

/** Turns the steps of a mouse wheel into one gliding movement. Touch screens keep their own scroll. */
export function glide(): () => void {
  const lenis = new Lenis({ lerp: 0.11, smoothWheel: true, syncTouch: false });
  lenis.on('scroll', ScrollTrigger.update);
  const tick = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  // Links, buttons and keys move the page themselves, so a glide still under way has to let go.
  const stop = new AbortController();
  const release = () => {
    lenis.stop();
    lenis.start();
  };
  for (const type of ['click', 'keydown']) addEventListener(type, release, { capture: true, signal: stop.signal });

  return () => {
    stop.abort();
    gsap.ticker.remove(tick);
    gsap.ticker.lagSmoothing(500, 33);
    lenis.destroy();
  };
}
