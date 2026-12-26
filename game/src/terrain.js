// terrain.js — Emberfall Vale procedural world dressing.
//
// buildWorld(seed) scatters every static prop the renderer and the
// collision system need: ground decor, trees, rocks, flowers, town
// buildings, fences, road lanterns, collectible ember shards, hazard

import { WORLD_W, WORLD_H, clamp, dist, lerp } from './config.js';
import { makeRng, hash2, randRange, randInt, pick, chance } from './rng.js';
import {
  REGIONS, TOWNS, LANDMARKS, ROADS, RIVER, LAKE, BRIDGES, BEACONS,
  SHARD_COUNT, regionAt, townAt,
} from './world-data.js';

function distanceToSegment(x, y, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return dist(x, y, ax, ay);
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / lenSq, 0, 1);
  return dist(x, y, ax + dx * t, ay + dy * t);
}

export function distanceToPolyline(x, y, points) {
  if (!points || points.length === 0) return Infinity;
  if (points.length === 1) return dist(x, y, points[0].x, points[0].y);
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const d = distanceToSegment(
      x, y, points[i].x, points[i].y, points[i + 1].x, points[i + 1].y,
    );
    if (d < best) best = d;
  }
  return best;
}

export function distanceToRoads(x, y) {
  let best = Infinity;
  for (const road of ROADS) {
    const d = distanceToPolyline(x, y, road);
    if (d < best) best = d;
  }
  return best;
}

export function isWater(x, y) {
  const ex = (x - LAKE.x) / LAKE.rx;
  const ey = (y - LAKE.y) / LAKE.ry;
  if (ex * ex + ey * ey <= 1) return true;
  return distanceToPolyline(x, y, RIVER) < 34;
}

export function isBridge(x, y) {
  for (const bridge of BRIDGES) {
    const dx = x - bridge.x;
    const dy = y - bridge.y;
    const cos = Math.cos(bridge.angle);
    const sin = Math.sin(bridge.angle);
    const along = dx * cos + dy * sin;
    const perp = -dx * sin + dy * cos;
    if (Math.abs(along) < bridge.length / 2 && Math.abs(perp) < 30) {
      return true;
    }
  }
  return false;
}

export function groundKindAt(x, y) {
  if (isBridge(x, y)) return 'bridge';
  if (isWater(x, y)) return 'water';
  if (distanceToRoads(x, y) < 34) return 'road';
  const town = townAt(x, y);
  if (town) return 'town';
  for (const t of TOWNS) {
    if (dist(x, y, t.x, t.y) < t.radius) return 'town';
  }
  return 'wild';
}

export function buildWorld(seed) {
  const rng = makeRng(seed);

  const next = () => {
    if (typeof rng === 'function') return rng();
    if (rng && typeof rng.next === 'function') return rng.next();
    if (rng && typeof rng.random === 'function') return rng.random();
    return Math.random();
  };
  const R = (a, b) => a + next() * (b - a);
  const RI = (a, b) => Math.floor(R(a, b + 1));
  const PK = (arr) => arr[Math.floor(next() * arr.length) % arr.length];
  const CH = (p) => next() < p;
  void randRange; void randInt; void pick; void chance;

  const regionIdOf = (x, y) => {
    const region = regionAt(x, y);
    if (!region) return 'wild';
    return region.id !== undefined ? region.id : region;
  };
  const regionText = (region) =>
    `${region.id || ''} ${region.name || ''}`.toLowerCase();
  const regionsMatching = (words) =>
    REGIONS.filter((region) => words.some((w) => regionText(region).includes(w)));
  const pointInRegion = (region) => ({
    x: R(region.x + 24, region.x + region.w - 24),
    y: R(region.y + 24, region.y + region.h - 24),
  });
  const randomPoint = (margin = 40) => ({
    x: R(margin, WORLD_W - margin),
    y: R(margin, WORLD_H - margin),
  });

  function clearSpot(x, y, opts = {}) {
    const road = opts.road !== undefined ? opts.road : 55;
    const townFactor = opts.townFactor !== undefined ? opts.townFactor : 0.75;
    const landmark = opts.landmark !== undefined ? opts.landmark : 90;
    if (x < 30 || y < 30 || x > WORLD_W - 30 || y > WORLD_H - 30) return false;
    if (!opts.allowWater && isWater(x, y) && !isBridge(x, y)) return false;
    if (distanceToRoads(x, y) < road) return false;
    for (const town of TOWNS) {
      if (dist(x, y, town.x, town.y) < town.radius * townFactor) return false;
    }
    for (const mark of LANDMARKS) {
      if (dist(x, y, mark.x, mark.y) < landmark) return false;
    }
    return true;
  }

  const decor = [];
  for (let i = 0; i < 1400; i++) {
    let point = randomPoint(24);
    for (let attempt = 0; attempt < 8 && isWater(point.x, point.y); attempt++) {
      point = randomPoint(24);
    }
    const roll = next();
    const kind = roll < 0.18 ? 'patch' : roll < 0.45 ? 'pebble' : 'tuft';
    const r = kind === 'patch' ? R(46, 110) : kind === 'pebble' ? R(3, 8) : R(7, 15);
    decor.push({
      kind,
      x: point.x,
      y: point.y,
      r,
      seed: hash2(Math.round(point.x), Math.round(point.y)),
      regionId: regionIdOf(point.x, point.y),
    });
  }

  function treeDensityAt(x, y) {
    const region = regionAt(x, y);
    const text = region ? regionText(region) : '';
    if (text.includes('pine')) return 1;
    if (text.includes('salt') || text.includes('marsh')) return 0.14;
    if (text.includes('peak') || text.includes('ash') || text.includes('crater')) return 0.22;
    if (text.includes('coast') || text.includes('shore')) return 0.45;
    if (text.includes('ember') || text.includes('field')) return 0.55;
    return 0.8;
  }
  const trees = [];
  for (let attempt = 0; attempt < 24000 && trees.length < 650; attempt++) {
    const point = randomPoint(48);
    if (!clearSpot(point.x, point.y)) continue;
    if (attempt < 14000 && !CH(treeDensityAt(point.x, point.y))) continue;
    trees.push({
      x: point.x,
      y: point.y,
      r: R(16, 30),
      seed: RI(0, 1000000000),
      regionId: regionIdOf(point.x, point.y),
    });
  }

  const rocks = [];
  for (let attempt = 0; attempt < 9000 && rocks.length < 220; attempt++) {
    const point = randomPoint(44);
    if (!clearSpot(point.x, point.y, { road: 46, townFactor: 0.6, landmark: 64 })) continue;
    rocks.push({
      x: point.x,
      y: point.y,
      r: R(9, 24),
      seed: RI(0, 1000000000),
      regionId: regionIdOf(point.x, point.y),
    });
  }

  const flowerRegions = regionsMatching(['ember', 'field', 'coast', 'shore', 'meadow']);
  const flowers = [];
  for (let attempt = 0; attempt < 9000 && flowers.length < 350; attempt++) {
    const point = flowerRegions.length && CH(0.78)
      ? pointInRegion(PK(flowerRegions))
      : randomPoint(40);
    if (isWater(point.x, point.y)) continue;
    if (distanceToRoads(point.x, point.y) < 38) continue;
    flowers.push({
      x: point.x,
      y: point.y,
      r: R(3, 6),
      seed: RI(0, 1000000000),
      regionId: regionIdOf(point.x, point.y),
    });
  }

  const houses = [];
  const stalls = [];
  const wells = [];
  const stallColors = ['#c8553d', '#e0a458', '#588157', '#4d7ea8', '#9b5de5', '#d1495b'];
  for (const town of TOWNS) {
    const count = RI(9, 13);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + R(-0.16, 0.16);
      const ring = Math.max(104, town.radius * R(0.44, 0.8));
      const x = clamp(town.x + Math.cos(angle) * ring, 70, WORLD_W - 70);
      const y = clamp(town.y + Math.sin(angle) * ring, 70, WORLD_H - 70);
      const towardX = town.x - x;
      const towardY = town.y - y;
      const doorSide = Math.abs(towardX) > Math.abs(towardY)
        ? (towardX > 0 ? 'e' : 'w')
        : (towardY > 0 ? 's' : 'n');
      houses.push({
        x, y,
        w: R(64, 96),
        h: R(52, 76),
        roof: town.roof,
        wall: town.wall,
        seed: RI(0, 1000000000),
        townId: town.id,
        doorSide,
      });
    }
    for (let i = 0; i < 3; i++) {
      const angle = R(0, Math.PI * 2);
      const ring = R(56, 88);
      stalls.push({
        x: town.x + Math.cos(angle) * ring,
        y: town.y + Math.sin(angle) * ring,
        color: PK(stallColors),
        seed: RI(0, 1000000000),
        townId: town.id,
      });
    }
    const wellAngle = R(0, Math.PI * 2);
    wells.push({
      x: town.x + Math.cos(wellAngle) * 40,
      y: town.y + Math.sin(wellAngle) * 40,
      townId: town.id,
    });
  }

  const fences = [];
  for (const town of TOWNS) {
    const ring = town.radius * 0.94;
    for (let i = 0; i < 6; i++) {
      if (CH(0.18)) continue; // gaps where paths leave town
      const a1 = (i / 6) * Math.PI * 2 + R(-0.08, 0.08);
      const a2 = a1 + R(0.55, 0.8);
      fences.push({
        x1: town.x + Math.cos(a1) * ring,
        y1: town.y + Math.sin(a1) * ring,
        x2: town.x + Math.cos(a2) * ring,
        y2: town.y + Math.sin(a2) * ring,
      });
    }
  }
  const fieldCount = Math.max(12, 60 - fences.length);
  for (let i = 0; i < fieldCount; i++) {
    const anchor = TOWNS.length && CH(0.7) ? PK(TOWNS) : null;
    const cx = anchor ? anchor.x + R(-1, 1) * anchor.radius * 1.5 : R(200, WORLD_W - 200);
    const cy = anchor ? anchor.y + R(-1, 1) * anchor.radius * 1.5 : R(200, WORLD_H - 200);
    const w = R(120, 230);
    const h = R(90, 170);
    if (isWater(cx, cy) || distanceToRoads(cx, cy) < 70) continue;
    fences.push({ x1: cx - w / 2, y1: cy - h / 2, x2: cx + w / 2, y2: cy - h / 2 });
    fences.push({ x1: cx + w / 2, y1: cy - h / 2, x2: cx + w / 2, y2: cy + h / 2 });
    if (CH(0.6)) fences.push({ x1: cx + w / 2, y1: cy + h / 2, x2: cx - w / 2, y2: cy + h / 2 });
  }

  const lanterns = [];
  for (const road of ROADS) {
    let travelled = 0;
    let nextAt = 130;
    let side = 1;
    for (let i = 0; i < road.length - 1; i++) {
      const a = road[i];
      const b = road[i + 1];
      const segLen = dist(a.x, a.y, b.x, b.y);
      while (travelled + segLen >= nextAt) {
        const t = segLen === 0 ? 0 : (nextAt - travelled) / segLen;
        const px = lerp(a.x, b.x, t);
        const py = lerp(a.y, b.y, t);
        const nx = segLen === 0 ? 0 : (-(b.y - a.y) / segLen) * side;
        const ny = segLen === 0 ? 0 : ((b.x - a.x) / segLen) * side;
        const x = px + nx * 44;
        const y = py + ny * 44;
        if (!isWater(x, y) || isBridge(px, py)) lanterns.push({ x, y });
        side = -side;
        nextAt += 260;
      }
      travelled += segLen;
    }
  }
  for (const town of TOWNS) {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + 0.26;
      lanterns.push({
        x: town.x + Math.cos(angle) * 70,
        y: town.y + Math.sin(angle) * 70,
      });
    }
  }

  const shards = [];
  function shardSpot(index) {
    const mode = index % 4;
    if (mode === 0 && LANDMARKS.length) {
      const mark = LANDMARKS[index % LANDMARKS.length];
      const angle = R(0, Math.PI * 2);
      const ring = R(96, 180);
      return { x: mark.x + Math.cos(angle) * ring, y: mark.y + Math.sin(angle) * ring };
    }
    if (mode === 1 && BEACONS.length) {
      const beacon = BEACONS[index % BEACONS.length];
      const angle = R(0, Math.PI * 2);
      const ring = R(80, 170);
      return { x: beacon.x + Math.cos(angle) * ring, y: beacon.y + Math.sin(angle) * ring };
    }
    if (mode === 2 && ROADS.length) {
      const road = PK(ROADS);
      const point = PK(road);
      const angle = R(0, Math.PI * 2);
      const ring = R(76, 150);
      return { x: point.x + Math.cos(angle) * ring, y: point.y + Math.sin(angle) * ring };
    }
    const region = PK(REGIONS);
    return {
      x: region.x + region.w * R(0.25, 0.75),
      y: region.y + region.h * R(0.25, 0.75),
    };
  }
  for (let id = 0; id < SHARD_COUNT; id++) {
    let placed = null;
    for (let attempt = 0; attempt < 60 && !placed; attempt++) {
      const point = attempt < 40 ? shardSpot(id + attempt) : randomPoint(70);
      if (point.x < 60 || point.y < 60) continue;
      if (point.x > WORLD_W - 60 || point.y > WORLD_H - 60) continue;
      if (isWater(point.x, point.y)) continue;
      if (distanceToRoads(point.x, point.y) < 42) continue;
      let inTownHeart = false;
      for (const town of TOWNS) {
        if (dist(point.x, point.y, town.x, town.y) < town.radius * 0.55) inTownHeart = true;
      }
      if (inTownHeart) continue;
      placed = point;
    }
    if (!placed) placed = randomPoint(120);
    shards.push({ id, x: placed.x, y: placed.y, taken: false });
  }

  const brambleRegions = regionsMatching(['marsh', 'salt', 'coast', 'shore', 'ruin', 'ash']);
  const brambles = [];
  for (let attempt = 0; attempt < 6000 && brambles.length < 26; attempt++) {
    const point = brambleRegions.length && CH(0.82)
      ? pointInRegion(PK(brambleRegions))
      : randomPoint(90);
    if (!clearSpot(point.x, point.y, { road: 64, townFactor: 0.9, landmark: 96 })) continue;
    brambles.push({ x: point.x, y: point.y, r: R(34, 54), seed: RI(0, 1000000000) });
  }

  const colliders = [];
  for (const house of houses) {
    colliders.push({ x: house.x, y: house.y, r: Math.max(house.w, house.h) * 0.42 });
  }
  for (const tree of trees) {
    colliders.push({ x: tree.x, y: tree.y, r: tree.r * 0.45 });
  }
  for (const well of wells) {
    colliders.push({ x: well.x, y: well.y, r: 26 });
  }
  const landmarkRadius = {
    lighthouse: 42, windmill: 46, watchtower: 44, waterfall: 58,
    cathedral: 70, aqueduct: 60, belltower: 40, sawmill: 56, shrine: 48,
    stones: 16, crater: 34, saltpans: 0,
  };
  for (const mark of LANDMARKS) {
    const r = landmarkRadius[mark.kind] !== undefined ? landmarkRadius[mark.kind] : 48;
    if (r > 0) colliders.push({ x: mark.x, y: mark.y, r });
  }

  return {
    decor, trees, rocks, flowers, houses, stalls, wells,
    fences, lanterns, colliders, shards, brambles,
  };
}
