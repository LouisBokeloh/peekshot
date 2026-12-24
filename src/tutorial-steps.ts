/** What the tutorial shows and when. Pure data and maths, the drawing is in tutorial.ts. */
export interface Shot { at: number; damage: number; head?: boolean }
export interface Step {
  id: 'idea' | 'scan' | 'shoot' | 'cover' | 'soon';
  title: string;
  text: string;
  /** Seconds until the scene starts over. */
  length: number;
  /** The moment shown when the player asked for reduced motion. */
  still: number;
  /** Shows the picture on the player's phone. */
  phone: boolean;
  shots: Shot[];
}

export const FULL_HP = 200;

export const STEPS: Step[] = [
  {
    id: 'idea', length: 8, still: 1, phone: true, shots: [],
    title: 'Dein Handy ist die Waffe',
    text: 'Ihr lauft durch die Wohnung und schaut durch die Handykamera. Wen du dort siehst, den kannst du treffen.',
  },
  {
    id: 'scan', length: 6.5, still: 3, phone: true, shots: [],
    title: 'Erst alle scannen',
    text: 'Ziel auf jeden Gegner, während er sich einmal dreht. Das Handy merkt sich die Kleidung. Bei nur einem Gegner geht es auch ohne.',
  },
  {
    id: 'shoot', length: 7.5, still: 2.5, phone: true,
    shots: [{ at: 1.8, damage: 34 }, { at: 2.4, damage: 34 }, { at: 3.6, damage: 90, head: true }, { at: 4.4, damage: 34 }, { at: 5, damage: 34 }],
    title: 'Zielen und schießen',
    text: 'Ist das Fadenkreuz rot, triffst du. Kopftreffer machen mehr Schaden. Bei 0 Leben ist man raus.',
  },
  {
    id: 'cover', length: 7, still: 1.6, phone: true,
    shots: [{ at: 1.4, damage: 0 }, { at: 3.9, damage: 34 }],
    title: 'Nutz die Deckung',
    text: 'Wer ganz hinter Sofa oder Tür verschwindet, ist nicht zu treffen. Bleib nie lange stehen.',
  },
  {
    id: 'soon', length: 12, still: 1, phone: false, shots: [],
    title: 'Bald: Runden und Waffenshop',
    text: 'Vor jeder Runde kaufst du dir neue Waffen. Alle sieben kannst du jetzt schon ausprobieren.',
  },
];

export function hpAt(step: Step, t: number): number {
  return Math.max(0, step.shots.reduce((hp, s) => (t >= s.at ? hp - s.damage : hp), FULL_HP));
}

/** The shot that was fired at most `within` seconds ago. */
export function lastShot(step: Step, t: number, within: number): Shot | undefined {
  return step.shots.filter((s) => t >= s.at && t - s.at < within).at(-1);
}

/** 0 before `from`, 1 after `to`, smooth in between. */
export function ease(t: number, from: number, to: number): number {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
}
