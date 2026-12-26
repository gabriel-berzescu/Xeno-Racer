import type { InputFrame } from '../core/contracts';
import type { Prompt } from './widgets';

/** A tab of the Paddock: the screen owns the tabs, the prompt bar and the way back, the pane everything under them. */
export interface PaddockPane {
  readonly el: HTMLElement;
  /** What its buttons do right now (the screen adds the tabs and the way back). */
  prompts(): Prompt[];
  /** The tab opens. */
  show(): void;
  /** The best laps, the songs or what is playing changed. */
  refresh(): void;
  nav(n: InputFrame['nav']): void;
}
