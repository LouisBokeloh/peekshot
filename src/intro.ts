/** The animated wordmark: "Peek" looks over an edge, a crosshair flies in, fires and becomes the "o" of "shot". */
const CROSSHAIR = '<svg class="o" viewBox="0 0 48 48"><circle cx="24" cy="24" r="14"/><path d="M24 3v13M24 32v13M3 24h13M32 24h13"/><circle class="dot" cx="24" cy="24" r="3.4"/></svg>';

const letters = (word: string, className: string) =>
  [...word].map((c, i) => `<span class="${className}" style="--i:${i}">${c}</span>`).join('');

/** Only fixed markup goes in here, never anything a player typed. */
export function wordmark(): string {
  return `<span class="mark" aria-hidden="true"><span class="peek">${letters('Peek', 'l')}</span>`
    + `<span class="shot">${letters('sh', 'l')}<span class="l target" style="--i:2">${CROSSHAIR}</span><span class="l" style="--i:3">t</span></span></span>`;
}

const LENGTH = 2900;

/** Plays once, a tap skips it. */
export function playIntro(root: HTMLElement): Promise<void> {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.hidden = true;
    return Promise.resolve();
  }
  const sparks = Array.from({ length: 14 }, (_, i) => `<i style="--a:${(i * 360) / 14 + (i % 3) * 8}deg;--d:${90 + ((i * 37) % 70)}px"></i>`).join('');
  root.innerHTML = wordmark();
  root.querySelector('.target')!.insertAdjacentHTML('beforeend', `<span class="burst"><b></b>${sparks}</span>`);
  root.hidden = false;
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      root.removeEventListener('pointerdown', done);
      root.classList.add('leave');
      // Below this the next screen is already there, so nothing has to wait for the fade.
      setTimeout(() => { root.hidden = true; root.replaceChildren(); }, 320);
      resolve();
    };
    const timer = window.setTimeout(done, LENGTH);
    root.addEventListener('pointerdown', done);
  });
}
