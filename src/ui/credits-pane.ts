/**
 * The Paddock's Credits tab: a roll that goes by on its own.
 */
import type { UiCtx } from './ctx';
import { h } from './dom';
import type { PaddockPane } from './paddock-pane';
import type { Prompt } from './widgets';

interface Block {
  head: string;
  lines: string[];
}

/** How fast the roll goes by, in stage pixels a second, and how far below the top of its window it starts. */
const ROLL_SPEED = 65;
const ROLL_LEAD = 420;

export class CreditsPane implements PaddockPane {
  readonly el: HTMLElement;
  private readonly roll = h('div', 'credits-roll');

  constructor(ctx: UiCtx) {
    // (the circuits and the cars are read from the game, so the roll names whatever it has)
    const blocks: Block[] = [
      {
        head: 'The game',
        lines: ['Xeno-Racer ' + ctx.deps.version, 'A driving simulation for the browser: real physics, on roads that start beside a lake in the hills and end a very long way from home.', 'Built by Claude and Gabriel Berzescu.'],
      },
      { head: 'The circuits', lines: ctx.deps.tracks.map((t) => `${t.name}  ·  ${t.location}`) },
      { head: 'The cars', lines: ctx.deps.cars.map((c) => c.name) },
      { head: 'The music', lines: ['Xeno-Racer Vol. 1 and Vol. 2', 'Two albums for the road, and a theme for the menus', 'Composed in code and synthesized note by note: no samples, no recordings'] },
      {
        head: 'Disciplines',
        lines: ['Vehicle dynamics and race logic', 'Circuits, scenery and skies', 'Rendering and atmosphere', 'Car models and liveries', 'Engine and tire audio', 'Music and its instruments', 'Controls, menus and HUD', 'Racing line and AI drivers'],
      },
      { head: 'Built on', lines: ['three.js', 'postprocessing', 'n8ao ambient occlusion', 'Vite and TypeScript'] },
      { head: 'Typefaces', lines: ['Barlow and Barlow Condensed (The Barlow Project Authors)', 'Oxanium (The Oxanium Project Authors)', 'SIL Open Font License 1.1'] },
      { head: 'Imagery', lines: ['Environment maps and textures from Poly Haven and ambientCG', 'Released under CC0'] },
      { head: 'Thank you for driving', lines: ['See you on the grid.'] },
    ];
    for (const b of blocks) {
      this.roll.appendChild(h('section', 'credits-block', h('h2', null, b.head), ...b.lines.map((l) => h('p', null, l))));
    }
    this.el = h('div', 'pd-credits', this.roll);
  }

  prompts(): Prompt[] {
    return [];
  }

  show(): void {
    // restart the roll animation
    this.roll.style.animation = 'none';
    void this.roll.offsetWidth;
    this.roll.style.animation = '';
    // the roll goes by at one speed however long it is (it starts ROLL_LEAD below the top of its window: see xr-roll)
    const height = this.roll.offsetHeight || this.roll.childElementCount * 420;
    this.roll.style.setProperty('--roll', Math.round((height + ROLL_LEAD) / ROLL_SPEED) + 's');
  }

  refresh(): void {}

  nav(): void {}
}
