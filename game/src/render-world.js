// render-world.js — Emberfall Vale world renderer. drawWorld(ctx, G) paints
// one frame in world coordinates (grounds, water, roads, towns, landmarks,
// beacons, shards, flora, plaques, objective), culling off-viewport items
// with a 160px margin. Each landmark kind has its own painter; all
// animation is driven purely by G.time.
import { WORLD_W, WORLD_H, clamp, dist, lerp } from './config.js';
import { REGIONS, TOWNS, LANDMARKS, ROADS, RIVER, LAKE, BRIDGES, BEACONS } from './world-data.js';
const TAU = Math.PI * 2;
const REGION_BY_ID = new Map(REGIONS.map((region) => [region.id, region]));
function pr(seed, salt = 0) { // deterministic pseudo-random in [0, 1)
  const v = Math.sin((Number(seed) || 0) * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}
function circle(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function ellipse(ctx, x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }
function rect(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
function shadow(ctx, x, y, rx, ry) { ellipse(ctx, x, y, rx, ry, 'rgba(24,28,18,0.28)'); }
function line(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function poly(ctx, points, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath(); ctx.fill();
}
function strokePath(ctx, points, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
}
function shade(color, amount) { // darken/lighten a #rrggbb colour per channel
  if (!color || color[0] !== '#' || color.length < 7) return '#8a4a34';
  const ch = (i) => clamp(parseInt(color.slice(i, i + 2), 16) + amount, 0, 255);
  const hex = (v) => v.toString(16).padStart(2, '0');
  return `#${hex(ch(1))}${hex(ch(3))}${hex(ch(5))}`;
}
function plaque(ctx, x, y, text, fontSize, alpha = 1) { // wooden name plaque
  ctx.save(); ctx.globalAlpha = alpha; ctx.font = `700 ${fontSize}px Georgia, serif`;
  const w = ctx.measureText(text).width + fontSize * 1.1, h = fontSize * 1.55;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fillStyle = 'rgba(43,32,22,0.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(232,197,140,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#f3e2bb'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1); ctx.restore();
}
function flame(ctx, x, y, size, time, seed = 0) { // flickering flame + halo
  const flicker = 1 + Math.sin(time * 9 + seed) * 0.14 + Math.sin(time * 23 + seed * 2) * 0.07;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, size * 4.2);
  glow.addColorStop(0, 'rgba(255,176,66,0.5)'); glow.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, size * 4.2, 0, TAU); ctx.fill();
  poly(ctx, [[x - size * 0.55, y + size * 0.5], [x, y - size * 1.25 * flicker],
    [x + size * 0.55, y + size * 0.5], [x, y + size * 0.85]], '#ff8c2e');
  circle(ctx, x, y + size * 0.22, size * 0.34 * flicker, '#ffd98a');
}
// --- Landmark painters: one readable silhouette per kind -------------------
function drawLighthouse(ctx, mark, G) {
  const { x, y } = mark, lit = G.beaconLit && G.beaconLit.has(mark.id);
  shadow(ctx, x + 8, y + 34, 46, 14); ellipse(ctx, x, y + 30, 52, 20, '#8d8578');
  ellipse(ctx, x - 14, y + 24, 30, 13, '#a39a89');
  poly(ctx, [[x - 20, y + 32], [x - 13, y - 78], [x + 13, y - 78], [x + 20, y + 32]], '#efe6d4');
  for (let i = 0; i < 3; i++) { const top = y - 58 + i * 34, half = 14.5 + i * 2.2; // red bands
    poly(ctx, [[x - half, top], [x + half, top], [x + half + 2, top + 17], [x - half - 2, top + 17]], '#c0392b'); }
  rect(ctx, x - 5, y + 8, 10, 18, '#4a3423'); rect(ctx, x - 16, y - 92, 32, 15, '#3c4653');
  poly(ctx, [[x - 20, y - 92], [x, y - 112], [x + 20, y - 92]], '#7a2d22');
  circle(ctx, x, y - 84, 6, lit ? '#ffe9a8' : '#9fb4c0');
  if (lit) { ctx.save(); ctx.globalAlpha = 0.16 + Math.sin(G.time * 2) * 0.04; // sweeping beams
    for (const dir of [0, Math.PI]) { const a = G.time * 0.45 + dir;
      poly(ctx, [[x, y - 84], [x + Math.cos(a - 0.09) * 340, y - 84 + Math.sin(a - 0.09) * 340],
        [x + Math.cos(a + 0.09) * 340, y - 84 + Math.sin(a + 0.09) * 340]], '#ffe9a8'); }
    ctx.restore(); flame(ctx, x, y - 84, 7, G.time, x); }
}
function drawWindmill(ctx, mark, G) {
  const { x, y } = mark, hubY = y - 58, spin = G.time * 0.55 + x * 0.01;
  shadow(ctx, x + 10, y + 40, 48, 15);
  poly(ctx, [[x - 30, y + 42], [x - 16, y - 52], [x + 16, y - 52], [x + 30, y + 42]], '#e6d7b8');
  poly(ctx, [[x - 22, y - 50], [x, y - 82], [x + 22, y - 50]], '#8a5a33');
  rect(ctx, x - 6, y + 18, 12, 24, '#5a3d24'); rect(ctx, x - 4, y - 34, 8, 11, '#ffd98a');
  for (let i = 0; i < 4; i++) { // lattice sails turning in the vale wind
    const a = spin + (i * Math.PI) / 2, tipX = x + Math.cos(a) * 74, tipY = hubY + Math.sin(a) * 74;
    const sideX = Math.cos(a + Math.PI / 2) * 15, sideY = Math.sin(a + Math.PI / 2) * 15;
    poly(ctx, [[x + Math.cos(a) * 14, hubY + Math.sin(a) * 14], [tipX, tipY], [tipX + sideX, tipY + sideY],
      [x + Math.cos(a) * 14 + sideX, hubY + Math.sin(a) * 14 + sideY]], 'rgba(243,231,205,0.92)');
    line(ctx, x, hubY, tipX, tipY, 4, '#6e4a2a');
  }
  circle(ctx, x, hubY, 7, '#54381f');
}
function drawWatchtower(ctx, mark) {
  const { x, y } = mark;
  shadow(ctx, x + 8, y + 36, 42, 13); rect(ctx, x - 17, y - 46, 34, 82, '#9a8f7d');
  for (let i = 0; i < 4; i++) rect(ctx, x - 17, y - 30 + i * 20, 34, 3, 'rgba(70,60,45,0.35)');
  rect(ctx, x - 26, y - 66, 52, 22, '#7c6a4f'); // timber gallery
  for (let i = 0; i < 5; i++) rect(ctx, x - 24 + i * 11, y - 66, 4, 22, '#5f4f38');
  poly(ctx, [[x - 32, y - 66], [x, y - 98], [x + 32, y - 66]], '#6d4c2f');
  rect(ctx, x - 5, y + 12, 10, 24, '#453322'); rect(ctx, x - 4, y - 58, 8, 10, '#ffd98a');
  line(ctx, x, y - 98, x, y - 122, 3, '#453322');
  poly(ctx, [[x, y - 122], [x + 26, y - 115], [x, y - 108]], '#c8553d');
}
function drawStones(ctx, mark, G) {
  const { x, y } = mark;
  ellipse(ctx, x, y + 6, 86, 52, 'rgba(60,70,50,0.25)');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2, sx = x + Math.cos(a) * 68, sy = y + Math.sin(a) * 40;
    const h = 34 + pr(i, 3) * 26, lean = (pr(i, 5) - 0.5) * 10;
    shadow(ctx, sx + 5, sy + 8, 16, 6);
    poly(ctx, [[sx - 11, sy + 8], [sx - 8 + lean, sy - h], [sx + 8 + lean, sy - h - 6], [sx + 11, sy + 8]], i % 2 ? '#8f948c' : '#7d8478');
    line(ctx, sx - 3 + lean * 0.5, sy - h + 8, sx + 2, sy - 4, 2, 'rgba(50,58,48,0.4)');
  }
  circle(ctx, x, y, 9, `rgba(150,220,190,${0.35 + Math.sin(G.time * 1.6) * 0.15})`); circle(ctx, x, y, 4, '#c9f2dc');
}
function drawWaterfall(ctx, mark, G) {
  const { x, y } = mark;
  shadow(ctx, x + 10, y + 52, 80, 18);
  poly(ctx, [[x - 88, y + 44], [x - 64, y - 66], [x - 18, y - 88], [x + 52, y - 80], [x + 86, y + 44]], '#7e7a72');
  poly(ctx, [[x - 64, y - 66], [x - 18, y - 88], [x + 10, y - 30], [x - 30, y + 20]], '#918c81');
  rect(ctx, x - 20, y - 84, 40, 122, 'rgba(120,190,225,0.85)'); // falling sheet
  for (let i = 0; i < 6; i++) { const sx = x - 16 + i * 6.5, drop = (G.time * 130 + i * 37) % 118;
    line(ctx, sx, y - 82 + drop, sx, y - 58 + drop, 2.6, 'rgba(235,250,255,0.85)'); }
  ellipse(ctx, x, y + 46, 62, 20, '#5aa7c9'); ellipse(ctx, x, y + 44, 42, 13, '#8fcbe4');
  for (let i = 0; i < 5; i++) { const a = G.time * 1.4 + i * 1.26;
    circle(ctx, x + Math.cos(a) * 34, y + 42 + Math.sin(a) * 8, 3.4, 'rgba(255,255,255,0.75)'); }
}
function drawCathedral(ctx, mark) {
  const { x, y } = mark;
  shadow(ctx, x + 12, y + 58, 92, 20); rect(ctx, x - 78, y - 30, 156, 88, '#b6ab98');
  poly(ctx, [[x - 86, y - 30], [x, y - 78], [x + 86, y - 30]], '#8d8271');
  rect(ctx, x - 84, y - 108, 38, 166, '#a99d88'); // intact tower
  poly(ctx, [[x - 90, y - 108], [x - 65, y - 150], [x - 40, y - 108]], '#6e6252');
  rect(ctx, x + 46, y - 88, 38, 146, '#a99d88'); // broken tower, spire long gone
  poly(ctx, [[x + 46, y - 88], [x + 62, y - 104], [x + 76, y - 92], [x + 84, y - 88]], '#8d8271');
  for (const wx of [x - 65, x + 65])
    poly(ctx, [[wx - 7, y - 44], [wx - 7, y - 78], [wx, y - 90], [wx + 7, y - 78], [wx + 7, y - 44]], '#3d4a5c');
  circle(ctx, x, y - 44, 19, '#54486e'); // rose window
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU;
    circle(ctx, x + Math.cos(a) * 11, y - 44 + Math.sin(a) * 11, 5, i % 2 ? '#b8577f' : '#5d8fc4'); }
  circle(ctx, x, y - 44, 5, '#e8c87a');
  poly(ctx, [[x - 15, y + 58], [x - 15, y + 8], [x, y - 8], [x + 15, y + 8], [x + 15, y + 58]], '#43331f');
  for (let i = 0; i < 4; i++) rect(ctx, x - 62 + i * 36, y + 6, 12, 30, 'rgba(61,74,92,0.8)');
}
function drawAqueduct(ctx, mark) {
  const { x, y } = mark;
  shadow(ctx, x + 6, y + 54, 150, 16);
  rect(ctx, x - 150, y - 74, 300, 14, '#b3a68e'); rect(ctx, x - 150, y - 78, 300, 6, '#6fb3cf');
  for (let i = 0; i < 6; i++) { const px = x - 138 + i * 55;
    rect(ctx, px, y - 60, 17, 112, '#a2947c'); rect(ctx, px - 3, y + 44, 23, 10, '#8d7f68');
    if (i < 5) { ctx.strokeStyle = '#a2947c'; ctx.lineWidth = 11; ctx.beginPath();
      ctx.arc(px + 36, y - 18, 20, Math.PI, 0); ctx.stroke(); } }
  line(ctx, x - 150, y - 58, x + 150, y - 58, 4, 'rgba(90,78,58,0.5)');
}
function drawSaltpans(ctx, mark, G) {
  const { x, y } = mark;
  ellipse(ctx, x, y + 4, 150, 88, '#d9cfb8');
  for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
    const px = x - 126 + col * 66, py = y - 62 + row * 46;
    const shimmer = 0.85 + Math.sin(G.time * 1.3 + row * 2 + col) * 0.12;
    rect(ctx, px, py, 56, 36, '#cbbd9c'); rect(ctx, px + 4, py + 4, 48, 28, `rgba(250,247,238,${shimmer})`);
    rect(ctx, px + 8, py + 8, 20, 8, 'rgba(168,205,214,0.65)');
  }
  for (let i = 0; i < 4; i++) { const mx = x - 90 + i * 58;
    poly(ctx, [[mx - 18, y + 78], [mx, y + 52], [mx + 18, y + 78]], '#fbf8ef'); }
}
function drawBelltower(ctx, mark, G) {
  const { x, y } = mark, swing = Math.sin(G.time * 1.1) * 5;
  ellipse(ctx, x, y + 42, 76, 24, 'rgba(90,150,180,0.55)');
  ctx.save(); ctx.translate(x, y + 44); ctx.rotate(0.13); // drowned tower, leaning
  rect(ctx, -21, -118, 42, 162, '#a79b86');
  for (let i = 0; i < 5; i++) rect(ctx, -21, -96 + i * 30, 42, 3, 'rgba(80,68,50,0.35)');
  poly(ctx, [[-28, -118], [0, -152], [28, -118]], '#5d6b5a');
  poly(ctx, [[-12, -72], [-12, -102], [0, -112], [12, -102], [12, -72]], '#37424e');
  poly(ctx, [[swing - 8, -84], [swing + 8, -84], [swing + 11, -66], [swing - 11, -66]], '#c9a44e');
  rect(ctx, -6, -6, 12, 26, '#453322'); ctx.restore();
  for (let i = 0; i < 3; i++) { const ripple = (G.time * 14 + i * 22) % 64;
    ctx.strokeStyle = `rgba(220,242,250,${0.5 - ripple / 140})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y + 44, 30 + ripple, 10 + ripple * 0.32, 0, 0, TAU); ctx.stroke(); }
}
function drawSawmill(ctx, mark, G) {
  const { x, y } = mark, wx = x + 74, wy = y + 8;
  shadow(ctx, x + 10, y + 44, 86, 18); rect(ctx, x - 62, y - 34, 116, 78, '#b08954');
  poly(ctx, [[x - 72, y - 34], [x - 4, y - 78], [x + 64, y - 34]], '#7a4f2c');
  rect(ctx, x - 46, y - 6, 26, 50, '#54381f'); rect(ctx, x + 8, y - 16, 24, 20, '#ffd98a');
  circle(ctx, wx, wy, 30, 'rgba(90,60,35,0.25)'); // waterwheel in the mill race
  for (let i = 0; i < 8; i++) { const a = G.time * 0.8 + (i * Math.PI) / 4;
    line(ctx, wx, wy, wx + Math.cos(a) * 30, wy + Math.sin(a) * 30, 5, '#6e4a2a');
    rect(ctx, wx + Math.cos(a) * 30 - 6, wy + Math.sin(a) * 30 - 4, 12, 8, '#8a5f36'); }
  circle(ctx, wx, wy, 7, '#453322');
  for (let pile = 0; pile < 2; pile++) for (let row = 0; row < 3; row++)
    for (let i = 0; i < 3 - row; i++) { // log piles waiting for the blade
      const lx = x - 96 + pile * 150 + i * 22 + row * 11, ly = y + 52 - row * 17;
      circle(ctx, lx, ly, 10, '#c8a165'); circle(ctx, lx, ly, 5.5, '#a87f47'); }
}
function drawShrine(ctx, mark, G) {
  const { x, y } = mark;
  shadow(ctx, x + 6, y + 40, 70, 16); ellipse(ctx, x, y + 34, 78, 24, '#b8ab90');
  ellipse(ctx, x, y + 30, 62, 18, '#c9bb9e');
  for (const side of [-1, 1]) for (const depth of [0, 1]) {
    const px = x + side * (44 - depth * 10), py = y + 22 - depth * 34, h = 74 - depth * 10;
    rect(ctx, px - 7, py - h, 14, h, depth ? '#a99d88' : '#bcb09a');
    rect(ctx, px - 10, py - h - 8, 20, 9, '#8d8271'); rect(ctx, px - 10, py - 6, 20, 8, '#8d8271');
  }
  rect(ctx, x - 58, y - 66, 116, 11, '#9a8f7d');
  poly(ctx, [[x - 64, y - 66], [x, y - 88], [x + 64, y - 66]], '#7c7261');
  rect(ctx, x - 6, y - 2, 12, 30, '#6e6252'); // flame bowl on its pedestal
  ellipse(ctx, x, y - 6, 24, 9, '#54483a'); ellipse(ctx, x, y - 9, 19, 6, '#33291d');
  flame(ctx, x, y - 16, 11, G.time, x * 0.1);
}
function drawCrater(ctx, mark, G) {
  const { x, y } = mark, pulse = 0.55 + Math.sin(G.time * 2.1) * 0.25;
  ellipse(ctx, x, y + 10, 150, 92, '#4c423e'); ellipse(ctx, x, y + 4, 122, 72, '#5d5049');
  ellipse(ctx, x, y, 92, 52, '#3a3230');
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.4; // ember cracks breathing
    line(ctx, x + Math.cos(a) * 18, y + Math.sin(a) * 10, x + Math.cos(a) * 78, y + Math.sin(a) * 44,
      3.4, `rgba(255,${110 + Math.floor(pulse * 60)},40,${pulse})`); }
  circle(ctx, x, y, 26, `rgba(255,140,46,${0.35 + pulse * 0.3})`);
  shadow(ctx, x + 6, y + 26, 30, 10); // the World Lantern pillar
  poly(ctx, [[x - 15, y + 24], [x - 9, y - 84], [x + 9, y - 84], [x + 15, y + 24]], '#6b5d52');
  rect(ctx, x - 17, y - 112, 34, 30, '#43372c'); rect(ctx, x - 12, y - 107, 24, 20, '#ffcf7d');
  poly(ctx, [[x - 22, y - 112], [x, y - 136], [x + 22, y - 112]], '#33291d');
  flame(ctx, x, y - 96, 10, G.time, 7);
}
const LANDMARK_PAINTERS = {
  lighthouse: drawLighthouse, windmill: drawWindmill, watchtower: drawWatchtower,
  stones: drawStones, waterfall: drawWaterfall, cathedral: drawCathedral,
  aqueduct: drawAqueduct, saltpans: drawSaltpans, belltower: drawBelltower,
  sawmill: drawSawmill, shrine: drawShrine, crater: drawCrater,
};
// --- Town and prop painters -------------------------------------------------
function drawHouse(ctx, house) {
  const { x, y, w, h } = house, chimneyX = x + (pr(house.seed, 1) - 0.5) * w * 0.5;
  shadow(ctx, x + 7, y + h * 0.46, w * 0.56, h * 0.24);
  rect(ctx, x - w / 2, y - h / 2, w, h, house.wall || '#e8dcc0');
  poly(ctx, [[x - w / 2 - 7, y - h / 2 + 6], [x, y - h / 2 - h * 0.42], [x, y + h / 2 - 4],
    [x - w / 2 - 7, y + h / 2]], house.roof || '#a8543c'); // lit roof slope
  poly(ctx, [[x + w / 2 + 7, y - h / 2 + 6], [x, y - h / 2 - h * 0.42], [x, y + h / 2 - 4],
    [x + w / 2 + 7, y + h / 2]], shade(house.roof, -24)); // shaded slope
  line(ctx, x, y - h / 2 - h * 0.42, x, y + h / 2 - 4, 4, 'rgba(60,36,24,0.45)');
  rect(ctx, chimneyX - 6, y - h * 0.62, 12, 20, '#8d7f72');
  rect(ctx, chimneyX - 8, y - h * 0.62 - 4, 16, 6, '#6e6252');
  const door = { n: [x, y - h / 2], s: [x, y + h / 2], e: [x + w / 2, y], w: [x - w / 2, y] }[house.doorSide || 's'];
  rect(ctx, door[0] - 7, door[1] - 9, 14, 18, '#54381f'); circle(ctx, door[0] + 3.5, door[1], 1.8, '#e8c87a');
  for (const side of [-1, 1]) { const wx = x + side * w * 0.3; // warm cross-framed windows
    rect(ctx, wx - 7, y + h * 0.08, 14, 14, '#ffd98a');
    line(ctx, wx, y + h * 0.08, wx, y + h * 0.08 + 14, 2, '#8a6a44');
    line(ctx, wx - 7, y + h * 0.08 + 7, wx + 7, y + h * 0.08 + 7, 2, '#8a6a44'); }
}
function drawStall(ctx, stall) {
  const { x, y } = stall;
  shadow(ctx, x + 5, y + 22, 36, 10); rect(ctx, x - 28, y - 2, 56, 24, '#8a6a44');
  for (let i = 0; i < 5; i++) circle(ctx, x - 20 + i * 10, y + 8 + (i % 2) * 5, 5, ['#d1495b', '#e0a458', '#588157', '#e8c87a', '#9b5de5'][i]);
  for (const side of [-1, 1]) line(ctx, x + side * 30, y + 20, x + side * 30, y - 30, 4, '#6e4a2a');
  for (let i = 0; i < 6; i++) // striped awning
    poly(ctx, [[x - 36 + i * 12, y - 16], [x - 30 + i * 12, y - 34],
      [x - 18 + i * 12, y - 34], [x - 24 + i * 12, y - 16]], i % 2 ? '#f3e7cd' : stall.color);
}
function drawWell(ctx, well) {
  const { x, y } = well;
  shadow(ctx, x + 5, y + 16, 28, 9); circle(ctx, x, y, 21, '#9a8f7d');
  circle(ctx, x, y, 15, '#6e6252'); circle(ctx, x, y, 12, '#2e4a5c');
  ellipse(ctx, x - 3, y - 3, 6, 3.4, 'rgba(170,220,240,0.7)');
  for (const side of [-1, 1]) line(ctx, x + side * 19, y + 6, x + side * 19, y - 30, 4.5, '#6e4a2a');
  poly(ctx, [[x - 27, y - 28], [x, y - 46], [x + 27, y - 28]], '#a8543c');
  line(ctx, x, y - 30, x, y - 8, 2, '#453322'); rect(ctx, x - 5, y - 9, 10, 8, '#8a6a44');
}
function drawLantern(ctx, lantern, time) {
  const { x, y } = lantern;
  shadow(ctx, x + 3, y + 12, 10, 4); line(ctx, x, y + 12, x, y - 26, 4, '#4a3a28');
  rect(ctx, x - 6, y - 38, 12, 14, '#3c2f20'); rect(ctx, x - 4, y - 36, 8, 10, '#ffcf7d');
  poly(ctx, [[x - 8, y - 38], [x, y - 46], [x + 8, y - 38]], '#33291d');
  flame(ctx, x, y - 31, 4.6, time, x * 0.05 + y * 0.03);
}
function drawBeacon(ctx, beacon, G) {
  const { x, y } = beacon, lit = G.beaconLit && G.beaconLit.has(beacon.id);
  shadow(ctx, x + 6, y + 30, 34, 11); ellipse(ctx, x, y + 26, 40, 15, '#8d8271');
  poly(ctx, [[x - 17, y + 28], [x - 11, y - 52], [x + 11, y - 52], [x + 17, y + 28]], '#a99d88');
  line(ctx, x - 13, y - 16, x + 13, y - 16, 3, 'rgba(80,68,50,0.4)');
  line(ctx, x - 15, y + 8, x + 15, y + 8, 3, 'rgba(80,68,50,0.4)');
  ellipse(ctx, x, y - 56, 22, 9, '#6e6252'); // fire bowl
  if (lit) flame(ctx, x, y - 66, 13, G.time, x * 0.07);
  else { ellipse(ctx, x, y - 58, 15, 5, '#3a332c'); // cold ash until kindled
    circle(ctx, x - 5, y - 60, 3, '#57504a'); circle(ctx, x + 6, y - 59, 2.4, '#57504a'); }
}
function drawShard(ctx, shard, time) {
  const x = shard.x, y = shard.y + Math.sin(time * 2.6 + shard.id * 1.7) * 5 - 12;
  ellipse(ctx, shard.x, shard.y + 8, 13, 4.6, 'rgba(40,30,16,0.3)');
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 34);
  glow.addColorStop(0, 'rgba(255,160,60,0.55)'); glow.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 34, 0, TAU); ctx.fill();
  poly(ctx, [[x, y - 15], [x + 9, y], [x, y + 15], [x - 9, y]], '#ff8c2e');
  poly(ctx, [[x, y - 15], [x + 9, y], [x, y + 4], [x - 9, y]], '#ffb35c');
  poly(ctx, [[x, y - 15], [x + 4, y - 2], [x, y + 4], [x - 4, y - 2]], '#ffe0ae');
  const sparkle = (time * 1.8 + shard.id) % 1;
  if (sparkle < 0.35) { const s = 5 * (1 - sparkle / 0.35);
    line(ctx, x + 13 - s, y - 12, x + 13 + s, y - 12, 2, '#fff3d6');
    line(ctx, x + 13, y - 12 - s, x + 13, y - 12 + s, 2, '#fff3d6'); }
}
function drawBramble(ctx, bramble) {
  const { x, y, r } = bramble;
  ellipse(ctx, x, y + r * 0.3, r, r * 0.42, 'rgba(34,42,26,0.5)');
  for (let i = 0; i < 16; i++) {
    const a = pr(bramble.seed, i) * TAU, len = r * (0.45 + pr(bramble.seed, i + 20) * 0.6);
    ctx.strokeStyle = i % 3 ? '#2e3d24' : '#42532e'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(x, y + r * 0.18);
    ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.55, y + Math.sin(a) * len * 0.4 - r * 0.22,
      x + Math.cos(a) * len, y + Math.sin(a) * len * 0.62 - r * 0.1);
    ctx.stroke(); circle(ctx, x + Math.cos(a) * len, y + Math.sin(a) * len * 0.62 - r * 0.1, 2.6, '#7a4a56');
  }
  circle(ctx, x, y, r * 0.2, '#24301c');
}
function drawTree(ctx, tree) {
  const { x, y, r } = tree, region = REGION_BY_ID.get(tree.regionId);
  const base = (region && region.tree) || '#3f6b35', text = `${tree.regionId || ''}`.toLowerCase();
  shadow(ctx, x + r * 0.35, y + r * 0.72, r * 0.95, r * 0.34);
  rect(ctx, x - 3.4, y + r * 0.25, 6.8, r * 0.62, '#5a3d24');
  if (text.includes('pine') || text.includes('peak')) { // layered pine triangles
    for (let i = 0; i < 3; i++) { const w = r * (1.25 - i * 0.3);
      poly(ctx, [[x - w / 2, y + r * (0.55 - i * 0.5)], [x, y - r * (1.55 - i * 0.52)],
        [x + w / 2, y + r * (0.55 - i * 0.5)]], shade(base, -i * 14)); }
    circle(ctx, x, y - r * 1.5, 3.4, shade(base, 34)); return;
  }
  const sway = Math.sin(pr(tree.seed, 9) * TAU) * 2; // broadleaf canopy
  circle(ctx, x - r * 0.42, y - r * 0.1, r * 0.68, shade(base, -18));
  circle(ctx, x + r * 0.44, y - r * 0.14, r * 0.72, shade(base, -8));
  circle(ctx, x + sway, y - r * 0.52, r * 0.86, base);
  circle(ctx, x - r * 0.24 + sway, y - r * 0.78, r * 0.5, shade(base, 20));
  for (let i = 0; i < 4; i++) { const a = pr(tree.seed, i + 4) * TAU;
    circle(ctx, x + Math.cos(a) * r * 0.5, y - r * 0.45 + Math.sin(a) * r * 0.36, 3, shade(base, 42)); }
}
function drawRock(ctx, rock) {
  const { x, y, r } = rock, points = [];
  shadow(ctx, x + r * 0.3, y + r * 0.55, r * 0.95, r * 0.36);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, rr = r * (0.72 + pr(rock.seed, i) * 0.4);
    points.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.78]); }
  poly(ctx, points, '#8d8a80');
  poly(ctx, [[x - r * 0.5, y + r * 0.1], [x - r * 0.1, y - r * 0.62],
    [x + r * 0.42, y - r * 0.2], [x, y + r * 0.24]], '#a5a197');
  line(ctx, x - r * 0.3, y - r * 0.1, x + r * 0.25, y + r * 0.3, 2, 'rgba(70,68,60,0.45)');
}
// --- Main entry point --------------------------------------------------------
export function drawWorld(ctx, G) {
  const cam = G.camera, world = G.world, time = G.time || 0, margin = 160;
  const view = { x1: cam.x - margin, y1: cam.y - margin, x2: cam.x + G.w + margin, y2: cam.y + G.h + margin };
  const inView = (x, y, r = 0) => x + r >= view.x1 && x - r <= view.x2 && y + r >= view.y1 && y - r <= view.y2;
  ctx.save(); ctx.translate(-cam.x, -cam.y);
  rect(ctx, cam.x, cam.y, G.w, G.h, '#6d8f57'); // base ground under region rects
  for (const region of REGIONS) {
    if (region.x > view.x2 || region.y > view.y2 || region.x + region.w < view.x1 || region.y + region.h < view.y1) continue;
    rect(ctx, region.x, region.y, region.w, region.h, region.ground);
    ellipse(ctx, region.x + region.w / 2, region.y + region.h / 2, region.w * 0.34, region.h * 0.3, region.accent + '22');
  }
  for (const item of world.decor) { // darker ground patches
    if (item.kind !== 'patch' || !inView(item.x, item.y, item.r)) continue;
    const region = REGION_BY_ID.get(item.regionId);
    ellipse(ctx, item.x, item.y, item.r, item.r * 0.62, (region && region.groundDark) || 'rgba(0,0,0,0.12)');
  }
  ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx + 16, LAKE.ry + 13, '#c9b489'); // lake + river, layered blues
  ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, '#4d93b8');
  ellipse(ctx, LAKE.x - LAKE.rx * 0.14, LAKE.y - LAKE.ry * 0.16, LAKE.rx * 0.72, LAKE.ry * 0.68, '#62a9c9');
  strokePath(ctx, RIVER, 82, '#c9b489'); strokePath(ctx, RIVER, 68, '#4d93b8'); strokePath(ctx, RIVER, 44, '#62a9c9');
  ctx.save(); ctx.strokeStyle = 'rgba(230,248,255,0.55)'; ctx.lineWidth = 3; // drifting shimmer
  ctx.setLineDash([26, 44]); ctx.lineDashOffset = -time * 46;
  ctx.beginPath(); ctx.moveTo(RIVER[0].x, RIVER[0].y);
  for (let i = 1; i < RIVER.length; i++) ctx.lineTo(RIVER[i].x, RIVER[i].y);
  ctx.stroke(); ctx.setLineDash([18, 60]); ctx.lineDashOffset = time * 30;
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx * 0.62, LAKE.ry * 0.58, 0, 0, TAU);
  ctx.stroke(); ctx.restore();
  for (const road of ROADS) { // dark edge, sandy body, dashed centre stones
    strokePath(ctx, road, 70, '#a98f63'); strokePath(ctx, road, 58, '#cbb083'); strokePath(ctx, road, 40, '#d8bf92');
    ctx.save(); ctx.strokeStyle = 'rgba(146,120,82,0.8)'; ctx.lineWidth = 5;
    ctx.setLineDash([4, 30]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(road[0].x, road[0].y);
    for (let i = 1; i < road.length; i++) ctx.lineTo(road[i].x, road[i].y);
    ctx.stroke(); ctx.restore();
  }
  for (const bridge of BRIDGES) { // plank decks with rails, rotated to the crossing
    if (!inView(bridge.x, bridge.y, bridge.length / 2 + 40)) continue;
    ctx.save(); ctx.translate(bridge.x, bridge.y); ctx.rotate(bridge.angle);
    const half = bridge.length / 2;
    rect(ctx, -half, -30, bridge.length, 60, '#7a5a38');
    for (let px = -half + 6; px < half - 4; px += 17) rect(ctx, px, -27, 13, 54, Math.floor(px) % 34 === 0 ? '#8f6c42' : '#a37c4c');
    rect(ctx, -half, -34, bridge.length, 7, '#5f452a'); rect(ctx, -half, 27, bridge.length, 7, '#5f452a');
    for (let px = -half + 10; px < half; px += 52) { rect(ctx, px, -38, 7, 12, '#4a3620'); rect(ctx, px, 26, 7, 12, '#4a3620'); }
    ctx.restore();
  }
  for (const fence of world.fences) { // two rails on posts
    const midX = (fence.x1 + fence.x2) / 2, midY = (fence.y1 + fence.y2) / 2;
    if (!inView(midX, midY, dist(fence.x1, fence.y1, fence.x2, fence.y2) / 2 + 20)) continue;
    line(ctx, fence.x1, fence.y1 - 7, fence.x2, fence.y2 - 7, 3.4, '#8a6a44');
    line(ctx, fence.x1, fence.y1 - 15, fence.x2, fence.y2 - 15, 3.4, '#9c7a4e');
    const posts = Math.max(2, Math.round(dist(fence.x1, fence.y1, fence.x2, fence.y2) / 46));
    for (let i = 0; i <= posts; i++) { const px = lerp(fence.x1, fence.x2, i / posts), py = lerp(fence.y1, fence.y2, i / posts);
      line(ctx, px, py + 3, px, py - 19, 4.4, '#6e4f30'); }
  }
  for (const flower of world.flowers) { // tinted by home region accent
    if (!inView(flower.x, flower.y, 12)) continue;
    const region = REGION_BY_ID.get(flower.regionId), color = (region && region.accent) || '#e8a2b8';
    for (let i = 0; i < 4; i++) { const a = pr(flower.seed, i) * TAU;
      circle(ctx, flower.x + Math.cos(a) * 5, flower.y + Math.sin(a) * 4, flower.r, color); }
    circle(ctx, flower.x, flower.y, 2.2, '#fff3c9');
  }
  for (const item of world.decor) { // pebbles and grass tufts
    if (item.kind === 'patch' || !inView(item.x, item.y, item.r + 6)) continue;
    if (item.kind === 'pebble') {
      ellipse(ctx, item.x, item.y, item.r, item.r * 0.66, 'rgba(140,134,120,0.8)');
      ellipse(ctx, item.x - item.r * 0.3, item.y - item.r * 0.24, item.r * 0.42, item.r * 0.26, 'rgba(190,184,168,0.8)');
    } else { const region = REGION_BY_ID.get(item.regionId), color = (region && region.groundDark) || '#55763f';
      for (let i = -1; i <= 1; i++) line(ctx, item.x + i * 3.4, item.y + 3, item.x + i * 5.4, item.y - item.r, 2.2, color); }
  }
  for (const town of TOWNS) { // worn stone plaza at each settlement heart
    if (!inView(town.x, town.y, town.radius)) continue;
    circle(ctx, town.x, town.y, 96, '#bfae8d'); circle(ctx, town.x, town.y, 84, '#cdbb98');
    ctx.strokeStyle = 'rgba(146,124,88,0.55)'; ctx.lineWidth = 3;
    for (const ringR of [34, 58, 80]) { ctx.beginPath(); ctx.arc(town.x, town.y, ringR, 0, TAU); ctx.stroke(); }
    ellipse(ctx, town.x, town.y, town.radius, town.radius * 0.82, 'rgba(255,240,200,0.05)');
  }
  const houses = world.houses.filter((h) => inView(h.x, h.y, 110)).sort((a, b) => a.y - b.y);
  for (const house of houses) drawHouse(ctx, house);
  for (const stall of world.stalls) if (inView(stall.x, stall.y, 70)) drawStall(ctx, stall);
  for (const well of world.wells) if (inView(well.x, well.y, 60)) drawWell(ctx, well);
  for (const lantern of world.lanterns) if (inView(lantern.x, lantern.y, 60)) drawLantern(ctx, lantern, time);
  for (const mark of LANDMARKS) if (inView(mark.x, mark.y, 240) && LANDMARK_PAINTERS[mark.kind]) LANDMARK_PAINTERS[mark.kind](ctx, mark, G);
  for (const beacon of BEACONS) if (inView(beacon.x, beacon.y, 120)) drawBeacon(ctx, beacon, G);
  for (const shard of world.shards) if (!shard.taken && inView(shard.x, shard.y, 60)) drawShard(ctx, shard, time);
  for (const bramble of world.brambles) if (inView(bramble.x, bramble.y, bramble.r + 30)) drawBramble(ctx, bramble);
  const trees = world.trees.filter((t) => inView(t.x, t.y, t.r * 2 + 30)).sort((a, b) => a.y - b.y);
  for (const tree of trees) drawTree(ctx, tree);
  for (const rock of world.rocks) if (inView(rock.x, rock.y, rock.r + 24)) drawRock(ctx, rock);
  for (const town of TOWNS) { // name plaques: towns large, landmarks small
    if (!inView(town.x, town.y, 60)) continue;
    const near = dist(G.player.x, G.player.y, town.x, town.y) < 900;
    plaque(ctx, town.x, town.y - town.radius * 0.62, town.name, 25, near || G.shot ? 1 : 0.82);
  }
  for (const mark of LANDMARKS) if (inView(mark.x, mark.y, 40)) plaque(ctx, mark.x, mark.y + 92, mark.name, 16, 0.92);
  for (const beacon of BEACONS)
    if (inView(beacon.x, beacon.y, 40) && (dist(G.player.x, G.player.y, beacon.x, beacon.y) < 620 || G.shot))
      plaque(ctx, beacon.x, beacon.y + 58, beacon.name, 14, 0.85);
  if (G.objective) { // dashed route, light beam, pulsing golden ring
    const obj = G.objective;
    ctx.save(); ctx.strokeStyle = 'rgba(255,205,92,0.5)'; ctx.lineWidth = 4;
    ctx.setLineDash([16, 14]); ctx.lineDashOffset = -time * 60;
    ctx.beginPath(); ctx.moveTo(G.player.x, G.player.y); ctx.lineTo(obj.x, obj.y);
    ctx.stroke(); ctx.restore();
    if (inView(obj.x, obj.y, 220)) {
      const beam = ctx.createLinearGradient(obj.x, obj.y - 260, obj.x, obj.y);
      beam.addColorStop(0, 'rgba(255,214,110,0)'); beam.addColorStop(1, 'rgba(255,196,72,0.5)');
      ctx.fillStyle = beam; ctx.fillRect(obj.x - 13, obj.y - 260, 26, 260);
      const pulse = 34 + Math.sin(time * 3.4) * 8, bobY = obj.y - 54 + Math.sin(time * 2.8) * 7;
      ctx.strokeStyle = '#ffd25e'; ctx.lineWidth = 4.5; ctx.beginPath();
      ctx.ellipse(obj.x, obj.y + 6, pulse, pulse * 0.42, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,200,0.85)'; ctx.lineWidth = 2.4; ctx.beginPath();
      ctx.ellipse(obj.x, obj.y + 6, pulse * 0.62, pulse * 0.26, 0, 0, TAU); ctx.stroke();
      poly(ctx, [[obj.x - 13, bobY], [obj.x + 13, bobY], [obj.x, bobY + 22]], '#ffd25e');
      if (obj.label) plaque(ctx, obj.x, obj.y - 92 + Math.sin(time * 2.8) * 7, obj.label, 16);
    }
  }
  ctx.strokeStyle = 'rgba(43,32,22,0.35)'; ctx.lineWidth = 6; // world edge
  ctx.strokeRect(3, 3, WORLD_W - 6, WORLD_H - 6);
  ctx.restore();
}
