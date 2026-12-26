/**
 * The pictures of the circuits (public/assets/ui/tracks/<id>.jpg, 16:9): behind the map on the track step and behind the loading
 * screen. Each is loaded once and kept. A picture is an extra: a circuit whose file is missing is shown without one, as it was before.
 */
import { h } from './dom';

interface Entry {
  img: HTMLImageElement;
  /** null while it loads. */
  ok: boolean | null;
  done: Promise<boolean>;
}
const entries = new Map<string, Entry>();

export const trackPicUrl = (id: string): string => `${import.meta.env.BASE_URL}assets/ui/tracks/${id}.jpg`;

/** Loads and decodes a circuit's picture (once); resolves to false when there is none. */
export function loadTrackPic(id: string): Promise<boolean> {
  const known = entries.get(id);
  if (known) return known.done;
  const img = new Image();
  img.src = trackPicUrl(id);
  const e: Entry = { img, ok: null, done: Promise.resolve(false) };
  e.done = img.decode().then(
    () => (e.ok = true),
    () => (e.ok = false),
  );
  entries.set(id, e);
  return e.done;
}

/**
 * A box that shows one circuit's picture at a time and fades from one to the next. The picture on show stays until the next one is
 * ready; `onHas` says whether the circuit asked for has a picture at all (at once when that is known, else when its load has ended).
 */
export class TrackPic {
  readonly el = h('div', 'track-pic');
  private id: string | null = null;

  constructor(private readonly onHas: (has: boolean) => void) {}

  show(id: string | null): void {
    if (id === this.id) return;
    this.id = id;
    const known = id === null ? false : entries.get(id)?.ok;
    if (typeof known === 'boolean') this.put(id, known);
    else void loadTrackPic(id!).then((ok) => id === this.id && this.put(id, ok));
  }

  /** Nothing on show: the next picture does not fade in over the last one. */
  clear(): void {
    this.id = null;
    this.el.replaceChildren();
  }

  private put(id: string | null, ok: boolean): void {
    this.onHas(ok);
    if (!ok) {
      this.el.replaceChildren();
      return;
    }
    // a copy, so that going back to a circuit whose picture is still fading out does not pull it from under the one on top
    const img = entries.get(id!)!.img.cloneNode() as HTMLImageElement;
    img.decoding = 'sync';
    img.alt = '';
    img.addEventListener('animationend', () => {
      while (img.previousSibling) img.previousSibling.remove();
    });
    while (this.el.childElementCount > 2) this.el.firstChild!.remove();
    this.el.appendChild(img);
  }
}
