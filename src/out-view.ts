import type { Life } from './life';
import { sound } from './sound';

const $ = (id: string) => document.getElementById(id)!;

/** The full-screen view for the player who is out. The caller owns the life, this only shows it. */
export class OutView {
  private shown = false;
  private second = 0;
  private backTimer = 0;

  /** Call this for every frame. `by` is whoever fired the last shot. */
  update(life: Life, now: number, by: { name: string; colour: string }) {
    const out = life.state(now) === 'out';
    if (out && !this.shown) this.open(by);
    if (!out && this.shown) this.close();
    if (!out) return;
    const left = life.secondsLeft(now);
    $('out-ring').style.setProperty('--p', String(life.waited(now) * 100));
    if (left === this.second) return;
    this.second = left;
    const number = $('out-seconds');
    number.textContent = String(left);
    number.classList.remove('beat');
    void number.offsetWidth; // restarts the animation
    number.classList.add('beat');
    sound.tick(left <= 3);
    if (left <= 3) navigator.vibrate?.(30);
  }

  private open(by: { name: string; colour: string }) {
    this.shown = true;
    this.second = 0;
    clearTimeout(this.backTimer);
    $('back').hidden = true;
    $('out-by').textContent = by.name;
    $('out-by').style.color = by.colour;
    $('out').hidden = false;
    $('game').classList.add('is-out');
    sound.died();
    navigator.vibrate?.([180, 80, 260]);
  }

  private close() {
    this.shown = false;
    $('out').hidden = true;
    $('game').classList.remove('is-out');
    $('back').hidden = false;
    this.backTimer = window.setTimeout(() => { $('back').hidden = true; }, 2000);
    sound.back();
    navigator.vibrate?.(60);
  }
}
