// Emberfall Vale — player movement, horse, hazards and healing.
// Plain data objects mutated in place; input is a Set of
// KeyboardEvent.code strings owned by the main loop (no DOM here).

import {
  WORLD_W, WORLD_H, PLAYER_SPEED, SPRINT_SPEED, HORSE_SPEED, SWIM_SPEED,
  START_X, START_Y, HORSE_START, INTERACT_RADIUS, clamp, dist, lerp,
} from './config.js';
import { isWater, isBridge } from './terrain.js';

const MARGIN = 40;
const RADIUS = 16;
const STAMINA_DRAIN = 24; // per second sprinting on foot
const STAMINA_REGEN = 16; // per second otherwise
const BRAMBLE_DAMAGE = 6; // per second inside a bramble patch
const WELL_HEAL = 20; // per second near a well
const WELL_RADIUS = 90;

export function createPlayer() {
  return {
    x: START_X, y: START_Y, vx: 0, vy: 0,
    dir: Math.PI / 2, facing: 1, moving: false, speedNow: 0,
    health: 100, maxHealth: 100, stamina: 100, maxStamina: 100,
    swimming: false, mounted: false, sprint: false,
    dustAt: 0, splashAt: 0, sparkleAt: 0, // particle spawn timers
  };
}

export function createHorse() {
  return {
    x: HORSE_START.x, y: HORSE_START.y, dir: -Math.PI / 2,
    mounted: false, near: false, grazing: true, moving: false,
    homeX: HORSE_START.x, homeY: HORSE_START.y,
    targetX: HORSE_START.x, targetY: HORSE_START.y, timer: 2.5,
  };
}

function toast(G, text) {
  if (G && typeof G.pushToast === 'function') G.pushToast(text);
}
function pushParticle(G, particle) {
  if (!Array.isArray(G.particles)) G.particles = [];
  if (G.particles.length < 600) G.particles.push(particle);
}

function emitAmbient(G, player, dt, kind) {
  const key = kind === 'dust' ? 'dustAt' : kind === 'splash' ? 'splashAt' : 'sparkleAt';
  player[key] -= dt;
  if (player[key] > 0) return;
  const rnd = Math.random;
  if (kind === 'dust') {
    player.dustAt = 0.045;
    const back = player.dir + Math.PI;
    pushParticle(G, {
      x: player.x + Math.cos(back) * 22 + (rnd() - 0.5) * 14,
      y: player.y + 16 + (rnd() - 0.5) * 8,
      vx: Math.cos(back) * 34 + (rnd() - 0.5) * 22, vy: -12 - rnd() * 18,
      life: 0, maxLife: 0.55 + rnd() * 0.4, r: 5 + rnd() * 7,
      color: 'rgba(196, 170, 128, 0.55)', kind,
    });
  } else if (kind === 'splash') {
    player.splashAt = player.moving ? 0.09 : 0.28;
    const a = rnd() * Math.PI * 2;
    pushParticle(G, {
      x: player.x + Math.cos(a) * 14, y: player.y + Math.sin(a) * 7,
      vx: Math.cos(a) * 26, vy: Math.sin(a) * 12 - 8,
      life: 0, maxLife: 0.5 + rnd() * 0.35, r: 3 + rnd() * 5,
      color: 'rgba(190, 228, 240, 0.75)', kind,
    });
  } else {
    player.sparkleAt = 0.16;
    pushParticle(G, {
      x: player.x + (rnd() - 0.5) * 34, y: player.y + 8 - rnd() * 16,
      vx: (rnd() - 0.5) * 12, vy: -34 - rnd() * 22,
      life: 0, maxLife: 0.8, r: 2.5 + rnd() * 2.5,
      color: 'rgba(150, 240, 205, 0.9)', kind,
    });
  }
}

function readMoveVector(input) {
  const keys = input && input.keys ? input.keys : new Set();
  let x = 0; let y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return {
    x, y, active: x !== 0 || y !== 0,
    sprintKey: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  };
}

function resolveColliders(G, player) {
  const colliders = (G.world && G.world.colliders) || [];
  for (const c of colliders) {
    if (!c || typeof c.x !== 'number' || typeof c.y !== 'number') continue;
    const radius = (c.r || 18) + RADIUS;
    const dx = player.x - c.x; const dy = player.y - c.y;
    const d2 = dx * dx + dy * dy;
    if (d2 >= radius * radius) continue;
    if (d2 < 0.0001) { player.x = c.x + radius; continue; }
    const d = Math.sqrt(d2);
    player.x = c.x + (dx / d) * radius;
    player.y = c.y + (dy / d) * radius;
  }
  player.x = clamp(player.x, MARGIN, WORLD_W - MARGIN);
  player.y = clamp(player.y, MARGIN, WORLD_H - MARGIN);
}

function applyHazardsAndWells(G, player, dt) {
  for (const b of (G.world && G.world.brambles) || []) {
    if (!b || dist(player.x, player.y, b.x, b.y) > (b.r || 34)) continue;
    player.health -= BRAMBLE_DAMAGE * dt;
    if (G.brambleToastAt === undefined || G.time - G.brambleToastAt > 4) {
      G.brambleToastAt = G.time;
      toast(G, 'The brambles tear at you — keep moving!');
    }
    break; // one patch at a time is quite enough
  }
  for (const well of (G.world && G.world.wells) || []) {
    if (!well || dist(player.x, player.y, well.x, well.y) > WELL_RADIUS) continue;
    if (player.health < player.maxHealth) {
      player.health = Math.min(player.maxHealth, player.health + WELL_HEAL * dt);
      emitAmbient(G, player, dt, 'sparkle');
    }
    break;
  }
}

function respawn(G, player) {
  player.x = START_X; player.y = START_Y;
  player.vx = 0; player.vy = 0;
  player.health = 60;
  player.stamina = player.maxStamina;
  player.mounted = false; player.swimming = false;
  if (G.horse) {
    G.horse.mounted = false;
    G.horse.x = HORSE_START.x; G.horse.y = HORSE_START.y;
    G.horse.homeX = HORSE_START.x; G.horse.homeY = HORSE_START.y;
  }
  toast(G, 'You wake by the Lanternford well, bruised but breathing.');
}

function inWater(player) {
  return !player.mounted && isWater(player.x, player.y) && !isBridge(player.x, player.y);
}

export function updatePlayer(G, dt, input) {
  const player = G.player;
  if (!player || dt <= 0) return;
  const step = Math.min(dt, 0.05); // no tunnelling after a tab switch
  player.swimming = inWater(player);
  const move = readMoveVector(input);
  player.sprint = move.sprintKey && move.active && !player.mounted &&
    !player.swimming && player.stamina > 1;
  let topSpeed = PLAYER_SPEED;
  if (player.mounted) topSpeed = HORSE_SPEED;
  else if (player.swimming) topSpeed = SWIM_SPEED;
  else if (player.sprint) topSpeed = SPRINT_SPEED;
  const responsiveness = player.mounted ? 4.2 : player.swimming ? 5.5 : 11;
  const blend = 1 - Math.exp(-responsiveness * step);
  player.vx = lerp(player.vx, move.x * topSpeed, blend);
  player.vy = lerp(player.vy, move.y * topSpeed, blend);
  if (!move.active && Math.hypot(player.vx, player.vy) < 4) { player.vx = 0; player.vy = 0; }
  player.x += player.vx * step;
  player.y += player.vy * step;
  resolveColliders(G, player);
  player.speedNow = Math.hypot(player.vx, player.vy);
  player.moving = player.speedNow > 14;
  if (move.active) {
    player.dir = Math.atan2(move.y, move.x);
    if (move.x !== 0) player.facing = move.x > 0 ? 1 : -1;
  }
  if (player.sprint && player.moving) {
    player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN * step);
  } else {
    player.stamina = Math.min(player.maxStamina, player.stamina + STAMINA_REGEN * step);
  }
  player.swimming = inWater(player); // re-check after moving
  if (player.mounted && G.horse) {
    G.horse.x = player.x; G.horse.y = player.y; G.horse.dir = player.dir;
    G.horse.moving = player.moving; G.horse.grazing = false;
    if (player.moving) emitAmbient(G, player, step, 'dust');
  } else if (player.swimming) {
    emitAmbient(G, player, step, 'splash');
  } else if (player.sprint && player.moving) {
    emitAmbient(G, player, step * 0.6, 'dust');
  }
  applyHazardsAndWells(G, player, step);
  player.health = clamp(player.health, 0, player.maxHealth);
  if (player.health <= 0) respawn(G, player);
}

export function updateHorse(G, dt) {
  const horse = G.horse; const player = G.player;
  if (!horse || !player || dt <= 0) return;
  const step = Math.min(dt, 0.05);
  horse.near = dist(horse.x, horse.y, player.x, player.y) < INTERACT_RADIUS;
  if (horse.mounted) {
    horse.x = player.x; horse.y = player.y; horse.dir = player.dir;
    horse.grazing = false; horse.moving = player.moving;
    return;
  }
  horse.timer -= step;
  if (horse.grazing) {
    horse.moving = false;
    if (horse.timer <= 0) {
      const angle = Math.random() * Math.PI * 2;
      const range = 30 + Math.random() * 90;
      horse.targetX = clamp(horse.homeX + Math.cos(angle) * range, MARGIN, WORLD_W - MARGIN);
      horse.targetY = clamp(horse.homeY + Math.sin(angle) * range, MARGIN, WORLD_H - MARGIN);
      horse.grazing = false;
      horse.timer = 6; // abandon an unreachable tuft eventually
    }
  } else if (dist(horse.x, horse.y, horse.targetX, horse.targetY) < 8 || horse.timer <= 0) {
    horse.grazing = true; horse.moving = false;
    horse.timer = 2.5 + Math.random() * 4;
  } else {
    const angle = Math.atan2(horse.targetY - horse.y, horse.targetX - horse.x);
    horse.dir = angle; horse.moving = true;
    horse.x += Math.cos(angle) * 42 * step;
    horse.y += Math.sin(angle) * 42 * step;
  }
  horse.near = dist(horse.x, horse.y, player.x, player.y) < INTERACT_RADIUS;
}

export function tryToggleMount(G) {
  const player = G.player; const horse = G.horse;
  if (!player || !horse) return null;
  if (player.mounted) {
    player.mounted = false; horse.mounted = false;
    horse.homeX = horse.x; horse.homeY = horse.y;
    horse.targetX = horse.x; horse.targetY = horse.y;
    horse.grazing = true;
    horse.timer = 2 + Math.random() * 2;
    const side = horse.dir + Math.PI / 2; // step down beside the horse
    player.x = clamp(horse.x + Math.cos(side) * 34, MARGIN, WORLD_W - MARGIN);
    player.y = clamp(horse.y + Math.sin(side) * 34, MARGIN, WORLD_H - MARGIN);
    player.vx = 0; player.vy = 0;
    toast(G, 'You slide down from the saddle.');
    return 'dismounted';
  }
  if (dist(player.x, player.y, horse.x, horse.y) >= INTERACT_RADIUS) return null;
  if (player.swimming) {
    toast(G, 'Not from the water — swim ashore first.');
    return null;
  }
  player.mounted = true; horse.mounted = true; horse.grazing = false;
  player.x = horse.x; player.y = horse.y;
  player.vx = 0; player.vy = 0;
  toast(G, 'You swing into the saddle. Hold nothing back, Ember.');
  return 'mounted';
}
