// Emberfall Vale — drawing the living things: horse, villagers, the
// player, their speech, and the light (or rain) they stand in.
// Screen space throughout: world positions have the camera's top-left
// corner subtracted here, so callers pass an untransformed context.

import { clamp, dist } from './config.js';

const SKIN = '#e8b98d'; const INK = 'rgba(24, 18, 28, 0.85)';

function hashString(text) {
  let h = 2166136261; const s = String(text || '');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
function sx(G, x) { return x - G.camera.x; } function sy(G, y) { return y - G.camera.y; }
function onScreen(G, x, y, margin) {
  const px = sx(G, x); const py = sy(G, y);
  return px > -margin && py > -margin && px < G.w + margin && py < G.h + margin;
}
function ell(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}
function circ(ctx, x, y, r, color) { ell(ctx, x, y, r, r, color); }
function arc(ctx, x, y, r, a0, a1, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.fill();
}
function seg(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function box(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
function shadow(ctx, x, y, rx, ry) { ell(ctx, x, y, rx, ry, 'rgba(20, 24, 18, 0.30)'); }
function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr); ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr); ctx.arcTo(x, y, x + w, y, rr); ctx.closePath();
}
function rrFill(ctx, x, y, w, h, r, color) {
  roundRectPath(ctx, x, y, w, h, r); ctx.fillStyle = color; ctx.fill();
}
function plaque(ctx, cx, y, text, font, fg) {
  ctx.font = font; const w = ctx.measureText(text).width + 14;
  rrFill(ctx, cx - w / 2, y - 11, w, 19, 6, 'rgba(26, 20, 30, 0.72)');
  ctx.strokeStyle = 'rgba(255, 226, 170, 0.35)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = fg || '#f6ead2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y - 1);
}
function heart(ctx, x, y, size, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y + size * 0.85);
  ctx.bezierCurveTo(x - size * 1.25, y, x - size * 0.7, y - size, x, y - size * 0.3);
  ctx.bezierCurveTo(x + size * 0.7, y - size, x + size * 1.25, y, x, y + size * 0.85);
  ctx.fill();
}

function drawParticles(ctx, G) {
  for (const p of G.particles || []) {
    if (!onScreen(G, p.x, p.y, 60)) continue;
    const t = clamp(p.life / Math.max(0.01, p.maxLife), 0, 1);
    const x = sx(G, p.x); const y = sy(G, p.y);
    ctx.save(); ctx.globalAlpha = (1 - t) * 0.85;
    if (p.kind === 'splash') {
      const r = p.r + t * 13;
      ctx.strokeStyle = p.color; ctx.lineWidth = 1.6; ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    } else circ(ctx, x, y, p.r * (p.kind === 'dust' ? 0.7 + t * 0.9 : 1), p.color);
    ctx.restore();
  }
}

function drawHorse(ctx, G) {
  const horse = G.horse;
  if (!horse || !onScreen(G, horse.x, horse.y, 110)) return;
  const x = sx(G, horse.x); const y = sy(G, horse.y);
  const face = Math.cos(horse.dir) < 0 ? -1 : 1;
  const moving = horse.moving || (horse.mounted && G.player && G.player.moving);
  const gait = moving ? Math.sin(G.time * 11) : 0;
  const bob = moving ? Math.abs(gait) * 2.4 : Math.sin(G.time * 1.6) * 0.7;
  shadow(ctx, x, y + 20, 40, 10);
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(face, 1);
  for (const [lx, swing] of [[-24, gait], [-15, -gait], [20, -gait], [29, gait]]) {
    seg(ctx, lx, 6, lx + swing * 11, 22 - Math.max(0, swing) * 4, '#5d3d26', 6);
  }
  ctx.strokeStyle = '#3c2817'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-34, -12);
  ctx.quadraticCurveTo(-48, 2 + gait * 3, -44, 20); ctx.stroke();
  ell(ctx, 0, -6, 38, 19, '#7c5230'); // body
  ell(ctx, -4, -13, 27, 9, 'rgba(255, 220, 180, 0.20)'); // sunlit back
  const graze = horse.grazing && !horse.mounted ? 17 : 0;
  seg(ctx, 26, -12, 45, -30 + graze, '#7c5230', 17);
  ctx.save(); ctx.translate(52, -33 + graze); ctx.rotate(0.5 + graze * 0.02);
  ell(ctx, 0, 0, 15, 8, '#86603a');
  ctx.fillStyle = '#4a2f1c'; ctx.beginPath(); // ear
  ctx.moveTo(-8, -6); ctx.lineTo(-4, -15); ctx.lineTo(0, -6); ctx.closePath(); ctx.fill();
  circ(ctx, 2, -2, 1.9, INK); circ(ctx, 12, 2, 1.6, INK); // eye, nostril
  ctx.restore();
  ctx.strokeStyle = '#3c2817'; ctx.lineWidth = 6; ctx.beginPath(); // mane
  ctx.moveTo(20, -24);
  ctx.quadraticCurveTo(34, -38 + graze * 0.7, 46, -40 + graze); ctx.stroke();
  rrFill(ctx, -15, -22, 30, 17, 4, '#9c3d34'); rrFill(ctx, -11, -27, 23, 10, 4, '#5a3a20');
  seg(ctx, 2, -16, 2, 8, 'rgba(40, 24, 12, 0.8)', 2);
  ctx.restore();
}

function cloakPath(ctx, hemY) {
  ctx.beginPath(); ctx.moveTo(-13, hemY);
  ctx.quadraticCurveTo(-15, -8, -7, -18); ctx.lineTo(7, -18);
  ctx.quadraticCurveTo(15, -8, 13, hemY);
  ctx.quadraticCurveTo(0, hemY + 4, -13, hemY); ctx.closePath();
}

function drawNpc(ctx, G, npc) {
  if (!onScreen(G, npc.x, npc.y, 90)) return;
  const x = sx(G, npc.x); const y = sy(G, npc.y);
  const face = Math.cos(npc.dir) < 0 ? -1 : 1;
  const walking = npc.moving || npc.state === 'walk';
  const phase = G.time * 8 + npc.x * 0.05;
  const bob = walking ? Math.abs(Math.sin(phase)) * 2.2 : 0;
  const variant = Math.floor(hashString(npc.id) * 4) % 4;
  const color = npc.color || '#6b7a8d';
  shadow(ctx, x, y + 17, 16, 6);
  ctx.save(); ctx.translate(x, y - bob);
  ctx.fillStyle = color; cloakPath(ctx, 17); ctx.fill(); // bell of cloak
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)'; ctx.beginPath(); // shaded side
  ctx.moveTo(0, -18); ctx.lineTo(7, -18);
  ctx.quadraticCurveTo(15, -8, 13, 17); ctx.quadraticCurveTo(6, 19, 0, 19);
  ctx.closePath(); ctx.fill();
  box(ctx, -10, 2, 20, 3.4, 'rgba(46, 32, 20, 0.85)'); // belt
  const swing = walking ? Math.sin(phase) * 5 : 0;
  seg(ctx, -9, -10, -14, 4 + swing, color, 5.5); seg(ctx, 9, -10, 14, 4 - swing, color, 5.5);
  circ(ctx, face * 1.5, -25, 8.6, SKIN); circ(ctx, face * 4.6, -25, 1.3, INK);
  if (variant === 0) { // hood
    ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.beginPath();
    ctx.arc(0, -26, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  } else if (variant === 1) { // wide-brim hat
    ell(ctx, 0, -31, 14, 4.2, '#8a6b3f');
    ctx.fillStyle = '#8a6b3f'; ctx.beginPath();
    ctx.ellipse(0, -34, 8, 5.5, 0, Math.PI, Math.PI * 2); ctx.fill();
  } else if (variant === 2) { // flat cap
    ctx.fillStyle = '#4c4438'; ctx.beginPath();
    ctx.ellipse(face * 1.5, -32, 9.5, 4.6, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(face > 0 ? 4 : -14, -32, 10, 2.6);
  } else { // hair bun and scarf
    circ(ctx, -face * 3, -35, 4.6, '#43301f');
    arc(ctx, 0, -29, 8.8, Math.PI, Math.PI * 2, '#43301f');
    box(ctx, -7, -18, 14, 4, '#c8b280');
  }
  ctx.restore();
  if (G.questNpcId && npc.id === G.questNpcId) {
    const my = y - 56 + Math.sin(G.time * 3.4) * 3;
    circ(ctx, x, my, 10, '#f2b63c');
    ctx.strokeStyle = 'rgba(90, 55, 8, 0.9)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, my, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#4a2c05'; ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x, my + 0.5);
  } else if (G.followerId && npc.id === G.followerId) {
    heart(ctx, x, y - 52 + Math.sin(G.time * 2.6) * 2, 6.5, '#e56b7f');
  }
  if (G.player && dist(npc.x, npc.y, G.player.x, G.player.y) < 260) {
    plaque(ctx, x, y - 42, npc.name, '600 12px Georgia, serif');
  }
}

function drawLantern(ctx, x, y, G) {
  const flicker = 0.9 + Math.sin(G.time * 9 + x * 0.1) * 0.07 + Math.sin(G.time * 23) * 0.03;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 46 * flicker);
  glow.addColorStop(0, 'rgba(255, 196, 92, 0.55)'); glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
  circ(ctx, x, y, 46, glow);
  seg(ctx, x, y - 9, x, y - 5, '#3a2c1c', 1.8);
  rrFill(ctx, x - 5, y - 5, 10, 12, 2, '#2e2418'); rrFill(ctx, x - 3.2, y - 3, 6.4, 8, 1.6, '#ffd98a');
}

function drawPlayer(ctx, G) {
  const p = G.player;
  if (!p || !onScreen(G, p.x, p.y, 110)) return;
  const x = sx(G, p.x); const y = sy(G, p.y);
  const face = p.facing || (Math.cos(p.dir) < 0 ? -1 : 1);
  if (p.swimming) {
    for (let i = 0; i < 3; i++) {
      const phase = (G.time * 0.55 + i / 3) % 1; const r = 13 + phase * 24;
      ctx.strokeStyle = 'rgba(210, 240, 248,' + ((1 - phase) * 0.55).toFixed(3) + ')';
      ctx.lineWidth = 1.8; ctx.beginPath();
      ctx.ellipse(x, y + 4, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const bob = Math.sin(G.time * 2.4) * 1.6;
    circ(ctx, x, y - 4 + bob, 9, SKIN);
    arc(ctx, x, y - 7 + bob, 9, Math.PI * 1.02, Math.PI * 1.98, '#2e4a4a'); // wet hair
    circ(ctx, x + face * 3.6, y - 4 + bob, 1.4, INK);
    return;
  }
  const seated = p.mounted;
  const bob = !p.moving ? 0 : Math.abs(Math.sin(G.time * (seated ? 11 : p.sprint ? 12 : 9))) * 2.6;
  const baseY = seated ? y - 34 : y;
  if (!seated) shadow(ctx, x, y + 18, 16, 6);
  ctx.save(); ctx.translate(x, baseY - bob);
  const flutter = Math.sin(G.time * 7) * 3; const scarfLen = seated || p.sprint ? 30 : 19;
  ctx.strokeStyle = '#d97b4f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-face * 4, -19);
  ctx.quadraticCurveTo(-face * scarfLen * 0.6, -17 + flutter, -face * scarfLen, -11 - flutter);
  ctx.stroke();
  if (seated) { // legs down the horse's flanks, boots in stirrups
    seg(ctx, -6, 8, -15, 27, '#274b4b', 6.5); seg(ctx, 6, 8, 15, 27, '#274b4b', 6.5);
    ell(ctx, -16, 29, 5, 3.4, '#3d2b18'); ell(ctx, 16, 29, 5, 3.4, '#3d2b18');
  }
  ctx.fillStyle = '#1f6f6b'; cloakPath(ctx, seated ? 13 : 18); ctx.fill();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2; ctx.beginPath(); // clasp cord
  ctx.moveTo(-6, -15); ctx.quadraticCurveTo(0, -9, 6, -15); ctx.stroke();
  box(ctx, -10, 1, 20, 3.6, 'rgba(46, 32, 20, 0.9)');
  const swing = p.moving && !seated ? Math.sin(G.time * 9) * 5 : 0;
  seg(ctx, -face * 9, -10, -face * 14, 4 - swing, '#1a5c58', 5.5);
  seg(ctx, face * 9, -10, face * 17, 1, '#1a5c58', 5.5); // lantern arm
  circ(ctx, face * 1.5, -25, 8.8, SKIN);
  arc(ctx, face * 0.5, -28.5, 8.8, Math.PI * 0.98, Math.PI * 2.02, '#31413c');
  circ(ctx, face * 4.8, -25, 1.4, INK);
  ctx.restore();
  drawLantern(ctx, x + face * 19, baseY - bob + 8, G);
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = []; let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function drawSpeechBubble(ctx, G) {
  const dialogue = G.dialogue;
  if (!dialogue || !dialogue.npc || !dialogue.line) return;
  const npc = dialogue.npc;
  if (!onScreen(G, npc.x, npc.y, 160)) return;
  ctx.font = '14px Georgia, serif';
  const lines = wrapText(ctx, dialogue.line, 205);
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width), 60) + 26;
  const h = lines.length * 18 + 30;
  const cx = clamp(sx(G, npc.x), w / 2 + 8, G.w - w / 2 - 8);
  const bottom = sy(G, npc.y) - 62; const top = Math.max(8, bottom - h);
  rrFill(ctx, cx - w / 2, top, w, h, 10, 'rgba(252, 246, 231, 0.96)');
  ctx.strokeStyle = 'rgba(96, 70, 40, 0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath(); // tail down to the speaker
  ctx.moveTo(cx - 7, top + h - 1); ctx.lineTo(sx(G, npc.x), bottom + 12);
  ctx.lineTo(cx + 7, top + h - 1); ctx.closePath();
  ctx.fillStyle = 'rgba(252, 246, 231, 0.96)'; ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8a5a24'; ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText(String(npc.name || '').toUpperCase(), cx - w / 2 + 13, top + 17);
  ctx.fillStyle = '#2c2118'; ctx.font = '14px Georgia, serif';
  lines.forEach((line, i) => ctx.fillText(line, cx - w / 2 + 13, top + 36 + i * 18));
}

export function drawActors(ctx, G) {
  drawParticles(ctx, G);
  const entries = [];
  if (G.horse) entries.push({ y: G.horse.y - 1, kind: 'horse' });
  for (const npc of G.npcs || []) entries.push({ y: npc.y, kind: 'npc', obj: npc });
  if (G.player) entries.push({ y: G.player.y, kind: 'player' });
  entries.sort((a, b) => a.y - b.y);
  for (const entry of entries) {
    if (entry.kind === 'horse') drawHorse(ctx, G);
    else if (entry.kind === 'npc') drawNpc(ctx, G, entry.obj);
    else drawPlayer(ctx, G);
  }
  drawSpeechBubble(ctx, G);
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t);
}
function darknessAt(timeOfDay) {
  const t = ((timeOfDay % 1) + 1) % 1;
  if (t < 0.18 || t > 0.86) return 1;
  if (t < 0.32) return 1 - smoothstep(0.18, 0.32, t);
  if (t > 0.72) return smoothstep(0.72, 0.86, t);
  return 0;
}
function glowAt(ctx, G, wx, wy, radius, strength) {
  if (!onScreen(G, wx, wy, radius)) return;
  const x = sx(G, wx); const y = sy(G, wy);
  const grad = ctx.createRadialGradient(x, y, 4, x, y, radius);
  grad.addColorStop(0, 'rgba(255, 205, 110,' + (0.5 * strength).toFixed(3) + ')');
  grad.addColorStop(0.55, 'rgba(255, 170, 80,' + (0.18 * strength).toFixed(3) + ')');
  grad.addColorStop(1, 'rgba(255, 150, 60, 0)'); circ(ctx, x, y, radius, grad);
}
function beaconPositions(G) {
  const out = []; if (!G.beaconLit) return out;
  const known = [].concat((G.world && G.world.beacons) || [], (G.world && G.world.lanterns) || []);
  for (const entry of G.beaconLit) {
    if (entry && typeof entry.x === 'number' && typeof entry.y === 'number') out.push(entry);
    else { const found = known.find((k) => k && k.id === entry); if (found) out.push(found); }
  }
  return out;
}
function drawRain(ctx, G) {
  box(ctx, 0, 0, G.w, G.h, 'rgba(70, 84, 102, 0.16)');
  ctx.strokeStyle = 'rgba(190, 214, 235, 0.5)'; ctx.lineWidth = 1.3; ctx.beginPath();
  for (let i = 0; i < 150; i++) {
    const speed = 560 + (i % 7) * 45;
    const x = ((i * 197.31 + G.time * 150) % (G.w + 90)) - 45;
    const y = ((i * 149.77 + G.time * speed) % (G.h + 70)) - 35;
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
  }
  ctx.stroke();
  for (let i = 0; i < 38; i++) { // rings where drops land
    const phase = (G.time * 1.5 + i * 0.371) % 1; const r = 2 + phase * 9;
    ctx.strokeStyle = 'rgba(200, 226, 242,' + ((1 - phase) * 0.32).toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse((i * 263.7) % G.w, (i * 181.3) % G.h, r, r * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawNightAndWeather(ctx, G) {
  const dark = darknessAt(G.timeOfDay === undefined ? 0.5 : G.timeOfDay);
  if (dark > 0.01) {
    box(ctx, 0, 0, G.w, G.h, 'rgba(9, 14, 36,' + (dark * 0.62).toFixed(3) + ')');
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const flicker = 0.94 + Math.sin(G.time * 8.3) * 0.06;
    if (G.player && !G.player.swimming) glowAt(ctx, G, G.player.x, G.player.y - 8, 165 * flicker, dark);
    for (const lantern of (G.world && G.world.lanterns) || []) {
      if (lantern) glowAt(ctx, G, lantern.x, lantern.y - 26, 105, dark * 0.9);
    }
    for (const beacon of beaconPositions(G)) glowAt(ctx, G, beacon.x, beacon.y - 30, 210 * flicker, dark);
    if (G.followerId) {
      const follower = (G.npcs || []).find((n) => n.id === G.followerId);
      if (follower) glowAt(ctx, G, follower.x, follower.y - 10, 95, dark * 0.8);
    }
    ctx.restore();
  }
  if (G.weather === 'rain') drawRain(ctx, G);
  const outer = Math.hypot(G.w / 2, G.h / 2);
  const vignette = ctx.createRadialGradient(G.w / 2, G.h / 2, outer * 0.55, G.w / 2, G.h / 2, outer);
  vignette.addColorStop(0, 'rgba(8, 8, 18, 0)');
  vignette.addColorStop(1, 'rgba(8, 8, 18,' + (0.16 + dark * 0.22).toFixed(3) + ')');
  box(ctx, 0, 0, G.w, G.h, vignette);
}
