/**
 * The stars a person would know, for the vault of a tunnel (oasisVault.ts): the old Earth's sky as it was seen from the Earth when the
 * cars of this heritage race were new. Each figure is a handful of stars: right ascension (hours, minutes), declination (degrees,
 * minutes), magnitude, and the colour of its light (B blue-white, A white, F and G toward yellow, K orange, M red).
 *
 * One of them is not in any old chart as more than a number: 18 Scorpii, a twin of the Sun at the edge of what the eye can see, north
 * of the scorpion's claws. The ring of this circuit goes round it.
 */

export type Tint = 'B' | 'A' | 'F' | 'G' | 'K' | 'M';
/** RA hours, RA minutes, declination degrees (signed), declination minutes, magnitude, tint. */
export type StarRow = readonly [number, number, number, number, number, Tint];

export interface Figure {
  name: string;
  stars: StarRow[];
}

export const FIGURES: Figure[] = [
  {
    name: 'Lyra',
    stars: [
      [18, 36.9, 38, 47, 0.03, 'A'], // Vega
      [18, 50.1, 33, 22, 3.5, 'B'],
      [18, 58.9, 32, 41, 3.2, 'B'],
      [18, 54.5, 36, 54, 4.3, 'M'],
      [18, 44.8, 37, 36, 4.3, 'A'],
      [18, 44.3, 39, 40, 4.7, 'A'],
    ],
  },
  {
    name: 'Aquila',
    stars: [
      [19, 50.8, 8, 52, 0.77, 'A'], // Altair
      [19, 46.3, 10, 37, 2.7, 'K'],
      [19, 55.3, 6, 24, 3.7, 'G'],
      [19, 25.5, 3, 7, 3.4, 'F'],
      [19, 5.4, 13, 52, 3.0, 'A'],
      [20, 11.3, -0, 49, 3.2, 'B'],
    ],
  },
  {
    name: 'Cygnus',
    stars: [
      [20, 41.4, 45, 17, 1.25, 'A'], // Deneb
      [20, 22.2, 40, 15, 2.2, 'F'],
      [20, 46.2, 33, 58, 2.5, 'K'],
      [19, 45.0, 45, 8, 2.9, 'B'],
      [19, 30.7, 27, 58, 3.1, 'K'], // Albireo
      [19, 56.3, 35, 5, 3.9, 'K'],
      [21, 12.9, 30, 14, 3.2, 'G'],
      [19, 17.1, 53, 22, 3.8, 'K'],
    ],
  },
  {
    name: 'Fomalhaut',
    stars: [[22, 57.6, -29, 37, 1.16, 'A']],
  },
  {
    name: 'Pegasus',
    stars: [
      [23, 4.8, 15, 12, 2.5, 'B'],
      [23, 3.8, 28, 5, 2.4, 'M'],
      [0, 13.2, 15, 11, 2.8, 'B'],
      [0, 8.4, 29, 5, 2.1, 'B'], // Alpheratz
      [21, 44.2, 9, 53, 2.4, 'K'], // Enif
      [22, 43.0, 30, 13, 2.9, 'G'],
    ],
  },
  {
    name: 'Andromeda',
    stars: [
      [1, 9.7, 35, 37, 2.1, 'M'],
      [2, 3.9, 42, 20, 2.2, 'K'],
      [0, 39.3, 30, 52, 3.3, 'K'],
      [0, 42.7, 41, 16, 3.6, 'F'], // the great nebula
    ],
  },
  {
    name: 'Cassiopeia',
    stars: [
      [0, 9.2, 59, 9, 2.3, 'F'],
      [0, 40.5, 56, 32, 2.2, 'K'],
      [0, 56.7, 60, 43, 2.2, 'B'],
      [1, 25.8, 60, 14, 2.7, 'A'],
      [1, 54.4, 63, 40, 3.4, 'B'],
    ],
  },
  {
    name: 'Achernar',
    stars: [[1, 37.7, -57, 14, 0.46, 'B']],
  },
  {
    name: 'Perseus',
    stars: [
      [3, 24.3, 49, 52, 1.8, 'F'],
      [3, 8.2, 40, 57, 2.1, 'B'], // Algol
      [3, 42.9, 47, 47, 3.0, 'B'],
      [3, 4.8, 53, 30, 2.9, 'G'],
      [3, 57.9, 40, 1, 2.9, 'B'],
      [3, 54.1, 31, 53, 2.9, 'B'],
    ],
  },
  {
    name: 'Pleiades',
    stars: [
      [3, 47.5, 24, 6, 2.87, 'B'],
      [3, 49.2, 24, 3, 3.6, 'B'],
      [3, 44.9, 24, 7, 3.7, 'B'],
      [3, 45.8, 24, 22, 3.9, 'B'],
      [3, 46.3, 23, 57, 4.2, 'B'],
      [3, 45.2, 24, 28, 4.3, 'B'],
      [3, 49.2, 24, 8, 5.0, 'B'],
    ],
  },
  {
    name: 'Taurus',
    stars: [
      [4, 35.9, 16, 31, 0.85, 'K'], // Aldebaran
      [5, 26.3, 28, 36, 1.65, 'B'],
      [5, 37.6, 21, 9, 3.0, 'B'],
      [4, 19.8, 15, 38, 3.65, 'G'],
      [4, 22.9, 17, 33, 3.76, 'G'],
      [4, 28.6, 19, 11, 3.53, 'K'],
      [4, 28.7, 15, 52, 3.4, 'A'],
      [4, 0.7, 12, 29, 3.4, 'B'],
    ],
  },
  {
    name: 'Auriga',
    stars: [
      [5, 16.7, 46, 0, 0.08, 'G'], // Capella
      [5, 59.5, 44, 57, 1.9, 'A'],
      [5, 59.7, 37, 13, 2.6, 'A'],
      [4, 57.0, 33, 10, 2.7, 'K'],
      [5, 2.0, 43, 49, 3.0, 'F'],
    ],
  },
  {
    name: 'Orion',
    stars: [
      [5, 55.2, 7, 24, 0.5, 'M'], // Betelgeuse
      [5, 14.5, -8, 12, 0.13, 'B'], // Rigel
      [5, 25.1, 6, 21, 1.64, 'B'],
      [5, 32.0, -0, 18, 2.23, 'B'],
      [5, 36.2, -1, 12, 1.69, 'B'],
      [5, 40.8, -1, 57, 1.77, 'B'],
      [5, 47.8, -9, 40, 2.06, 'B'],
      [5, 35.1, 9, 56, 3.4, 'B'],
      [5, 35.4, -5, 55, 2.77, 'B'],
      [5, 35.3, -5, 23, 4.0, 'M'], // the nebula in the sword
      [4, 49.8, 6, 58, 3.2, 'F'],
      [4, 54.2, 2, 26, 3.7, 'B'],
      [4, 51.2, 5, 36, 3.7, 'B'],
    ],
  },
  {
    name: 'Canopus',
    stars: [[6, 24.0, -52, 42, -0.74, 'F']],
  },
  {
    name: 'Canis Major',
    stars: [
      [6, 45.1, -16, 43, -1.46, 'A'], // Sirius
      [6, 22.7, -17, 57, 1.98, 'B'],
      [6, 58.6, -28, 58, 1.5, 'B'],
      [7, 8.4, -26, 24, 1.84, 'F'],
      [7, 24.1, -29, 18, 2.45, 'B'],
      [7, 3.0, -23, 50, 3.0, 'K'],
    ],
  },
  {
    name: 'Gemini',
    stars: [
      [7, 34.6, 31, 53, 1.58, 'A'], // Castor
      [7, 45.3, 28, 2, 1.14, 'K'], // Pollux
      [6, 37.7, 16, 24, 1.93, 'A'],
      [6, 43.9, 25, 8, 3.0, 'G'],
      [6, 23.0, 22, 31, 2.9, 'M'],
      [7, 20.1, 21, 59, 3.5, 'F'],
      [6, 14.9, 22, 30, 3.3, 'M'],
      [7, 4.1, 20, 34, 3.8, 'G'],
    ],
  },
  {
    name: 'Procyon',
    stars: [
      [7, 39.3, 5, 13, 0.38, 'F'],
      [7, 27.2, 8, 17, 2.9, 'B'],
    ],
  },
  {
    name: 'Leo',
    stars: [
      [10, 8.4, 11, 58, 1.36, 'B'], // Regulus
      [10, 7.3, 16, 46, 3.5, 'A'],
      [10, 20.0, 19, 50, 2.0, 'K'],
      [10, 16.7, 23, 25, 3.4, 'F'],
      [9, 52.8, 26, 0, 3.9, 'K'],
      [9, 45.9, 23, 46, 3.0, 'G'],
      [11, 49.1, 14, 34, 2.1, 'A'], // Denebola
      [11, 14.1, 20, 31, 2.6, 'A'],
      [11, 14.2, 15, 26, 3.3, 'A'],
    ],
  },
  {
    name: 'Ursa Major',
    stars: [
      [11, 3.7, 61, 45, 1.8, 'K'], // Dubhe
      [11, 1.8, 56, 23, 2.4, 'A'],
      [11, 53.8, 53, 42, 2.4, 'A'],
      [12, 15.4, 57, 2, 3.3, 'A'],
      [12, 54.0, 55, 58, 1.8, 'A'],
      [13, 23.9, 54, 56, 2.2, 'A'], // Mizar
      [13, 25.2, 54, 59, 4.0, 'A'], // and Alcor
      [13, 47.5, 49, 19, 1.9, 'B'],
    ],
  },
  {
    name: 'Crux',
    stars: [
      [12, 26.6, -63, 6, 0.8, 'B'],
      [12, 47.7, -59, 41, 1.25, 'B'],
      [12, 31.2, -57, 7, 1.6, 'M'],
      [12, 15.1, -58, 45, 2.8, 'B'],
      [12, 21.4, -60, 24, 3.6, 'K'],
    ],
  },
  {
    name: 'Centaurus',
    stars: [
      [14, 39.6, -60, 50, -0.27, 'G'], // Rigil Kentaurus
      [14, 3.8, -60, 22, 0.6, 'B'],
    ],
  },
  {
    name: 'Spica',
    stars: [[13, 25.2, -11, 10, 0.97, 'B']],
  },
  {
    name: 'Bootes',
    stars: [
      [14, 15.7, 19, 11, -0.05, 'K'], // Arcturus
      [14, 45.0, 27, 4, 2.4, 'K'],
      [14, 32.1, 38, 18, 3.0, 'A'],
      [15, 1.9, 40, 23, 3.5, 'G'],
      [15, 15.5, 33, 19, 3.5, 'G'],
      [13, 54.7, 18, 24, 2.7, 'G'],
      [14, 31.8, 30, 22, 3.6, 'K'],
    ],
  },
  {
    name: 'Corona Borealis',
    stars: [
      [15, 34.7, 26, 43, 2.2, 'A'],
      [15, 27.8, 29, 6, 3.7, 'F'],
      [15, 32.9, 31, 22, 4.1, 'B'],
      [15, 42.7, 26, 18, 3.8, 'A'],
      [15, 49.6, 26, 4, 4.6, 'G'],
      [15, 57.6, 26, 53, 4.1, 'K'],
    ],
  },
  {
    name: 'Scorpius',
    stars: [
      [16, 29.4, -26, 26, 1.0, 'M'], // Antares
      [16, 5.4, -19, 48, 2.6, 'B'],
      [16, 0.3, -22, 37, 2.3, 'B'],
      [15, 58.9, -26, 7, 2.9, 'B'],
      [16, 21.2, -25, 36, 2.9, 'B'],
      [16, 35.9, -28, 13, 2.8, 'B'],
      [16, 50.2, -34, 18, 2.3, 'K'],
      [16, 51.9, -38, 3, 3.0, 'B'],
      [16, 54.6, -42, 22, 3.6, 'K'],
      [17, 12.2, -43, 14, 3.3, 'F'],
      [17, 37.3, -43, 0, 1.9, 'F'],
      [17, 47.6, -40, 8, 3.0, 'F'],
      [17, 42.5, -39, 2, 2.4, 'B'],
      [17, 33.6, -37, 6, 1.6, 'B'], // Shaula
      [17, 30.8, -37, 18, 2.7, 'B'],
      [16, 12.0, -19, 28, 4.0, 'B'],
    ],
  },
];

/** 18 Scorpii: where it stood in the old sky, and how faint. */
export const HOME_STAR: StarRow = [16, 15.6, -8, 22, 5.5, 'G'];
/** The figure it is drawn with (its place on the vault is taken from the scorpion's, so that it stands over its claws as it did). */
export const HOME_FIGURE = 'Scorpius';

/** The colour of a star's light, linear rgb at equal brightness. */
export const TINTS: Record<Tint, readonly [number, number, number]> = {
  B: [0.72, 0.82, 1.0],
  A: [0.9, 0.94, 1.0],
  F: [1.0, 0.97, 0.88],
  G: [1.0, 0.92, 0.72],
  K: [1.0, 0.76, 0.48],
  M: [1.0, 0.56, 0.36],
};

/** A star row's right ascension in degrees and its declination in degrees. */
export function equatorial(s: StarRow): [number, number] {
  const sign = s[2] < 0 || Object.is(s[2], -0) ? -1 : 1;
  return [(s[0] + s[1] / 60) * 15, sign * (Math.abs(s[2]) + s[3] / 60)];
}

/** The declination of the middle of the Milky Way at a right ascension (degrees both): the galactic plane, a great circle tilted 62.87 degrees to the equator. */
export function milkyWayDec(raDeg: number): number {
  return (Math.atan(Math.tan((62.87 * Math.PI) / 180) * Math.sin(((raDeg - 282.86) * Math.PI) / 180)) * 180) / Math.PI;
}
