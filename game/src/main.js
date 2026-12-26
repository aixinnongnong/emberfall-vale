// Emberfall Vale — main loop and game state.
// A top-down open world: six regions, five towns, twelve landmarks and an
// eight-quest chain about relighting the lantern roads of a drowned kingdom.
// This module owns the shared state object G, the state machine
// (title / play / map / pause / win), camera, day-night clock, weather,

import { WORLD_W, WORLD_H, DAY_LENGTH_SECONDS, clamp, dist } from './config.js';
import { REGIONS, TOWNS, LANDMARKS, regionAt } from './world-data.js';
import { buildWorld } from './terrain.js';
import { drawWorld } from './render-world.js';
import { drawActors, drawNightAndWeather } from './render-actors.js';
import { createPlayer, createHorse, updatePlayer, updateHorse, tryToggleMount } from './player.js';
import { createNpcs, updateNpcs, nearestNpc, talkTo } from './npc.js';
import {
  createQuestState, currentQuest, objectivePoint, startQuest,
  updateQuests, questPrompt, interactQuest, drawQuestMarkers,
} from './quests.js';
import {
  drawHud, drawMapScreen, drawTitle, drawPause, drawWin,
} from './ui.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const loadingNote = document.getElementById('loading');
if (loadingNote) loadingNote.remove();

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot');

const G = {
  canvas,
  ctx,
  w: window.innerWidth,
  h: window.innerHeight,
  seed,
  shot,
  time: 0,
  dt: 0,
  state: 'title',
  world: buildWorld(seed),
  player: createPlayer(),
  horse: createHorse(),
  npcs: createNpcs(seed),
  quests: createQuestState(),
  coins: 12,
  shardsCollected: 0,
  shardTotal: 40,
  beaconLit: new Set(),
  discovered: new Set(),
  followerId: null,
  questNpcId: null,
  objective: null,
  prompt: null,
  dialogue: null,
  toasts: [],
  particles: [],
  camera: { x: 0, y: 0 },
  timeOfDay: 0.34, // morning
  weather: 'clear',
  region: null,
  regionBanner: null,
  showQuestLog: false,
  brambleToastAt: -99,
  startedAt: 0,
  finishedAt: 0,
  audio: createAudio(),
  input: createInput(canvas),
};

G.pushToast = (text) => {
  G.toasts.push({ text, t: 0 });
  if (G.toasts.length > 4) G.toasts.shift();
  if (statusLine) statusLine.textContent = text;
};
G.playSound = (kind) => G.audio.play(kind);
G.onQuestComplete = (quest) => {
  G.playSound('quest');
  G.pushToast(`Quest complete: ${quest.title}  (+${quest.reward} coins)`);
};
G.onWin = () => {
  G.state = 'win';
  G.finishedAt = G.time;
  G.playSound('win');
};

startQuest(G);
G.region = regionAt(G.player.x, G.player.y);

function stageShot(name) {
  G.state = 'play';
  G.time = 12.5;
  if (name === 'cover') {
    G.player.x = 2400; G.player.y = 2120;
    G.horse.x = 2400; G.horse.y = 2120;
    G.player.mounted = true;
    G.horse.mounted = true;
    G.player.dir = -0.6;
    G.horse.dir = -0.6;
    G.discovered.add('town:lanternford');
    G.timeOfDay = 0.42;
    G.coins = 42;
    G.shardsCollected = 3;
    G.discovered.add('windmill');
    G.pushToast('Quest: Oil for the Windmill — follow the golden route');
  } else if (name === 'town') {
    G.player.x = 2150; G.player.y = 2170;
    G.horse.x = 1960; G.horse.y = 2240;
    G.timeOfDay = 0.46;
    G.coins = 58;
    G.shardsCollected = 5;
    G.discovered.add('town:lanternford');
    const plazaSpots = {
      maren: [2060, 1990], bram: [2270, 2000], odile: [2150, 1940], fenn: [2240, 2110],
    };
    for (const npc of G.npcs) {
      const spot = plazaSpots[npc.id];
      if (spot) { npc.x = spot[0]; npc.y = spot[1]; npc.home = { x: spot[0], y: spot[1] }; }
    }
    G.pushToast('Lanternford — market day on the lantern road');
  } else if (name === 'map') {
    G.player.x = 2380; G.player.y = 1960;
    G.timeOfDay = 0.42;
    G.coins = 42;
    G.shardsCollected = 3;
    for (const lm of LANDMARKS) G.discovered.add(lm.id);
    G.state = 'map';
  } else if (name === 'night') {
    G.player.x = 520; G.player.y = 1620;
    G.horse.x = 610; G.horse.y = 1670;
    G.timeOfDay = 0.92;
    G.weather = 'rain';
    G.beaconLit.add('beacon-gullspire');
    G.quests.index = 2;
    startQuest(G);
    G.coins = 96;
    G.shardsCollected = 11;
    G.discovered.add('gullspire');
    G.pushToast('Gullspire burns again — the coast road is lit');
  }
  G.region = regionAt(G.player.x, G.player.y);
  G.regionBanner = null;
  G.objective = objectivePoint(G);
  snapCamera();
}

function snapCamera() {
  G.camera.x = clamp(G.player.x - G.w / 2, 0, Math.max(0, WORLD_W - G.w));
  G.camera.y = clamp(G.player.y - G.h / 2, 0, Math.max(0, WORLD_H - G.h));
}

if (shot) stageShot(shot);
else snapCamera();

function resize() {
  G.w = window.innerWidth;
  G.h = window.innerHeight;
  canvas.width = G.w;
  canvas.height = G.h;
}
window.addEventListener('resize', resize);
resize();
snapCamera();

function beginPlay() {
  G.state = 'play';
  G.startedAt = G.time;
  G.audio.unlock();
  G.playSound('click');
  G.regionBanner = { name: G.region.name, desc: G.region.desc, t: 0 };
  G.pushToast('WASD to walk · E to talk / mount · M for the map');
}

function handleKeys() {
  const input = G.input;
  if (G.state === 'title') {
    if (input.consumePressed('Enter') || input.consumePressed('Space') || input.mouse.clicked) beginPlay();
    return;
  }
  if (G.state === 'win') {
    if (input.consumePressed('KeyR')) window.location.reload();
    return;
  }
  if (input.consumePressed('KeyM') || input.consumePressed('Tab')) {
    G.state = G.state === 'map' ? 'play' : 'map';
    G.playSound('click');
    return;
  }
  if (input.consumePressed('Escape') || input.consumePressed('KeyP')) {
    if (G.state === 'map') G.state = 'play';
    else G.state = G.state === 'pause' ? 'play' : 'pause';
    return;
  }
  if (G.state !== 'play') return;
  if (input.consumePressed('KeyQ') || input.consumePressed('KeyJ')) {
    G.showQuestLog = !G.showQuestLog;
  }
  if (input.consumePressed('KeyN')) G.audio.toggleMute();
  if (input.consumePressed('KeyE') || input.consumePressed('Space')) interact();
  if (input.mouse.clicked) {
    G.audio.unlock();
    G.clickTarget = {
      x: input.mouse.x + G.camera.x,
      y: input.mouse.y + G.camera.y,
    };
  }
}

function interact() {
  G.audio.unlock();
  if (interactQuest(G)) return;
  const npc = nearestNpc(G, 110);
  if (npc && !G.player.mounted) {
    const line = talkTo(npc, G);
    G.dialogue = { name: `${npc.name} · ${npc.role}`, line, t: 0, npc };
    G.playSound('talk');
    return;
  }
  const mountResult = tryToggleMount(G);
  if (mountResult === 'mounted') {
    G.pushToast('Mounted — hold Shift to gallop, E to dismount');
    G.playSound('mount');
  } else if (mountResult === 'dismounted') {
    G.pushToast('Dismounted');
    G.playSound('mount');
  }
}

function currentPrompt() {
  const questText = questPrompt(G);
  if (questText) return questText;
  if (G.player.mounted) return 'E — Dismount';
  const npc = nearestNpc(G, 110);
  if (npc) return `E — Talk to ${npc.name}`;
  if (G.horse.near) return 'E — Mount your horse';
  return null;
}

function update(dt) {
  G.time += dt;
  handleKeys();

  for (const toast of G.toasts) toast.t += dt;
  G.toasts = G.toasts.filter((toast) => toast.t < 4.2);
  if (G.dialogue) {
    G.dialogue.t += dt;
    if (G.dialogue.t > 5) G.dialogue = null;
  }
  if (G.regionBanner) {
    G.regionBanner.t += dt;
    if (G.regionBanner.t > 3.4) G.regionBanner = null;
  }
  updateParticles(dt);

  if (G.state !== 'play') {
    G.input.endFrame();
    return;
  }

  if (!shot) G.timeOfDay = (G.timeOfDay + dt / DAY_LENGTH_SECONDS) % 1;
  const here = regionAt(G.player.x, G.player.y);
  G.weather = (here.id === 'saltmarsh' || (here.id === 'drowned-coast' && G.timeOfDay > 0.8))
    ? 'rain' : 'clear';
  if (shot === 'night') G.weather = 'rain';

  if (here !== G.region) {
    G.region = here;
    G.regionBanner = { name: here.name, desc: here.desc, t: 0 };
    G.playSound('discover');
  }

  const input = G.input;
  const synthetic = [];
  if (G.clickTarget && input.axis().x === 0 && input.axis().y === 0) {
    const dx = G.clickTarget.x - G.player.x;
    const dy = G.clickTarget.y - G.player.y;
    if (Math.hypot(dx, dy) < 24) G.clickTarget = null;
    else {
      if (dx > 18) synthetic.push('KeyD');
      if (dx < -18) synthetic.push('KeyA');
      if (dy > 18) synthetic.push('KeyS');
      if (dy < -18) synthetic.push('KeyW');
    }
  } else if (input.axis().x !== 0 || input.axis().y !== 0) {
    G.clickTarget = null;
  }
  for (const code of synthetic) input.keys.add(code);
  updatePlayer(G, dt, input);
  for (const code of synthetic) input.keys.delete(code);
  updateHorse(G, dt);
  updateNpcs(G, dt);
  updateQuests(G, dt);
  collectShards();
  discoverLandmarks();

  const quest = currentQuest(G);
  G.questNpcId = quest && quest.npcId && G.quests.stage === 'go' ? quest.npcId : null;
  G.objective = objectivePoint(G);
  G.prompt = currentPrompt();

  const lookX = G.player.x + (G.player.vx || 0) * 0.35;
  const lookY = G.player.y + (G.player.vy || 0) * 0.35;
  const targetX = clamp(lookX - G.w / 2, 0, Math.max(0, WORLD_W - G.w));
  const targetY = clamp(lookY - G.h / 2, 0, Math.max(0, WORLD_H - G.h));
  const ease = 1 - Math.pow(0.0015, dt);
  G.camera.x += (targetX - G.camera.x) * ease;
  G.camera.y += (targetY - G.camera.y) * ease;

  input.endFrame();
}

function updateParticles(dt) {
  for (const p of G.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  if (G.particles.length > 400) G.particles.splice(0, G.particles.length - 400);
}

function collectShards() {
  for (const shard of G.world.shards) {
    if (shard.taken) continue;
    if (dist(G.player.x, G.player.y, shard.x, shard.y) < 46) {
      shard.taken = true;
      G.shardsCollected += 1;
      G.coins += 5;
      G.playSound('shard');
      G.pushToast(`Ember shard ${G.shardsCollected}/${G.shardTotal}  (+5 coins)`);
      for (let i = 0; i < 10; i += 1) {
        G.particles.push({
          x: shard.x, y: shard.y,
          vx: Math.cos(i) * 60, vy: Math.sin(i) * 60 - 30,
          life: 0.6, maxLife: 0.6, r: 3, color: '#ffb347', kind: 'spark',
        });
      }
    }
  }
}

function discoverLandmarks() {
  for (const landmark of LANDMARKS) {
    if (G.discovered.has(landmark.id)) continue;
    if (dist(G.player.x, G.player.y, landmark.x, landmark.y) < 300) {
      G.discovered.add(landmark.id);
      G.playSound('discover');
      G.pushToast(`Landmark discovered: ${landmark.name} (${G.discovered.size}/${LANDMARKS.length})`);
    }
  }
  for (const town of TOWNS) {
    const key = `town:${town.id}`;
    if (!G.discovered.has(key) && dist(G.player.x, G.player.y, town.x, town.y) < town.radius) {
      G.discovered.add(key);
      G.pushToast(`${town.name} — ${town.desc}`);
    }
  }
}

function draw() {
  ctx.save();
  drawWorld(ctx, G);
  drawQuestMarkers(ctx, G);
  drawActors(ctx, G);
  if (G.clickTarget && G.state === 'play') {
    const sx = G.clickTarget.x - G.camera.x;
    const sy = G.clickTarget.y - G.camera.y;
    ctx.strokeStyle = 'rgba(255,209,102,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 10 + Math.sin(G.time * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawNightAndWeather(ctx, G);
  ctx.restore();

  if (G.state === 'title') {
    drawTitle(ctx, G);
  } else if (G.state === 'map') {
    drawMapScreen(ctx, G);
  } else {
    drawHud(ctx, G);
    if (G.state === 'pause') drawPause(ctx, G);
    if (G.state === 'win') drawWin(ctx, G);
  }
}

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  G.dt = dt;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = {
  G,
  state: () => ({
    mode: G.state,
    x: Math.round(G.player.x),
    y: Math.round(G.player.y),
    mounted: G.player.mounted,
    swimming: G.player.swimming,
    health: Math.round(G.player.health),
    coins: G.coins,
    shards: G.shardsCollected,
    questIndex: G.quests.index,
    questStage: G.quests.stage,
    questTitle: currentQuest(G)?.title || null,
    objective: G.objective,
    region: G.region?.name,
    discovered: [...G.discovered],
    beaconLit: [...G.beaconLit],
    prompt: G.prompt,
    dialogue: G.dialogue ? { name: G.dialogue.name, line: G.dialogue.line } : null,
    npcCount: G.npcs.length,
    regionCount: REGIONS.length,
    townCount: TOWNS.length,
    landmarkCount: LANDMARKS.length,
  }),
  teleport: (x, y) => { G.player.x = x; G.player.y = y; snapCamera(); },
  interact,
  beginPlay,
  setTimeOfDay: (value) => { G.timeOfDay = value; },
};
