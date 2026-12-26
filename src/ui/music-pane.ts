/**
 * The Paddock's Music tab: the songs of the two albums, and the one that is playing. The game plays them and says what there is
 * (`ctx.jukebox`, UISystem.setJukebox); this pane lists, asks and shows.
 */
import type { AlbumSong, InputFrame } from '../core/contracts';
import type { UiCtx } from './ctx';
import { clearEl, h } from './dom';
import { formatSongLength } from './format';
import { albumSide, songGroups } from './model';
import { FocusList, type FocusRow } from './nav';
import type { PaddockPane } from './paddock-pane';
import type { Prompt } from './widgets';

export class MusicPane implements PaddockPane {
  readonly el: HTMLElement;
  private readonly songsEl = h('div', 'song-list');
  private readonly now = h('div', 'song-now');
  private readonly list = new FocusList(false);
  /** The songs as last listed (their ids), and the row of each. */
  private listed = '';
  private readonly rows = new Map<string, HTMLElement>();

  constructor(private readonly ctx: UiCtx) {
    this.el = h('div', 'panel chamfer edge pd-music', this.songsEl, this.now);
    this.refresh();
  }

  /** Nothing can be listened to while the Race music slider is at 0. */
  private off(): boolean {
    return this.ctx.settings.audio.raceMusic <= 0;
  }

  prompts(): Prompt[] {
    return this.rows.size ? [{ action: 'navigate', label: 'Select' }, { action: 'confirm', label: 'Play' }] : [];
  }

  /** The tab opens at the song that is playing, if one is. */
  show(): void {
    this.refresh();
    const at = [...this.rows.keys()].indexOf(this.ctx.jukebox.playing ?? '');
    if (at >= 0) this.list.focus(at);
    this.focused()?.scrollIntoView({ block: at >= 0 ? 'center' : 'nearest', behavior: 'instant' });
  }

  refresh(): void {
    const { songs, playing } = this.ctx.jukebox;
    const ids = this.ctx.jukebox.state + songs.map((s) => s.id).join();
    if (ids !== this.listed) {
      this.listed = ids;
      this.build();
    }
    for (const [id, el] of this.rows) el.classList.toggle('playing', id === playing);
    this.renderNow(songs.find((s) => s.id === playing));
  }

  private build(): void {
    const { state, songs } = this.ctx.jukebox;
    clearEl(this.songsEl);
    this.rows.clear();
    const focus: FocusRow[] = [];
    if (state !== 'ready') this.songsEl.appendChild(h('div', 'song-wait', state === 'loading' ? 'Loading the albums' : 'The albums cannot play in this browser'));
    else {
      for (const g of songGroups(songs)) {
        this.songsEl.append(h('div', 'song-side', g.title), ...g.songs.map((s) => this.songRow(s, focus)));
      }
    }
    this.list.setRows(focus, 0);
  }

  private songRow(s: AlbumSong, focus: FocusRow[]): HTMLElement {
    const i = focus.length;
    const el = h('div', 'song focusable', h('span', 'song-no', String(s.track), h('i', 'eq', h('i'), h('i'), h('i'))), h('b', null, s.title), h('em', null, s.genre), h('span', 'song-len t-num', formatSongLength(s.seconds)));
    el.addEventListener('pointermove', (e) => {
      if ((e.movementX !== 0 || e.movementY !== 0) && this.list.focus(i)) this.ctx.sound('move');
    });
    el.addEventListener('click', () => {
      if (this.play(s.id)) this.ctx.sound('select');
    });
    this.rows.set(s.id, el);
    focus.push({ setFocused: (on) => el.classList.toggle('is-focus', on), activate: () => this.play(s.id) });
    return el;
  }

  private focused(): HTMLElement | undefined {
    return [...this.rows.values()][this.list.index];
  }

  private play(id: string): boolean {
    if (this.off()) {
      this.ctx.sound('error');
      return false;
    }
    this.ctx.emit({ type: 'jukebox', action: 'play', id });
    return true;
  }

  private renderNow(s: AlbumSong | undefined): void {
    const { state } = this.ctx.jukebox;
    const parts: [string, string][] = s
      ? [['now-k', 'Now playing'], ['now-title', s.title], ['now-genre', s.genre], ['now-side', albumSide(s)]]
      : [['now-k', 'The two albums'], ['now-title idle', 'Nothing playing']];
    if (state === 'unavailable') parts.push(['now-help', 'They need Web Workers and an AudioWorklet, and one of them did not start here.']);
    else if (this.off()) parts.push(['now-help', 'Race music is off: turn it up in Settings, Audio to listen here.']);
    else if (!s) parts.push(['now-help', 'Choose a song and the album goes on from there, across the menus, until you stop it or a session begins.']);
    this.now.replaceChildren(...parts.map(([cls, text]) => h('div', cls, text)));
  }

  nav(n: InputFrame['nav']): void {
    const r = this.list.handle(n);
    if (r === 'moved') {
      this.ctx.sound('move');
      this.focused()?.scrollIntoView({ block: 'nearest' });
    } else if (r === 'activated') this.ctx.sound('select');
  }
}
