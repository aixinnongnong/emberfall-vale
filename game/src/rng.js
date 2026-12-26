// Emberfall Vale — deterministic randomness.
//
// The vale must look the same on every visit: the same trees in
// Pinewatch, the same rocks on the Highmere slopes, the same shards
// hidden in the same hollows. Math.random() cannot promise that, so all
/**
 * Create a mulberry32 pseudo-random generator from an integer seed.
 *
 * Mulberry32 is tiny, fast, and has good enough statistical quality for
 * scattering scenery. It keeps a single 32-bit state word; each call
 * scrambles that state with a few multiplies and xorshift steps and
 * returns a float in [0, 1), just like Math.random().
 *
 * The returned function is the only thing callers need: pass it to the
 * helpers below, or call it directly. Two generators built from the
 * same seed produce identical sequences, so different systems (trees,
 * NPCs, weather) should each take their own seed to stay independent.
 */
export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/**
 * Turn a string label into a stable numeric seed, so systems can ask for
 * makeRng(seedFromString('pinewatch-trees')) instead of memorising
 * arbitrary numbers. Uses the classic djb2 hash: simple, deterministic
 * across runs and platforms, and well spread for short labels.
 */
/**
 * Deterministic hash of a 2D position, returning a float in [0, 1).
 *
 * Unlike a generator, this needs no state and no call ordering: the same
 * (x, y) always yields the same value. That makes it ideal for deciding
 * per-tile variation while rendering — grass tufts, ground speckles,
 * roof tint jitter — where the renderer may visit tiles in any order
 * and must still paint the same world every frame.
 *
 * The two coordinates are mixed with large odd multipliers (the classic
 * sin-free integer hash) so neighbouring tiles land far apart in the
 * output range instead of forming visible stripes.
 */
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/**
 * Three-input variant of hash2 for when a position needs several
 * independent-looking values (for example: does a tuft exist, how tall
 * is it, which way does it lean). Pass a different salt per question.
 */
/** Random float in [min, max). The workhorse for sizes and offsets. */
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}
/**
 * Random integer in [min, max], both ends inclusive — the way designers
 * naturally phrase it ("between 3 and 6 houses"). The +1 and floor make
 * the top value exactly as likely as every other value.
 */
export function randInt(rng, min, max) {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  return low + Math.floor(rng() * (high - low + 1));
}
/** Pick one element of an array at random. Returns undefined if empty. */
export function pick(rng, array) {
  if (!array || array.length === 0) return undefined;
  return array[Math.floor(rng() * array.length)];
}
/**
 * Weighted pick: entries is an array of [value, weight] pairs. Used for
 * scenery mixes where pines should outnumber oaks nine to one, and so
 * on. Weights need not sum to anything in particular.
 */
/** True with probability p (0 = never, 1 = always). */
export function chance(rng, probability) {
  return rng() < probability;
}
/** Random sign: -1 or +1 with equal probability. Handy for mirroring. */
/** Random angle in radians, covering the full circle [0, 2*PI). */
/**
 * Shuffle a copy of an array (Fisher–Yates) and return the copy, leaving
 * the caller's array untouched. Used to deal out shard hiding spots and
 * NPC patrol orders without mutating the source data.
 */
/**
 * A random point inside a width×height rectangle, kept at least `margin`
 * units away from every edge. Margin keeps scattered props from
 * clipping into region borders or hanging off the edge of the world.
 */
export function scatterPoint(rng, width, height, margin = 0) {
  const safeMargin = Math.max(0, Math.min(margin, width / 2, height / 2));
  return {
    x: randRange(rng, safeMargin, width - safeMargin),
    y: randRange(rng, safeMargin, height - safeMargin),
  };
}
/**
 * A random point inside an arbitrary rectangle {x, y, w, h}, again with
 * an optional inset margin. Region scenery uses this so each region's
 * trees and rocks stay inside that region's borders.
 */
/**
 * A random point inside a circle of the given radius around a centre.
 * The square root on the radius roll is essential: without it points
 * cluster toward the middle, because area grows with radius squared.
 */
/**
 * A random offset within ±spread on each axis, for jittering something
 * that already has a home position (a villager around their doorstep, a
 * crate beside a road) without letting it wander across the map.
 */
