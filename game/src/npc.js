// Emberfall Vale — villagers: seeded placement, home-range wandering,
// one loyal follower, and cycling small-talk.
//
// NPCs are plain data objects. Each has a home anchor and a wander
// radius; the state machine is just idle -> walk -> idle, with a

import { WORLD_W, WORLD_H, INTERACT_RADIUS, clamp, dist } from './config.js';
import { makeRng, randRange } from './rng.js';
import { NPC_DEFS } from './world-data.js';
import { isWater, isBridge } from './terrain.js';

const MARGIN = 40;
const FOLLOW_DISTANCE = 70; // where a follower likes to stand
const FOLLOW_SPEED = 300; // catch-up pace, faster than a walk
const WALK_SPEED_MIN = 46;
const WALK_SPEED_MAX = 74;

function dry(x, y) {
  return !isWater(x, y) || isBridge(x, y);
}

export function createNpcs(seed) {
  const rng = makeRng(seed === undefined ? 20261226 : seed);
  return NPC_DEFS.map((def) => {
    let x = def.home.x;
    let y = def.home.y;
    for (let attempt = 0; attempt < 10; attempt++) {
      const cx = def.home.x + randRange(rng, -46, 46);
      const cy = def.home.y + randRange(rng, -34, 34);
      if (dry(cx, cy)) { x = cx; y = cy; break; }
    }
    return {
      id: def.id,
      name: def.name,
      role: def.role,
      home: { x: def.home.x, y: def.home.y },
      wander: def.wander,
      color: def.color,
      lines: def.lines || [],
      x,
      y,
      dir: randRange(rng, 0, Math.PI * 2),
      state: 'idle',
      timer: randRange(rng, 0.4, 3.2),
      targetX: x,
      targetY: y,
      speed: randRange(rng, WALK_SPEED_MIN, WALK_SPEED_MAX),
      lineIndex: 0,
      following: false,
      moving: false,
    };
  });
}

function pickWanderTarget(npc) {
  const radius = Math.max(24, npc.wander || 120);
  for (let attempt = 0; attempt < 8; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const range = radius * (0.25 + Math.random() * 0.75);
    const x = clamp(npc.home.x + Math.cos(angle) * range, MARGIN, WORLD_W - MARGIN);
    const y = clamp(npc.home.y + Math.sin(angle) * range, MARGIN, WORLD_H - MARGIN);
    if (dry(x, y)) {
      npc.targetX = x;
      npc.targetY = y;
      return true;
    }
  }
  npc.targetX = npc.home.x;
  npc.targetY = npc.home.y;
  return dry(npc.home.x, npc.home.y);
}

function stepToward(npc, tx, ty, speed, dt) {
  const dx = tx - npc.x;
  const dy = ty - npc.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    npc.moving = false;
    return d;
  }
  npc.dir = Math.atan2(dy, dx);
  const travel = Math.min(d, speed * dt);
  npc.x += (dx / d) * travel;
  npc.y += (dy / d) * travel;
  npc.moving = travel > 0.1;
  return d - travel;
}

function updateFollower(G, npc, dt) {
  const player = G.player;
  npc.following = true;
  npc.state = 'walk';
  const gap = dist(npc.x, npc.y, player.x, player.y);
  if (gap <= FOLLOW_DISTANCE) {
    npc.moving = false;
    npc.dir = Math.atan2(player.y - npc.y, player.x - npc.x);
    return;
  }
  const speed = Math.min(FOLLOW_SPEED, Math.max(120, (gap - FOLLOW_DISTANCE) * 4));
  const beforeX = npc.x;
  const beforeY = npc.y;
  stepToward(npc, player.x, player.y, speed, dt);
  if (!dry(npc.x, npc.y) && dry(beforeX, beforeY)) {
    npc.x = beforeX;
    npc.y = beforeY;
    npc.moving = false;
  }
  if (gap > 1400) {
    npc.x = player.x - Math.cos(player.dir) * FOLLOW_DISTANCE;
    npc.y = player.y - Math.sin(player.dir) * FOLLOW_DISTANCE;
  }
}

function updateWanderer(npc, dt) {
  npc.following = false;
  npc.timer -= dt;
  if (npc.state === 'idle') {
    npc.moving = false;
    if (npc.timer <= 0) {
      if (pickWanderTarget(npc)) {
        npc.state = 'walk';
        npc.timer = 14; // safety net for blocked paths
      } else {
        npc.timer = 1.5 + Math.random() * 2;
      }
    }
    return;
  }
  const beforeX = npc.x;
  const beforeY = npc.y;
  const remaining = stepToward(npc, npc.targetX, npc.targetY, npc.speed, dt);
  if (!dry(npc.x, npc.y) && dry(beforeX, beforeY)) {
    npc.x = beforeX;
    npc.y = beforeY;
    npc.state = 'idle';
    npc.moving = false;
    npc.timer = 0.8 + Math.random() * 1.6;
    return;
  }
  if (remaining < 6 || npc.timer <= 0) {
    npc.state = 'idle';
    npc.moving = false;
    npc.timer = 1.6 + Math.random() * 3.8;
  }
}

function separate(npcs) {
  for (let i = 0; i < npcs.length; i++) {
    for (let j = i + 1; j < npcs.length; j++) {
      const a = npcs[i];
      const b = npcs[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 1 || d2 > 26 * 26) continue;
      const d = Math.sqrt(d2);
      const push = ((26 - d) / d) * 0.5;
      a.x -= dx * push;
      a.y -= dy * push;
      b.x += dx * push;
      b.y += dy * push;
    }
  }
}

export function updateNpcs(G, dt) {
  if (!Array.isArray(G.npcs) || dt <= 0) return;
  const step = Math.min(dt, 0.05);
  for (const npc of G.npcs) {
    if (G.followerId && npc.id === G.followerId && G.player) {
      updateFollower(G, npc, step);
    } else {
      updateWanderer(npc, step);
    }
    npc.x = clamp(npc.x, MARGIN, WORLD_W - MARGIN);
    npc.y = clamp(npc.y, MARGIN, WORLD_H - MARGIN);
  }
  separate(G.npcs);
}

export function nearestNpc(G, maxDist) {
  if (!G.player || !Array.isArray(G.npcs)) return null;
  const limit = maxDist === undefined ? INTERACT_RADIUS : maxDist;
  let best = null;
  let bestDist = limit;
  for (const npc of G.npcs) {
    const d = dist(G.player.x, G.player.y, npc.x, npc.y);
    if (d < bestDist) {
      best = npc;
      bestDist = d;
    }
  }
  return best;
}

export function talkTo(npc, G) {
  if (!npc) return '';
  const lines = npc.lines && npc.lines.length ? npc.lines : ['...'];
  const line = lines[npc.lineIndex % lines.length];
  npc.lineIndex = (npc.lineIndex + 1) % lines.length;
  if (G) {
    G.dialogue = { npc, line };
    if (G.player) {
      npc.dir = Math.atan2(G.player.y - npc.y, G.player.x - npc.x);
    }
  }
  return line;
}

export function npcPrompt(G) {
  const npc = nearestNpc(G, INTERACT_RADIUS);
  if (!npc) return null;
  return 'E — Talk to ' + npc.name;
}
