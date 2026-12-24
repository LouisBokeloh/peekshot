import { CUT, Film } from './intro-film';

const CROSSHAIR = '<svg class="o" viewBox="0 0 48 48"><circle cx="24" cy="24" r="14"/><path d="M24 3v13M24 32v13M3 24h13M32 24h13"/><circle class="dot" cx="24" cy="24" r="3.4"/></svg>';

const letters = (word: string) => [...word].map((c, i) => `<span class="l" style="--i:${i}">${c}</span>`).join('');

/** Only fixed markup goes in here, never anything a player typed. */
export function wordmark(): string {
  return `<span class="mark" aria-hidden="true"><span class="peek">${letters('Peek')}</span>`
    + `<span class="shot">${letters('sh')}<span class="l target" style="--i:2">${CROSSHAIR}</span><span class="l" style="--i:3">t</span></span></span>`;
}

/** How long the logo stays after the impact. */
const LOGO = 2.1;

/**
 * Plays the opening, a tap skips it. The first visit gets the whole film, later ones only the logo,
 * because nobody wants to wait for the same joke every time.
 */
export function playIntro(root: HTMLElement, whole: boolean): Promise<void> {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.hidden = true;
    return Promise.resolve();
  }
  const sparks = Array.from({ length: 18 }, (_, i) => `<i style="--a:${i * 20 + (i % 3) * 6}deg;--d:${90 + ((i * 37) % 90)}px"></i>`).join('');
  root.innerHTML = `<canvas></canvas><svg class="hunter" viewBox="0 0 48 48"><circle cx="24" cy="24" r="14"/><path d="M24 3v13M24 32v13M3 24h13M32 24h13"/></svg><div class="bars"></div><div class="blast"></div>${wordmark()}`;
  root.querySelector('.target')!.insertAdjacentHTML('beforeend', `<span class="burst"><b></b><em></em>${sparks}</span>`);
  root.hidden = false;

  let film: Film | undefined;
  try {
    film = new Film(root.querySelector('canvas')!);
  } catch (error) {
    console.warn('No 3D here, only the logo is shown', error);
  }

  return new Promise((resolve) => {
    let request = 0;
    let t = whole && film ? 0 : CUT.impact;
    let last: number | undefined;
    let ended = false;

    const done = () => {
      if (ended) return;
      ended = true;
      root.removeEventListener('pointerdown', done);
      root.classList.add('leave');
      // The next screen is already there below, so nothing has to wait for the fade.
      setTimeout(() => {
        cancelAnimationFrame(request);
        film?.dispose();
        root.hidden = true;
        root.replaceChildren();
      }, 320);
      resolve();
    };

    const frame = (now: number) => {
      request = requestAnimationFrame(frame);
      // A slow frame, such as the first one, must not swallow a part of the film.
      t += Math.min(0.05, last === undefined ? 0 : (now - last) / 1000);
      last = now;
      root.classList.toggle('hunt', t >= CUT.hunt && t < CUT.fire);
      root.classList.toggle('locked', t >= CUT.lock && t < CUT.fire);
      root.classList.toggle('logo', t >= CUT.impact);
      film?.draw(t);
      if (t >= CUT.impact + LOGO) done();
    };
    request = requestAnimationFrame(frame);
    root.addEventListener('pointerdown', done);
  });
}
