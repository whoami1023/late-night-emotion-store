// 《深夜情绪便利店》两个场景共用的规则、状态、云存档与画法。
import { createCloudProgress } from './cloud-progress.js';

export const W = 720;
export const H = 1560;
export const GRID = 4;
export const GRID_SIZE = GRID * GRID;

export const MOODS = [
  { id: 'angry', label: '有点烦躁', hint: '把烦心事捏成小星星', c1: '#ff7a7a', c2: '#ffb36b', icon: 'angry' },
  { id: 'tired', label: '有点疲惫', hint: '擦开雾玻璃，收下一句悄悄话', c1: '#7ad7ff', c2: '#8f9cff', icon: 'tired' },
  { id: 'happy', label: '有点小开心', hint: '把好心情摇成一杯热可可', c1: '#ffd166', c2: '#ff8fab', icon: 'happy' },
];

export const ENDINGS = [
  { id: 'pop-master', mood: 'angry', title: '消气泡泡冠军', quote: '今天的气，都被你捏成了小星星。', seal: '已消气' },
  { id: 'bubble-master', mood: 'angry', title: '深夜拆弹专家', quote: '烦心事拆开看，原来只是一团小棉花。', seal: '超淡定' },
  { id: 'late-wind', mood: 'tired', title: '被晚风接住的人', quote: '今晚不用赶路，慢慢走也会到家。', seal: '歇一歇' },
  { id: 'fog-collector', mood: 'tired', title: '雾里看花收藏家', quote: '擦开一点点雾，就看见一点点甜。', seal: '慢慢来' },
  { id: 'cocoa-king', mood: 'happy', title: '热可可续杯王', quote: '开心要趁热喝，还要分你一半。', seal: '甜度满格' },
  { id: 'sugar-over', mood: 'happy', title: '深夜甜度超标者', quote: '今晚的好心情，够甜到明天早上。', seal: '超开心' },
];

export const FEED_PHRASES = [
  '今天辛苦啦',
  '把烦心事留在这儿',
  '热可可马上好',
  '慢一点也没关系',
  '今晚也有人惦记你',
];

const STEP_TITLES = ['捏泡泡纸', '擦雾玻璃', '摇热可可'];
const STEP_HINTS = [
  '把烦心事一颗颗捏爆',
  '按住手指划过玻璃，擦开一句悄悄话',
  '连续点点杯子，把好心情摇成热可可',
];

export function stepIndex() {
  if (game.phase === 'bubble') return 0;
  if (game.phase === 'wipe') return 1;
  if (game.phase === 'shake') return 2;
  return -1;
}
export function stepInfo(index) {
  return { title: STEP_TITLES[index], hint: STEP_HINTS[index], index: index };
}
export function moodById(id) {
  return MOODS.find(function (m) { return m.id === id; }) || MOODS[0];
}
export function endingById(id) {
  return ENDINGS.find(function (e) { return e.id === id; }) || null;
}

export const game = {
  phase: 'mood',       // mood | bubble | wipe | shake | receipt
  mood: null,
  round: 0,
  progress: 0,
  targets: { bubble: 10, wipe: 10, shake: 10 },
  bubbles: [],
  cleared: [],
  receipt: null,
  flash: 0,
  feedPops: 0,
  feedLit: 0,
  feedPhrase: 0,
};

function makeBubbles() {
  return Array.from({ length: GRID_SIZE }, function () { return { popped: false, popT: 0 }; });
}
function makeCells() {
  return Array.from({ length: GRID_SIZE }, function () { return false; });
}
function targetsForRound(round) {
  const bonus = Math.min(6, round * 2);
  return { bubble: 10 + bonus, wipe: 10 + bonus, shake: 10 + bonus };
}
export function currentTarget() {
  return game.targets[game.phase] || 10;
}

export function startRound(moodId) {
  game.mood = moodById(moodId).id;
  game.phase = 'bubble';
  game.progress = 0;
  game.receipt = null;
  game.flash = 1.2;
  game.targets = targetsForRound(game.round);
  game.bubbles = makeBubbles();
  game.cleared = makeCells();
}

export function replay() {
  game.phase = 'mood';
  game.mood = null;
  game.progress = 0;
  game.receipt = null;
  game.flash = 0;
  game.bubbles = [];
  game.cleared = [];
}

function advance(store) {
  if (game.phase === 'bubble') {
    game.phase = 'wipe';
    game.progress = 0;
    game.cleared = makeCells();
  } else if (game.phase === 'wipe') {
    game.phase = 'shake';
    game.progress = 0;
  } else if (game.phase === 'shake') {
    settle(store);
    return;
  }
  game.flash = 1.2;
}

export function popBubble(index, store) {
  if (game.phase !== 'bubble') return false;
  const b = game.bubbles[index];
  if (!b || b.popped) return false;
  b.popped = true;
  b.popT = 0.3;
  game.progress += 1;
  if (game.progress >= currentTarget()) advance(store);
  return true;
}

export function clearCell(index, store) {
  if (game.phase !== 'wipe' || index < 0 || index >= GRID_SIZE) return false;
  if (game.cleared[index]) return false;
  game.cleared[index] = true;
  game.progress += 1;
  if (game.progress >= currentTarget()) advance(store);
  return true;
}

export function tapShake(store) {
  if (game.phase !== 'shake') return false;
  game.progress += 1;
  if (game.progress >= currentTarget()) advance(store);
  return true;
}

function settle(store) {
  const pool = ENDINGS.filter(function (e) { return e.mood === game.mood; });
  const ending = pool[(Math.random() * pool.length) | 0] || ENDINGS[0];
  game.receipt = ending;
  game.phase = 'receipt';
  game.flash = 1.2;
  game.round += 1;
  if (store && typeof store.unlockEnding === 'function') store.unlockEnding(ending.id);
}

export function popFeedBubble(store) {
  game.feedPops += 1;
  game.feedLit = Math.min(3, game.feedLit + 1);
  game.feedPhrase = (game.feedPhrase + 1) % FEED_PHRASES.length;
  return true;
}

export function tick(dt) {
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt);
  for (let i = 0; i < game.bubbles.length; i++) {
    const b = game.bubbles[i];
    if (b.popT > 0) b.popT = Math.max(0, b.popT - dt);
  }
}

// 同一玩家、同一作品共用云档：已解锁小票合集 + 累计到店次数。
export function createEmotionStore(onChange) {
  let endings = [];
  let visits = 0;
  const cloud = createCloudProgress(
    function () { return { endings: endings.slice(), visits: visits }; },
    function (record) {
      if (!record || !Array.isArray(record.endings) || !Number.isInteger(record.visits) || record.visits < 0) {
        throw new Error('无效存档');
      }
      const valid = new Set(ENDINGS.map(function (e) { return e.id; }));
      for (let i = 0; i < record.endings.length; i++) {
        const id = record.endings[i];
        if (valid.has(id) && endings.indexOf(id) < 0) endings.push(id);
      }
      if (record.visits > visits) visits = record.visits;
      if (typeof onChange === 'function') onChange();
    }
  );
  return {
    get endings() { return endings; },
    get visits() { return visits; },
    hasEnding(id) { return endings.indexOf(id) >= 0; },
    start: cloud.start,
    unlockEnding(id) {
      if (!ENDINGS.some(function (e) { return e.id === id; })) return;
      if (endings.indexOf(id) < 0) endings.push(id);
      visits += 1;
      cloud.changed();
    },
  };
}

// ---------------- 通用画法 ----------------
export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function text(ctx, font, str, x, y, size, color, weight) {
  ctx.fillStyle = color || '#ffffff';
  ctx.font = (weight ? weight + ' ' : '') + size + 'px ' + font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function inside(p, r) {
  return !!(r && p && p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height);
}

export function clipRect(ctx, r) {
  ctx.save();
  roundRect(ctx, r.x, r.y, r.width, r.height, r.r === undefined ? 28 : r.r);
  ctx.clip();
}

export function drawButton(ctx, app, rect, label, colors) {
  const c1 = colors && colors[0] || '#ff4f8b';
  const c2 = colors && colors[1] || '#ff9a62';
  const x = rect.x, y = rect.y, w = rect.width, h = rect.height;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  roundRect(ctx, x + 5, y + 5, w - 10, h - 10, (h - 10) / 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  if (typeof app.drawFittedText === 'function') {
    app.drawFittedText(ctx, label, x + w / 2, y + h / 2 - 1, w - 44, h - 28, {
      fontSize: Math.min(38, Math.round(h * 0.4)),
      minFontSize: 22,
      fontWeight: '700',
      fontFamily: app.font,
      maxLines: 1,
    });
  } else {
    text(ctx, app.font, label, x + w / 2, y + h / 2, Math.min(38, Math.round(h * 0.4)), '#ffffff', '700');
  }
}

export function drawBubbleFace(ctx, cx, cy, r, moodColor, wobble) {
  ctx.save();
  ctx.translate(cx, cy);
  if (wobble) ctx.rotate(Math.sin(wobble) * 0.06);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.28, moodColor);
  g.addColorStop(1, 'rgba(255,255,255,0.30)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-r * 0.28, -r * 0.3, r * 0.38, Math.PI * 1.05, Math.PI * 1.45);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  ctx.arc(-r * 0.12, r * 0.02, r * 0.07, 0, Math.PI * 2);
  ctx.arc(r * 0.12, r * 0.02, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, r * 0.08, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

export function drawNightBackground(ctx, canvas, scene) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
  if (scene === 'feed') {
    g.addColorStop(0, '#0a0d24');
    g.addColorStop(0.55, '#1b1238');
    g.addColorStop(1, '#2a1638');
  } else {
    g.addColorStop(0, '#0c1028');
    g.addColorStop(0.55, '#1a1538');
    g.addColorStop(1, '#25172f');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
