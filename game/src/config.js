// Emberfall Vale — shared tuning constants.
//
// Everything that other modules need to agree on lives here: the size of
// the world, how fast the hero (and the hero's horse) can move, where a
// new game begins, and the colour language used by the interface.
/** Width of the playable vale, in world units (pixels at zoom 1). */
export const WORLD_W = 4800;
/** Height of the playable vale, in world units. */
export const WORLD_H = 3600;
/**
 * A soft margin kept between the hero and the edge of the map so the
 * camera never has to show the void beyond the vale. The renderer clamps
 * the camera the same way, so this also keeps the hero on screen.
 */
export const WORLD_EDGE_MARGIN = 28;
/** Ordinary walking pace — brisk enough that crossing a town feels quick. */
export const PLAYER_SPEED = 235;
/**
 * Sprinting pace while the sprint key is held. Sprinting drains stamina,
 * so it is a burst tool for escaping trouble or crossing open fields,
 * not the default way to travel.
 */
export const SPRINT_SPEED = 350;
/**
 * Riding pace. The horse is deliberately much faster than sprinting so
 * that mounting up feels like a real upgrade for the long road journeys
 * between Lanternford and the far corners of the vale.
 */
export const HORSE_SPEED = 540;
/**
 * Swimming pace. Slow on purpose: the river and the lake are obstacles
 * to plan around (or bridge), not shortcuts.
 */
export const SWIM_SPEED = 115;
/** How quickly the hero accelerates toward the target speed (per second). */
export const PLAYER_ACCELERATION = 1400;
/** Radius of the hero's collision circle. */
export const PLAYER_RADIUS = 14;
/** Radius of the horse's collision circle while ridden or parked. */
export const HORSE_RADIUS = 18;
/**
 * Length of one full day/night cycle in real seconds. At a little over
 * four minutes, a player crossing the whole map will see the light
 * change, but night never lasts so long that it becomes a chore.
 */
export const DAY_LENGTH_SECONDS = 260;
/**
 * Fraction of the cycle at which a new game starts. 0 is dawn, 0.25 is
 * midday, 0.5 is dusk and 0.75 is the middle of the night. Starting in
 * the late morning gives a new player bright light for the first quest.
 */
export const DAY_START_FRACTION = 0.32;
/** Where the hero wakes up: just south of Lanternford's market square. */
export const START_X = 2150;
export const START_Y = 2280;
/** Where the hero's horse waits, a short walk east of the spawn point. */
export const HORSE_START = { x: 2010, y: 2340 }; // dry meadow south-west of Lanternford, clear of the river
/**
 * How close the hero must be to talk, mount, light a beacon or pick up
 * an object. Generous on purpose — precise positioning is not the game.
 */
export const INTERACT_RADIUS = 95;
/** Radius within which a quest objective counts as "reached". */
export const OBJECTIVE_RADIUS = 110;
/** Radius within which a collectible shard is picked up automatically. */
export const PICKUP_RADIUS = 46;
export const MAX_STAMINA = 100;
export const SPRINT_STAMINA_DRAIN = 22; // per second while sprinting
export const STAMINA_REGEN = 16; // per second while not sprinting
export const MAX_HEALTH = 100;
/** How strongly the camera eases toward the hero (higher = snappier). */
export const CAMERA_LERP = 6.5;
/** Extra look-ahead in the direction of travel, in world units. */
export const CAMERA_LOOKAHEAD = 60;
export const PALETTE = {
  panel: 'rgba(24, 18, 14, 0.88)',
  panelSolid: '#18120e',
  panelEdge: '#6b4a2a',
  panelEdgeSoft: 'rgba(180, 132, 74, 0.45)',
  text: '#f3e7d3',
  textDim: '#c9b391',
  textFaint: '#9a8465',
  textOnAmber: '#2a1a08',
  amber: '#f0a832',
  amberBright: '#ffc95e',
  ember: '#e85d2a',
  emberGlow: 'rgba(255, 122, 46, 0.55)',
  gold: '#ffd94d',
  health: '#d84f3d',
  healthBack: '#4a2320',
  stamina: '#7fc24f',
  staminaBack: '#2c3d22',
  mana: '#4f9fd8',
  questMarker: '#ffd94d',
  questMarkerEdge: '#7a5200',
  beaconLit: '#ffb347',
  beaconUnlit: '#8d99ae',
  shard: '#7fe7dc',
  npcName: '#ffffff',
  minimapBack: 'rgba(16, 20, 18, 0.82)',
  minimapRoad: '#cbb27f',
  minimapWater: '#3d7ea6',
  minimapPlayer: '#ffffff',
  minimapTown: '#f0a832',
  vignette: 'rgba(8, 5, 10, 0.55)',
  nightTint: 'rgba(18, 24, 64, 0.42)',
  dawnTint: 'rgba(255, 150, 80, 0.16)',
  shadow: 'rgba(0, 0, 0, 0.35)',
};
/**
 * Clamp a value into the inclusive range [low, high].
 * Used for positions, health bars, camera bounds and colour maths alike.
 */
export function clamp(value, low, high) {
  if (value < low) return low;
  if (value > high) return high;
  return value;
}
/** Straight-line distance between two points. */
export function dist(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.hypot(dx, dy);
}
/**
 * Squared distance between two points. Cheaper than dist() because it
 * skips the square root, so hot loops (pickups, NPC senses) compare
 * against a squared radius instead.
 */
export function dist2(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}
/** Linear interpolation: returns a at t=0, b at t=1, blended between. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
/**
 * Frame-rate independent smoothing factor. Given a rate and the elapsed
 * time, returns the t to feed into lerp() so motion feels identical at
 * 30, 60 or 144 frames per second.
 */
/**
 * Smallest signed difference between two angles, in radians, wrapped to
 * the range [-PI, PI]. Turning code uses this so the hero and horse
 * always rotate the short way around instead of spinning the long way.
 */
export function angleDelta(fromAngle, toAngle) {
  let delta = (toAngle - fromAngle) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}
/** Angle from one point toward another, in radians (0 = east). */
/** True when a point lies inside an axis-aligned rectangle. */
/**
 * Format a coin purse for display: thousands get commas and the word
 * "coin" is pluralised, e.g. formatCoins(1234) -> "1,234 coins".
 */
/**
 * Format a distance in world units as a friendly compass-style readout,
 * e.g. "312 m" for nearby objectives and "1.4 km" for far ones. One
 * world unit is treated as roughly one metre.
 */
