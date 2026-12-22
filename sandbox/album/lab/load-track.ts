/**
 * Loads a track file at run time, for the lab scripts that take a track as an argument (`profile.ts`): a script run by `run.mjs` is
 * bundled before it runs, so it cannot import a TypeScript file whose path it only learns from the command line. This bundles that
 * file the same way (rolldown, into .cache/album-lab/) and imports it. The track gets its own copy of the engine, which does not
 * matter: a TrackDef builds a Song, and the Song renders itself.
 *
 *   const def = await loadTrack('sandbox/album/wip/my-track.ts');   // a path (relative to the working folder), or
 *   const def = await loadTrack('ghost-lap');                       // the id of a song in src/audio/album/tracks/
 */
import { existsSync, mkdirSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { TrackDef } from '../../../src/audio/album/song';

/** The file a track argument names: a path to a .ts file, or the id of an album song. */
export function trackPath(arg: string): string {
  if (arg.endsWith('.ts')) return resolve(process.cwd(), arg);
  return resolve(process.cwd(), `src/audio/album/tracks/${arg}.ts`);
}

export async function loadTrack(arg: string): Promise<TrackDef> {
  const file = trackPath(arg);
  if (!existsSync(file)) throw new Error(`no track file ${file} (give a path to a .ts file, or the id of a song in src/audio/album/tracks/)`);
  // rolldown is left out of the script's own bundle by run.mjs, so it is loaded from node_modules here
  const { rolldown } = await import('rolldown');
  const outDir = resolve(process.cwd(), '.cache/album-lab');
  mkdirSync(outDir, { recursive: true });
  const outFile = resolve(outDir, `track-${basename(file, '.ts')}.bundle.mjs`);
  const bundle = await rolldown({ input: file, platform: 'node', external: [/^node:/], logLevel: 'warn' });
  await bundle.write({ file: outFile, format: 'esm' });
  await bundle.close();
  const mod = (await import(`${pathToFileURL(outFile).href}?t=${Date.now()}`)) as { default?: TrackDef };
  if (!mod.default || typeof mod.default.build !== 'function') throw new Error(`${file}: its default export is not a defineTrack(...) result`);
  return mod.default;
}
