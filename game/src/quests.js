// Emberfall Vale — quest engine.
// Eight authored quests run in a fixed chain: deliver, beacon, talk,
// gather, deliver, beacon, escort, and the final beacon at the crater.
// This module owns quest state transitions and herb markers only; the
// main loop owns movement, NPC following, dialogue and rendering.

import { INTERACT_RADIUS, dist } from './config.js';
import { QUESTS, BEACONS } from './world-data.js';

const GATHER_RADIUS = 55;
const DELIVER_RADIUS = 85;
const BEACON_RADIUS = 130;
const ESCORT_NPC_RADIUS = 130;
const ESCORT_PLAYER_RADIUS = 260;

function npcById(G, id) {
  if (!id || !Array.isArray(G.npcs)) return null;
  return G.npcs.find((npc) => npc.id === id) || null;
}

function playerNear(G, point, radius) {
  if (!point || !G.player) return false;
  return dist(G.player.x, G.player.y, point.x, point.y) <= radius;
}

function toast(G, text) {
  if (typeof G.pushToast === 'function') G.pushToast(text);
  else if (Array.isArray(G.toasts)) G.toasts.push({ text, t: 0 });
}

function sound(G, name) {
  if (typeof G.playSound === 'function') G.playSound(name);
  else if (G.audio && typeof G.audio.play === 'function') G.audio.play(name);
}

function addToSet(setLike, value) {
  if (!setLike || value == null) return;
  if (typeof setLike.add === 'function') setLike.add(value);
  else if (Array.isArray(setLike) && !setLike.includes(value)) setLike.push(value);
}

export function createQuestState() {
  return {
    index: 0,
    stage: 'go',
    gathered: 0,
    completed: [],
    herbs: [],
  };
}

export function currentQuest(G) {
  if (!G.quests) return null;
  if (G.quests.index < 0 || G.quests.index >= QUESTS.length) return null;
  return QUESTS[G.quests.index] || null;
}

export function startQuest(G) {
  const quest = currentQuest(G);
  G.quests.gathered = 0;
  G.quests.herbs = [];
  if (!quest) {
    G.quests.stage = 'finished';
    G.followerId = null;
    return null;
  }
  G.quests.stage = 'go';
  if (quest.type === 'gather' && Array.isArray(quest.gatherPoints)) {
    G.quests.herbs = quest.gatherPoints.map((point) => ({
      x: point.x,
      y: point.y,
      taken: false,
    }));
  }
  return quest;
}

export function objectivePoint(G) {
  const quest = currentQuest(G);
  if (!quest) return null;
  if (quest.type === 'gather') {
    let best = null;
    let bestDist = Infinity;
    for (const herb of G.quests.herbs || []) {
      if (herb.taken) continue;
      const d = dist(G.player.x, G.player.y, herb.x, herb.y);
      if (d < bestDist) {
        bestDist = d;
        best = herb;
      }
    }
    if (best) return { x: best.x, y: best.y, label: 'Moonherb' };
    return quest.target || null;
  }
  if (quest.type === 'escort' && G.quests.stage === 'escort' && quest.escortTo) {
    return quest.escortTo;
  }
  if ((quest.type === 'talk' || quest.type === 'escort') && quest.npcId) {
    const npc = npcById(G, quest.npcId);
    if (npc) return { x: npc.x, y: npc.y, label: quest.target?.label || npc.name || 'Speak' };
  }
  return quest.target || null;
}

export function completeQuest(G) {
  const quest = currentQuest(G);
  if (!quest) return false;
  if (G.quests.completed.includes(quest.id)) return false;
  if (G.quests.stage === 'finished') return false;
  G.quests.completed.push(quest.id);
  G.coins = (G.coins || 0) + (quest.reward || 0);
  G.quests.stage = 'done';
  G.followerId = null;
  if (quest.doneText) toast(G, quest.doneText);
  if (quest.reward) toast(G, `+${quest.reward} coins — ${quest.title} complete`);
  sound(G, 'quest');
  if (typeof G.onQuestComplete === 'function') G.onQuestComplete(quest);
  G.quests.index += 1;
  if (G.quests.index >= QUESTS.length) {
    G.quests.stage = 'finished';
    G.quests.herbs = [];
  } else {
    const next = startQuest(G);
    if (next) toast(G, `New quest: ${next.title}`);
  }
  return true;
}

export function updateQuests(G, dt) {
  const quest = currentQuest(G);
  if (!quest || !G.player) return;
  void dt; // transitions are proximity-based; dt kept for the main loop
  if (quest.type === 'gather') {
    updateGather(G, quest);
    return;
  }
  if (quest.type === 'deliver') {
    if (playerNear(G, quest.target, DELIVER_RADIUS)) {
      toast(G, `Delivered to ${quest.target.label || 'your destination'}.`);
      completeQuest(G);
    }
    return;
  }
  if (quest.type === 'escort' && G.quests.stage === 'escort') {
    updateEscort(G, quest);
  }
}

function updateGather(G, quest) {
  const total = G.quests.herbs.length || 5;
  for (const herb of G.quests.herbs) {
    if (herb.taken) continue;
    if (!playerNear(G, herb, GATHER_RADIUS)) continue;
    herb.taken = true;
    G.quests.gathered += 1;
    sound(G, 'pickup');
    toast(G, `Moonherb gathered (${G.quests.gathered}/${total})`);
    if (G.quests.gathered >= total) {
      completeQuest(G);
      return;
    }
  }
  void quest;
}

function updateEscort(G, quest) {
  if (!quest.escortTo) return;
  const follower = npcById(G, G.followerId || quest.npcId);
  if (!follower) return;
  const npcArrived =
    dist(follower.x, follower.y, quest.escortTo.x, quest.escortTo.y) <= ESCORT_NPC_RADIUS;
  const playerArrived = playerNear(G, quest.escortTo, ESCORT_PLAYER_RADIUS);
  if (npcArrived && playerArrived) {
    toast(G, `You reached ${quest.escortTo.label || 'the destination'} together.`);
    completeQuest(G);
  }
}

function questNpcNear(G, quest) {
  const npc = npcById(G, quest.npcId);
  if (!npc) return null;
  return playerNear(G, npc, INTERACT_RADIUS) ? npc : null;
}

export function questPrompt(G) {
  const quest = currentQuest(G);
  if (!quest || !G.player) return null;
  switch (quest.type) {
    case 'beacon':
      return playerNear(G, quest.target, BEACON_RADIUS) ? 'E — Light the beacon' : null;
    case 'final':
      return playerNear(G, quest.target, BEACON_RADIUS) ? 'E — Light the final beacon' : null;
    case 'talk': {
      const npc = questNpcNear(G, quest);
      if (!npc) return null;
      const who = npc.name ? `Talk to ${npc.name}` : 'Talk to the shepherd';
      return `E — ${who}`;
    }
    case 'escort': {
      if (G.quests.stage === 'escort') return null;
      const npc = questNpcNear(G, quest);
      if (!npc) return null;
      const who = npc.name ? `Escort ${npc.name}` : 'Escort the archivist';
      return `E — ${who}`;
    }
    default:
      return null; // deliver auto-completes; gather is walk-over
  }
}

function nearestBeaconId(point) {
  if (!point || !Array.isArray(BEACONS) || BEACONS.length === 0) return null;
  let best = null;
  let bestDist = Infinity;
  for (const beacon of BEACONS) {
    const d = dist(point.x, point.y, beacon.x, beacon.y);
    if (d < bestDist) {
      bestDist = d;
      best = beacon;
    }
  }
  return best ? best.id : null;
}

export function interactQuest(G) {
  const quest = currentQuest(G);
  if (!quest || !G.player) return false;
  if (!questPrompt(G)) return false;
  switch (quest.type) {
    case 'beacon': {
      addToSet(G.beaconLit, nearestBeaconId(quest.target));
      sound(G, 'beacon');
      completeQuest(G);
      return true;
    }
    case 'final': {
      addToSet(G.beaconLit, nearestBeaconId(quest.target));
      sound(G, 'beacon');
      completeQuest(G);
      if (typeof G.onWin === 'function') G.onWin();
      return true;
    }
    case 'talk': {
      sound(G, 'talk');
      completeQuest(G);
      return true;
    }
    case 'escort': {
      G.quests.stage = 'escort';
      G.followerId = quest.npcId;
      const npc = npcById(G, quest.npcId);
      const who = npc && npc.name ? npc.name : 'The archivist';
      toast(G, `${who} follows you — lead the way to ${quest.escortTo?.label || 'the aqueduct'}.`);
      sound(G, 'talk');
      return true;
    }
    default:
      return false;
  }
}

export function drawQuestMarkers(ctx, G) {
  const quest = currentQuest(G);
  if (!quest || quest.type !== 'gather') return;
  const camX = G.camera ? G.camera.x : 0;
  const camY = G.camera ? G.camera.y : 0;
  const t = G.time || 0;
  const herbs = G.quests.herbs || [];
  for (let i = 0; i < herbs.length; i += 1) {
    const herb = herbs[i];
    if (herb.taken) continue;
    const sx = herb.x - camX;
    const sy = herb.y - camY;
    if (sx < -60 || sy < -60 || sx > G.w + 60 || sy > G.h + 60) continue;
    drawMoonherb(ctx, sx, sy, t + i * 1.7);
  }
}

function drawMoonherb(ctx, x, y, t) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.save();
  const halo = ctx.createRadialGradient(x, y - 6, 2, x, y - 6, 34 + pulse * 10);
  halo.addColorStop(0, 'rgba(190,255,230,0.55)');
  halo.addColorStop(1, 'rgba(190,255,230,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y - 6, 34 + pulse * 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3f7d5a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + 12);
  ctx.quadraticCurveTo(x + 3, y + 2, x, y - 8);
  ctx.stroke();
  ctx.fillStyle = '#4c9a6c';
  ctx.beginPath();
  ctx.ellipse(x - 9, y + 6, 9, 4, -0.6, 0, Math.PI * 2);
  ctx.ellipse(x + 9, y + 8, 9, 4, 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8f6ee';
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + Math.sin(t * 2) * 0.08;
    const px = x + Math.cos(a) * 8;
    const py = y - 12 + Math.sin(a) * 8;
    ctx.beginPath();
    ctx.ellipse(px, py, 7, 4, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f2b84b';
  ctx.beginPath();
  ctx.arc(x, y - 12, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(220,255,240,${0.35 + pulse * 0.5})`;
  ctx.beginPath();
  ctx.arc(x + Math.sin(t * 2.4) * 10, y - 30 - pulse * 6, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
