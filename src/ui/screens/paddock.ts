import type { InputFrame } from '../../core/contracts';
import { CreditsPane } from '../credits-pane';
import type { UiCtx } from '../ctx';
import { h } from '../dom';
import { MusicPane } from '../music-pane';
import type { PaddockPane } from '../paddock-pane';
import { RecordsPane } from '../records-pane';
import { TabBar } from '../widgets';
import { BaseScreen } from './base';

/** What there is to see between races: the best laps, the two albums, the credits. A tab each (a pane, src/ui/*-pane.ts). */
export class PaddockScreen extends BaseScreen {
  readonly id = 'paddock' as const;
  private readonly tabs: TabBar;
  private readonly panes: PaddockPane[];
  private readonly body = h('div', { cls: 'pd-body in', style: { '--d': '240', '--ty': '40px', '--tx': '0px' } });
  private tab = 0;

  constructor(ctx: UiCtx) {
    super(ctx, 'paddock');
    this.panes = [new RecordsPane(ctx), new MusicPane(ctx), new CreditsPane(ctx)];
    this.tabs = new TabBar(ctx, [{ id: 'records', label: 'Records' }, { id: 'music', label: 'Music' }, { id: 'credits', label: 'Credits' }], (i) => this.showTab(i));
    this.el.append(
      h('div', 'scrim scrim-flat'),
      h('div', 'scrim scrim-vignette'),
      h('header', 'topbar', h('div', { cls: 'in', style: { '--d': '60', '--tx': '-60px' } }, h('div', 'kicker', 'Xeno-Racer'), h('h1', 'h1', 'Paddock'))),
      h('div', { cls: 'set-tabs in', style: { '--d': '160', '--tx': '-40px' } }, this.tabs.el),
      this.body,
      this.prompts.el,
    );
    this.showTab(0);
  }

  private showTab(i: number): void {
    this.tab = i;
    this.body.replaceChildren(this.panes[i].el);
    this.panes[i].show();
    this.renderPrompts();
  }

  private renderPrompts(): void {
    // (a song goes on under the other tabs, and can be stopped from them)
    const stop = this.ctx.jukebox.playing !== null ? [{ action: 'camera' as const, label: 'Stop' }] : [];
    this.prompts.set([...this.panes[this.tab].prompts(), ...stop, { action: 'tabs', label: 'Tabs' }, { action: 'back', label: 'Back' }]);
  }

  enter(): void {
    // (the list of songs is asked for as the Paddock opens, so that it is there when the Music tab is)
    if (this.ctx.jukebox.state === 'loading') this.ctx.emit({ type: 'jukebox', action: 'open' });
    this.tabs.setIndex(0);
    this.showTab(0);
  }

  refresh(): void {
    this.panes[this.tab].refresh();
    this.renderPrompts();
  }

  nav(f: InputFrame): void {
    const n = f.nav;
    if (this.tabs.handle(n)) return;
    if (n.back) {
      this.ctx.sound('back');
      this.ctx.go('main');
      return;
    }
    if (f.cameraNext && this.ctx.jukebox.playing !== null) {
      this.ctx.sound('back');
      this.ctx.emit({ type: 'jukebox', action: 'stop' });
      return;
    }
    this.panes[this.tab].nav(n);
  }
}
