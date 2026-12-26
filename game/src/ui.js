// Emberfall Vale — canvas UI: HUD, minimap, map screen, title/pause/win.
// Dark plaques with an amber/teal palette; Georgia for display titles,
// a clean sans for HUD text. Everything is drawn in screen space except
// the shared world-map renderer, which projects world coordinates.

import { WORLD_W, WORLD_H, clamp, dist } from './config.js';
import { REGIONS, TOWNS, LANDMARKS, ROADS, RIVER, LAKE, BEACONS, QUESTS } from './world-data.js';
import { currentQuest, objectivePoint } from './quests.js';

const INK = '#f3e9d2';
const MUTED = '#b8ab8d';
const AMBER = '#f2b84b';
const TEAL = '#57c7b8';
const PLAQUE = 'rgba(18,16,12,0.82)';
const EDGE = 'rgba(242,184,75,0.55)';
const TITLE_FONT = 'Georgia, "Times New Roman", serif';
const HUD_FONT = 'system-ui, "Segoe UI", Arial, sans-serif';

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

export function plaque(ctx, x, y, w, h, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = PLAQUE;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export function bar(ctx, x, y, w, h, frac, color) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fill();
  const fw = Math.max(0, Math.min(1, frac || 0)) * w;
  if (fw > 2) {
    roundRectPath(ctx, x, y, fw, h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(243,233,210,0.35)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', font = HUD_FONT, weight = '') {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(20,14,6,0.55)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function wrapText(ctx, str, maxWidth, size, font = HUD_FONT) {
  ctx.save();
  ctx.font = `${size}px ${font}`;
  const words = String(str || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

function hasIn(setLike, value) {
  if (!setLike) return false;
  if (typeof setLike.has === 'function') return setLike.has(value);
  return Array.isArray(setLike) && setLike.includes(value);
}

function phaseOf(timeOfDay) {
  let f = typeof timeOfDay === 'number' ? timeOfDay : 0.35;
  if (f > 1) f = (f % 24) / 24;
  if (f >= 0.21 && f < 0.32) return 'Dawn';
  if (f >= 0.32 && f < 0.72) return 'Day';
  if (f >= 0.72 && f < 0.83) return 'Dusk';
  return 'Night';
}

function isRaining(G) {
  const w = G.weather;
  if (!w) return false;
  return String(typeof w === 'string' ? w : w.kind || w.type || '').toLowerCase().includes('rain');
}

function fmtTime(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function normPoint(p) {
  return Array.isArray(p) ? { x: p[0], y: p[1] } : p;
}

function polylines(data) {
  if (!data) return [];
  const isPoint = (p) => p && (typeof p.x === 'number' || (Array.isArray(p) && typeof p[0] === 'number'));
  if (Array.isArray(data) && data.length && isPoint(data[0])) return [data.map(normPoint)];
  const items = Array.isArray(data) ? data : [data];
  const out = [];
  for (const item of items) {
    if (Array.isArray(item)) out.push(item.map(normPoint));
    else if (item && Array.isArray(item.points)) out.push(item.points.map(normPoint));
    else if (item && Array.isArray(item.path)) out.push(item.path.map(normPoint));
    else if (item && typeof item.x1 === 'number') {
      out.push([{ x: item.x1, y: item.y1 }, { x: item.x2, y: item.y2 }]);
    }
  }
  return out.filter((line) => line.length > 1);
}

function drawLines(ctx, data, px, py, width, color, dash = []) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  for (const line of polylines(data)) {
    ctx.beginPath();
    line.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p.x), py(p.y)) : ctx.lineTo(px(p.x), py(p.y))));
    ctx.stroke();
  }
  ctx.restore();
}

function drawStar(ctx, cx, cy, r, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = AMBER;
  ctx.fill();
  ctx.strokeStyle = '#7a5210';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawArrow(ctx, cx, cy, angle, size, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.7, size * 0.55);
  ctx.lineTo(-size * 0.35, 0);
  ctx.lineTo(-size * 0.7, -size * 0.55);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, G) {
  const p = G.player || {};
  plaque(ctx, 16, 16, 252, 138);
  text(ctx, 'EMBERFALL VALE', 30, 34, 15, AMBER, 'left', TITLE_FONT, 'bold');
  text(ctx, '✦', 254, 34, 13, AMBER, 'right');
  text(ctx, 'Health', 30, 58, 11, MUTED);
  bar(ctx, 82, 52, 172, 12, (p.health || 0) / (p.maxHealth || 100), '#d95f4b');
  text(ctx, 'Stamina', 30, 80, 11, MUTED);
  bar(ctx, 82, 74, 172, 12, (p.stamina || 0) / (p.maxStamina || 100), TEAL);
  ctx.save();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(38, 106, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5210';
  ctx.stroke();
  ctx.restore();
  text(ctx, `${G.coins || 0}`, 52, 106, 15, INK, 'left', HUD_FONT, 'bold');
  ctx.save();
  ctx.translate(122, 106);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ff8a3d';
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();
  text(ctx, `${G.shardsCollected || 0}/${G.shardTotal || 40}`, 138, 106, 15, INK, 'left', HUD_FONT, 'bold');
  const phase = phaseOf(G.timeOfDay);
  ctx.save();
  ctx.strokeStyle = MUTED;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(38, 132, 8, 0, Math.PI * 2);
  ctx.stroke();
  const f = typeof G.timeOfDay === 'number' ? (G.timeOfDay > 1 ? G.timeOfDay / 24 : G.timeOfDay) : 0.35;
  const hand = f * Math.PI * 4 - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(38, 132);
  ctx.lineTo(38 + Math.cos(hand) * 6, 132 + Math.sin(hand) * 6);
  ctx.stroke();
  ctx.restore();
  const sky = phase === 'Night' ? '#9db8e8' : AMBER;
  text(ctx, phase, 52, 132, 13, sky, 'left', HUD_FONT, 'bold');
  if (isRaining(G)) text(ctx, 'Rain', 112, 132, 13, TEAL, 'left', HUD_FONT, 'bold');
  if (G.region?.name) text(ctx, G.region.name, 254, 132, 12, TEAL, 'right', HUD_FONT, 'bold');
  if (p.mounted) text(ctx, '· Mounted', 192, 106, 12, MUTED, 'left');
  else if (p.swimming) text(ctx, '· Swimming', 192, 106, 12, TEAL, 'left');

  drawQuestTracker(ctx, G);
  plaque(ctx, 16, G.h - 58, 318, 42, 0.75);
  text(ctx, 'WASD move · Shift sprint · E interact', 30, G.h - 44, 12, MUTED);
  text(ctx, 'E horse / talk · M map · Q quests · Esc pause', 30, G.h - 26, 12, MUTED);

  drawMinimap(ctx, G);
  if (G.regionBanner) drawRegionBanner(ctx, G);
  drawToasts(ctx, G);
  if (G.dialogue) drawDialogue(ctx, G);
  if (G.prompt) drawPrompt(ctx, G);
  if (G.showQuestLog) drawQuestLog(ctx, G);
}

function drawQuestTracker(ctx, G) {
  const quest = currentQuest(G);
  const w = 400;
  const x = G.w / 2 - w / 2;
  plaque(ctx, x, 16, w, 88);
  if (!quest) {
    text(ctx, 'All quests complete', G.w / 2, 44, 17, AMBER, 'center', TITLE_FONT, 'bold');
    text(ctx, 'The lantern roads burn again.', G.w / 2, 72, 13, MUTED, 'center');
    return;
  }
  const n = (G.quests?.index || 0) + 1;
  text(ctx, `Quest ${n}/${QUESTS.length} — ${quest.title}`, x + 18, 38, 16, AMBER, 'left', TITLE_FONT, 'bold');
  const lines = wrapText(ctx, quest.objective || quest.brief || '', w - 110, 13);
  lines.slice(0, 2).forEach((line, i) => text(ctx, line, x + 18, 62 + i * 18, 13, INK));
  const obj = objectivePoint(G);
  if (obj && G.player) {
    const metres = Math.round(dist(G.player.x, G.player.y, obj.x, obj.y) / 10);
    const angle = Math.atan2(obj.y - G.player.y, obj.x - G.player.x);
    drawArrow(ctx, x + w - 44, 52, angle, 15, TEAL);
    text(ctx, `${metres} m`, x + w - 44, 82, 13, TEAL, 'center', HUD_FONT, 'bold');
    if (obj.label) text(ctx, obj.label, x + w - 44, 30, 11, MUTED, 'center');
  }
}

function drawRegionBanner(ctx, G) {
  const banner = G.regionBanner;
  const t = banner.t || 0;
  const alpha = t < 0.4 ? t / 0.4 : t > 3.2 ? clamp(1 - (t - 3.2) / 0.8, 0, 1) : 1;
  if (alpha <= 0) return;
  const w = 460;
  const x = G.w / 2 - w / 2;
  plaque(ctx, x, 118, w, 68, alpha * 0.9);
  ctx.save();
  ctx.globalAlpha = alpha;
  text(ctx, banner.name || '', G.w / 2, 142, 24, INK, 'center', TITLE_FONT, 'bold');
  if (banner.desc) text(ctx, banner.desc, G.w / 2, 168, 13, MUTED, 'center', TITLE_FONT, 'italic');
  ctx.restore();
}

function drawToasts(ctx, G) {
  const toasts = (G.toasts || []).slice(-4);
  const baseY = G.h - (G.dialogue ? 196 : 150);
  toasts.forEach((toast, i) => {
    const t = toast.t || 0;
    const alpha = t > 3.4 ? clamp(1 - (t - 3.4) / 0.8, 0, 1) : 1;
    if (alpha <= 0) return;
    ctx.save();
    ctx.font = `14px ${HUD_FONT}`;
    const w = Math.min(G.w - 80, ctx.measureText(toast.text).width + 36);
    ctx.restore();
    const y = baseY - (toasts.length - 1 - i) * 38;
    plaque(ctx, G.w / 2 - w / 2, y - 15, w, 30, alpha * 0.9);
    ctx.save();
    ctx.globalAlpha = alpha;
    text(ctx, toast.text, G.w / 2, y, 14, INK, 'center');
    ctx.restore();
  });
}

function drawDialogue(ctx, G) {
  const w = Math.min(780, G.w - 80);
  const x = G.w / 2 - w / 2;
  const y = G.h - 140;
  plaque(ctx, x, y, w, 112, 0.94);
  text(ctx, G.dialogue.name || '', x + 24, y + 26, 17, AMBER, 'left', TITLE_FONT, 'bold');
  const lines = wrapText(ctx, G.dialogue.line || '', w - 48, 16);
  lines.slice(0, 3).forEach((line, i) => text(ctx, line, x + 24, y + 56 + i * 21, 16, INK));
}

function drawPrompt(ctx, G) {
  ctx.save();
  ctx.font = `bold 15px ${HUD_FONT}`;
  const w = ctx.measureText(G.prompt).width + 44;
  ctx.restore();
  const y = G.h - (G.dialogue ? 178 : 104);
  plaque(ctx, G.w / 2 - w / 2, y - 19, w, 38, 0.95);
  text(ctx, G.prompt, G.w / 2, y, 15, INK, 'center', HUD_FONT, 'bold');
}

function drawQuestLog(ctx, G) {
  const w = 640;
  const h = 92 + QUESTS.length * 52;
  const x = G.w / 2 - w / 2;
  const y = G.h / 2 - h / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(6,8,10,0.55)';
  ctx.fillRect(0, 0, G.w, G.h);
  ctx.restore();
  plaque(ctx, x, y, w, h, 0.97);
  text(ctx, 'QUEST LOG', G.w / 2, y + 34, 24, AMBER, 'center', TITLE_FONT, 'bold');
  QUESTS.forEach((quest, i) => {
    const rowY = y + 78 + i * 52;
    const done = (G.quests?.completed || []).includes(quest.id);
    const active = i === G.quests?.index;
    const color = done ? TEAL : active ? INK : 'rgba(184,171,141,0.55)';
    const mark = done ? '✓' : active ? '▸' : '–';
    text(ctx, mark, x + 34, rowY, 17, done ? TEAL : AMBER, 'center', HUD_FONT, 'bold');
    text(ctx, `${i + 1}. ${quest.title}`, x + 58, rowY - 9, 16, color, 'left', TITLE_FONT, active ? 'bold' : '');
    const sub = done || active ? quest.objective || quest.brief || '' : 'Not yet begun';
    text(ctx, sub, x + 58, rowY + 13, 12, MUTED);
    text(ctx, `${quest.reward} coins`, x + w - 28, rowY, 13, AMBER, 'right', HUD_FONT, 'bold');
  });
  text(ctx, 'Q / Esc — close', G.w / 2, y + h - 24, 12, MUTED, 'center');
}

export function drawMinimap(ctx, G) {
  const w = 220;
  const h = 165;
  const x = G.w - w - 16;
  const y = G.h - h - 16;
  plaque(ctx, x - 6, y - 6, w + 12, h + 12, 0.9);
  drawWorldMap(ctx, G, x, y, w, h, false);
  ctx.save();
  ctx.fillStyle = 'rgba(18,16,12,0.65)';
  ctx.fillRect(x, y, w, 20);
  ctx.restore();
  text(ctx, 'E M B E R F A L L   V A L E', x + w / 2, y + 10, 10, AMBER, 'center', TITLE_FONT, 'bold');
  text(ctx, 'M', x + w - 12, y + h - 12, 11, MUTED, 'center', HUD_FONT, 'bold');
}

function drawWorldMap(ctx, G, x, y, w, h, detail) {
  const px = (wx) => x + (wx / WORLD_W) * w;
  const py = (wy) => y + (wy / WORLD_H) * h;
  const sx = w / WORLD_W;
  const sy = h / WORLD_H;
  ctx.save();
  roundRectPath(ctx, x, y, w, h, detail ? 12 : 6);
  ctx.clip();
  ctx.fillStyle = '#1c2a30';
  ctx.fillRect(x, y, w, h);
  for (const region of REGIONS) {
    ctx.fillStyle = region.ground || '#33402e';
    ctx.fillRect(px(region.x), py(region.y), region.w * sx, region.h * sy);
    ctx.strokeStyle = region.accent || 'rgba(255,255,255,0.15)';
    ctx.globalAlpha = 0.35;
    ctx.strokeRect(px(region.x), py(region.y), region.w * sx, region.h * sy);
    ctx.globalAlpha = 1;
  }
  if (LAKE) {
    ctx.fillStyle = '#2e6f86';
    ctx.beginPath();
    ctx.ellipse(px(LAKE.x), py(LAKE.y), LAKE.rx * sx, LAKE.ry * sy, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawLines(ctx, RIVER, px, py, detail ? 7 : 3, 'rgba(70,150,175,0.9)');
  drawLines(ctx, ROADS, px, py, detail ? 7 : 3.5, 'rgba(90,64,32,0.85)');
  drawLines(ctx, ROADS, px, py, detail ? 4 : 2, 'rgba(246,226,178,0.95)');
  const obj = objectivePoint(G);
  if (obj && G.player) {
    ctx.save();
    ctx.strokeStyle = 'rgba(242,184,75,0.85)';
    ctx.lineWidth = detail ? 2.5 : 1.5;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(px(G.player.x), py(G.player.y));
    ctx.lineTo(px(obj.x), py(obj.y));
    ctx.stroke();
    ctx.restore();
  }
  for (const beacon of BEACONS || []) {
    const lit = hasIn(G.beaconLit, beacon.id);
    ctx.fillStyle = lit ? AMBER : 'rgba(200,190,170,0.5)';
    ctx.beginPath();
    ctx.arc(px(beacon.x), py(beacon.y), detail ? 5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const town of TOWNS) {
    ctx.fillStyle = town.roof || '#b0563a';
    ctx.beginPath();
    ctx.arc(px(town.x), py(town.y), detail ? 8 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (detail) text(ctx, town.name, px(town.x), py(town.y) - 17, 14, INK, 'center', TITLE_FONT, 'bold');
    else text(ctx, (town.name || '?')[0], px(town.x), py(town.y), 8, '#fff', 'center', HUD_FONT, 'bold');
  }
  for (const mark of LANDMARKS) {
    const found = hasIn(G.discovered, mark.id);
    ctx.save();
    ctx.translate(px(mark.x), py(mark.y));
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = found ? TEAL : 'rgba(180,190,190,0.35)';
    const s = detail ? 6 : 4;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
    if (detail && mark.name) {
      const nearRightEdge = px(mark.x) > x + w - 180;
      text(ctx, mark.name, px(mark.x) + (nearRightEdge ? -9 : 9), py(mark.y) + 8, 11,
        found ? INK : 'rgba(184,171,141,0.6)', nearRightEdge ? 'right' : 'left');
    }
  }
  if (detail) {
    for (const region of REGIONS) {
      text(ctx, (region.name || '').toUpperCase(), px(region.x + region.w / 2), py(region.y + region.h / 2),
        19, 'rgba(243,233,210,0.5)', 'center', TITLE_FONT, 'bold');
    }
  }
  if (G.horse) {
    ctx.fillStyle = '#c98d5a';
    ctx.beginPath();
    ctx.arc(px(G.horse.x), py(G.horse.y), detail ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (obj) {
    const pulse = 1 + Math.sin((G.time || 0) * 4) * 0.18;
    drawStar(ctx, px(obj.x), py(obj.y), (detail ? 13 : 9) * pulse, (G.time || 0) * 0.8);
  }
  if (G.player) {
    const angle = G.player.angle ?? G.player.dir ?? G.player.facing ?? -Math.PI / 2;
    drawArrow(ctx, px(G.player.x), py(G.player.y), angle, detail ? 12 : 8, '#ffffff');
  }
  ctx.restore();
  ctx.save();
  roundRectPath(ctx, x, y, w, h, detail ? 12 : 6);
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = detail ? 2 : 1.5;
  ctx.stroke();
  ctx.restore();
}

export function drawMapScreen(ctx, G) {
  ctx.save();
  ctx.fillStyle = '#14100b';
  ctx.fillRect(0, 0, G.w, G.h);
  ctx.restore();
  const margin = 36;
  plaque(ctx, margin, margin, G.w - margin * 2, G.h - margin * 2, 0.96);
  text(ctx, 'EMBERFALL VALE', margin + 36, margin + 38, 30, AMBER, 'left', TITLE_FONT, 'bold');
  text(ctx, 'The lantern roads of the drowned kingdom', margin + 36, margin + 68, 14, MUTED, 'left', TITLE_FONT, 'italic');
  text(ctx, 'M / Esc — close', G.w - margin - 36, margin + 38, 14, MUTED, 'right', HUD_FONT, 'bold');
  const mapY = margin + 92;
  const mapH = G.h - margin * 2 - 128;
  const mapW = Math.min(mapH * (WORLD_W / WORLD_H), G.w - margin * 2 - 300);
  const mapX = margin + 36;
  drawWorldMap(ctx, G, mapX, mapY, mapW, mapW * (WORLD_H / WORLD_W), true);
  const cx = mapX + mapW - 34;
  drawArrow(ctx, cx, mapY + 36, -Math.PI / 2, 16, AMBER);
  text(ctx, 'N', cx, mapY + 62, 14, AMBER, 'center', TITLE_FONT, 'bold');
  const lx = mapX + mapW + 30;
  const lw = G.w - margin - 36 - lx;
  let ly = mapY + 8;
  text(ctx, 'LEGEND', lx, ly, 15, AMBER, 'left', TITLE_FONT, 'bold');
  const legend = [
    ['#ffffff', 'You'], ['#c98d5a', 'Your horse'], [AMBER, 'Objective / lit beacon'],
    [TEAL, 'Discovered landmark'], ['#b0563a', 'Town'], ['#2e6f86', 'Lake & river'],
    ['#e8c991', 'Lantern road'],
  ];
  legend.forEach(([color, label], i) => {
    const yy = ly + 30 + i * 27;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(lx + 8, yy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    text(ctx, label, lx + 26, yy, 13, INK);
  });
  ly += 30 + legend.length * 27 + 22;
  const quest = currentQuest(G);
  const obj = objectivePoint(G);
  plaque(ctx, lx - 8, ly - 18, lw + 16, 150, 0.9);
  text(ctx, 'OBJECTIVE', lx + 8, ly + 4, 13, TEAL, 'left', HUD_FONT, 'bold');
  if (quest) {
    const titleLines = wrapText(ctx, quest.title, lw - 8, 16, TITLE_FONT);
    titleLines.slice(0, 2).forEach((line, i) =>
      text(ctx, line, lx + 8, ly + 30 + i * 20, 16, INK, 'left', TITLE_FONT, 'bold'));
    const body = wrapText(ctx, quest.objective || quest.brief || '', lw - 8, 13);
    body.slice(0, 3).forEach((line, i) => text(ctx, line, lx + 8, ly + 76 + i * 18, 13, MUTED));
    if (obj && G.player) {
      const metres = Math.round(dist(G.player.x, G.player.y, obj.x, obj.y) / 10);
      text(ctx, `${obj.label || 'Destination'} · ${metres} m`, lx + 8, ly + 118, 13, AMBER, 'left', HUD_FONT, 'bold');
    }
  } else {
    text(ctx, 'Every lantern burns again.', lx + 8, ly + 34, 14, INK);
  }
  const found = G.discovered?.size ?? (Array.isArray(G.discovered) ? G.discovered.length : 0);
  text(ctx, `Landmarks discovered: ${found}/${LANDMARKS.length}`, lx, G.h - margin - 64, 13, MUTED);
  text(ctx, `Ember shards: ${G.shardsCollected || 0}/${G.shardTotal || 40}`, lx, G.h - margin - 40, 13, MUTED);
}

function dimWorld(ctx, G, alpha) {
  ctx.save();
  ctx.fillStyle = `rgba(8,10,14,${alpha})`;
  ctx.fillRect(0, 0, G.w, G.h);
  const grad = ctx.createRadialGradient(G.w / 2, G.h / 2, G.h * 0.25, G.w / 2, G.h / 2, G.h * 0.85);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, G.w, G.h);
  ctx.restore();
}

function lanternRow(ctx, G, y) {
  ctx.save();
  ctx.strokeStyle = 'rgba(242,184,75,0.4)';
  ctx.beginPath();
  ctx.moveTo(G.w / 2 - 330, y);
  ctx.quadraticCurveTo(G.w / 2, y + 26, G.w / 2 + 330, y);
  ctx.stroke();
  for (let i = 0; i < 9; i += 1) {
    const t = i / 8;
    const x = G.w / 2 - 330 + t * 660;
    const yy = y + Math.sin(t * Math.PI) * 20 + 8;
    const glow = ctx.createRadialGradient(x, yy, 1, x, yy, 20);
    glow.addColorStop(0, 'rgba(255,196,90,0.9)');
    glow.addColorStop(1, 'rgba(255,196,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, yy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(x, yy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawTitle(ctx, G) {
  dimWorld(ctx, G, 0.52);
  const cx = G.w / 2;
  lanternRow(ctx, G, G.h * 0.13);
  text(ctx, 'EMBERFALL VALE', cx, G.h * 0.27, 76, INK, 'center', TITLE_FONT, 'bold');
  text(ctx, 'Light the lantern roads of a drowned kingdom', cx, G.h * 0.27 + 58, 22, AMBER, 'center', TITLE_FONT, 'italic');
  text(ctx, '6 regions · 5 towns · 12 landmarks · 8 quests · 40 ember shards',
    cx, G.h * 0.27 + 96, 16, TEAL, 'center', HUD_FONT, 'bold');
  const controls = [
    'WASD / Arrow keys — move', 'Shift — sprint        E — talk & interact',
    'F — mount your horse', 'M — map        Q — quest log        Esc — pause',
  ];
  const panelY = G.h * 0.56;
  plaque(ctx, cx - 300, panelY, 600, 132, 0.82);
  controls.forEach((line, i) => text(ctx, line, cx, panelY + 30 + i * 27, 15, INK, 'center'));
  const pulse = 0.65 + Math.sin((G.time || 0) * 3) * 0.35;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'Press Enter or click to begin', cx, panelY + 178, 20, AMBER, 'center', TITLE_FONT, 'bold');
  ctx.restore();
}

export function drawPause(ctx, G) {
  dimWorld(ctx, G, 0.62);
  const cx = G.w / 2;
  const cy = G.h / 2;
  plaque(ctx, cx - 260, cy - 150, 520, 300, 0.95);
  text(ctx, 'PAUSED', cx, cy - 104, 40, INK, 'center', TITLE_FONT, 'bold');
  text(ctx, 'The lanterns wait for you.', cx, cy - 62, 15, MUTED, 'center', TITLE_FONT, 'italic');
  const lines = [
    'Esc / P — resume', 'M — map        Q — quest log',
    'WASD move · Shift sprint · E interact / horse', 'R — restart the journey',
  ];
  lines.forEach((line, i) => text(ctx, line, cx, cy - 8 + i * 36, 16, i === 0 ? AMBER : INK, 'center'));
}

export function drawWin(ctx, G) {
  dimWorld(ctx, G, 0.58);
  const cx = G.w / 2;
  const cy = G.h / 2;
  lanternRow(ctx, G, cy - 215);
  plaque(ctx, cx - 320, cy - 170, 640, 340, 0.94);
  text(ctx, 'EMBERFALL VALE', cx, cy - 122, 20, TEAL, 'center', TITLE_FONT, 'bold');
  text(ctx, 'The lantern roads burn again', cx, cy - 78, 38, INK, 'center', TITLE_FONT, 'bold');
  text(ctx, 'From the lighthouse to the crater, every beacon answers yours.',
    cx, cy - 36, 15, MUTED, 'center', TITLE_FONT, 'italic');
  const done = G.quests?.completed?.length || 0;
  const stats = [
    ['Coins earned', `${G.coins || 0}`],
    ['Ember shards', `${G.shardsCollected || 0}/${G.shardTotal || 40}`],
    ['Quests completed', `${done}/${QUESTS.length}`],
    ['Journey time', fmtTime(G.time)],
  ];
  stats.forEach(([label, value], i) => {
    const yy = cy + 8 + i * 34;
    text(ctx, label, cx - 180, yy, 16, MUTED);
    text(ctx, value, cx + 180, yy, 17, AMBER, 'right', HUD_FONT, 'bold');
  });
  const pulse = 0.65 + Math.sin((G.time || 0) * 3) * 0.35;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'Press R to walk the vale again', cx, cy + 146, 17, INK, 'center', TITLE_FONT, 'bold');
  ctx.restore();
}
