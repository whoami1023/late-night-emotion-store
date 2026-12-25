// 详情页场景：选心情 → 捏泡泡纸 → 擦雾玻璃 → 摇热可可 → 情绪小票。
// Feed 与详情页共用 emotion.js 里的 game 状态，切页再回来会接着当前进度。
import {
  game, MOODS, ENDINGS, GRID, GRID_SIZE, W, H,
  moodById, stepInfo, stepIndex, currentTarget,
  startRound, replay, popBubble, clearCell, tapShake, tick,
  roundRect, text, inside, drawButton, drawBubbleFace, drawNightBackground,
} from '../emotion.js';

const MAX_SPARKS = 72;

export function createScene() {
  let app = null;
  let dragId = null;
  let sparks = [];
  let t = 0;
  let pulse = 0;
  let cachedBox = null;
  let cachedMetrics = null;

  function metrics() {
    const box = app.box;
    const safe = app.safe || box;
    if (cachedBox === box && cachedMetrics && cachedMetrics.safe === safe) return cachedMetrics;
    const cx = (safe.left + safe.right) / 2;
    const band = typeof app.centeredBand === 'function'
      ? app.centeredBand(safe.top, safe.top + 220)
      : { left: safe.left, right: safe.right, width: safe.right - safe.left, cx: cx };
    const headTop = safe.top + 12;
    const titleY = headTop + 56;
    const subY = headTop + 114;
    const barY = box.top + 190;
    const panelSize = Math.max(240, Math.min(448, box.right - box.left - 20));
    const panelX = cx - panelSize / 2;
    const panelY = box.top + 246;
    const cell = panelSize / GRID;
    const panel = { x: panelX, y: panelY, width: panelSize, height: panelSize, cell: cell };
    const placeHit = typeof app.placeCenteredHitbox === 'function'
      ? function (opts) { return app.placeCenteredHitbox(opts); }
      : function (opts) {
          const w = Math.min(opts.width, box.right - box.left);
          const h = Math.min(opts.height, box.bottom - box.top);
          const y = Math.max(box.top, Math.min((opts.preferredY || (box.top + box.bottom) / 2) - h / 2, box.bottom - (opts.bottomGap || 0) - h));
          return { x: cx - w / 2, y: y, width: w, height: h, cx: cx, cy: y + h / 2 };
        };
    const cards = [];
    const cardW = Math.min(500, box.right - box.left);
    const cardH = 138;
    const gap = 22;
    const cardsTop = box.top + 226;
    for (let i = 0; i < MOODS.length; i++) {
      const cy = cardsTop + i * (cardH + gap) + cardH / 2;
      const r = placeHit({ width: cardW, height: cardH, preferredY: cy, hardMinWidth: 240, minHeight: 88, bottomGap: 12 });
      cards.push({ x: r.x, y: r.y, width: r.width, height: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 });
    }
    const cup = placeHit({
      width: Math.min(380, box.right - box.left),
      height: 380,
      preferredY: box.top + 430,
      hardMinWidth: 240,
      minHeight: 260,
      bottomGap: 20,
    });
    const replayBtn = placeHit({
      width: Math.min(380, box.right - box.left),
      height: 94,
      preferredY: box.bottom - 64,
      bottomGap: 12,
      hardMinWidth: 220,
      minHeight: 88,
    });
    const cardW2 = Math.min(500, box.right - box.left);
    const cardH2 = Math.max(360, Math.min(640, box.bottom - box.top - 330));
    const receiptCard = {
      x: cx - cardW2 / 2,
      y: box.top + 150,
      width: cardW2,
      height: cardH2,
    };
    const hintY = Math.min(box.bottom - 50, panelY + panelSize + 64);
    cachedBox = box;
    cachedMetrics = {
      box: box,
      safe: safe,
      cx: cx,
      band: band,
      titleY: titleY,
      subY: subY,
      barY: barY,
      panel: panel,
      cards: cards,
      cup: cup,
      replayBtn: replayBtn,
      receiptCard: receiptCard,
      hintY: hintY,
      barW: Math.min(420, box.right - box.left - 24),
    };
    return cachedMetrics;
  }

  function addSparks(x, y, color, count) {
    if (sparks.length > MAX_SPARKS - count) sparks.splice(0, sparks.length - (MAX_SPARKS - count));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 90 + Math.random() * 180;
      sparks.push({
        x: x, y: y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 40,
        life: 0.55,
        max: 0.55,
        color: color,
        size: 3 + Math.random() * 4,
      });
    }
  }

  function drawSparks(ctx) {
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i];
      const a = Math.max(0, s.life / s.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function moodColor() {
    return game.mood ? moodById(game.mood).c1 : '#ff9a62';
  }

  function drawTop(ctx, m, title, sub) {
    ctx.fillStyle = '#ffffff';
    if (typeof app.drawFittedText === 'function') {
      app.drawFittedText(ctx, title, m.cx, m.titleY, m.band.width - 40, 66, {
        fontSize: 46, minFontSize: 30, fontWeight: '700', fontFamily: app.font, maxLines: 1,
      });
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      app.drawFittedText(ctx, sub, m.cx, m.subY, m.band.width - 36, 40, {
        fontSize: 26, minFontSize: 18, fontFamily: app.font, maxLines: 1,
      });
    } else {
      text(ctx, app.font, title, m.cx, m.titleY, 44, '#ffffff', '700');
      text(ctx, app.font, sub, m.cx, m.subY, 26, 'rgba(255,255,255,0.78)');
    }
  }

  function drawProgress(ctx, m, mood, label, ratio) {
    const w = m.barW;
    const x = m.cx - w / 2;
    const y = m.barY;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, x, y, w, 18, 9); ctx.fill();
    const fillW = Math.max(18, w * Math.max(0, Math.min(1, ratio)));
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, mood.c1);
    g.addColorStop(1, mood.c2);
    ctx.fillStyle = g;
    roundRect(ctx, x, y, fillW, 18, 9); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    text(ctx, app.font, label, m.cx, y - 22, 24, 'rgba(255,255,255,0.86)');
  }

  function drawMoodScreen(ctx, m) {
    drawTop(ctx, m, '今晚，你是什么心情？', '选一个最接近的，推门进店');
    for (let i = 0; i < MOODS.length; i++) {
      const mood = MOODS[i];
      const r = m.cards[i];
      const g = ctx.createLinearGradient(r.x, r.y, r.x + r.width, r.y + r.height);
      g.addColorStop(0, 'rgba(255,255,255,0.14)');
      g.addColorStop(1, 'rgba(255,255,255,0.06)');
      ctx.fillStyle = g;
      roundRect(ctx, r.x, r.y, r.width, r.height, 30); ctx.fill();
      ctx.strokeStyle = mood.c1 + '99';
      ctx.lineWidth = 3;
      roundRect(ctx, r.x + 2, r.y + 2, r.width - 4, r.height - 4, 28); ctx.stroke();
      const iconX = r.x + 72;
      ctx.fillStyle = mood.c1 + '33';
      ctx.beginPath(); ctx.arc(iconX, r.cy, 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = mood.c1;
      ctx.beginPath(); ctx.arc(iconX, r.cy, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(iconX - 8, r.cy - 5, 4, 0, Math.PI * 2);
      ctx.arc(iconX + 8, r.cy - 5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (i === 2) ctx.arc(iconX, r.cy + 2, 9, 0.05 * Math.PI, 0.95 * Math.PI);
      else if (i === 0) ctx.arc(iconX, r.cy + 14, 9, 1.1 * Math.PI, 1.9 * Math.PI);
      else ctx.moveTo(iconX - 8, r.cy + 8), ctx.lineTo(iconX + 8, r.cy + 8);
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 38px ' + app.font;
      ctx.fillText(mood.label, r.x + 134, r.cy - 20);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '24px ' + app.font;
      ctx.fillText(mood.hint, r.x + 134, r.cy + 28);
      const unlocked = ENDINGS.filter(function (e) { return e.mood === mood.id && app.store.hasEnding(e.id); }).length;
      text(ctx, app.font, unlocked + '/2', r.x + r.width - 42, r.cy, 24, 'rgba(255,255,255,0.62)');
    }
    const count = app.store.endings.length;
    text(ctx, app.font, '已收集 ' + count + ' / 6 张情绪小票', m.cx, Math.min(m.box.bottom - 40, m.cards[2].y + m.cards[2].height + 66), 26, 'rgba(255,255,255,0.7)');
  }

  function drawBubbleStep(ctx, m) {
    const mood = moodById(game.mood);
    const info = stepInfo(0);
    const target = currentTarget();
    drawTop(ctx, m, '第 1 / 3 步 · ' + info.title, info.hint);
    drawProgress(ctx, m, mood, '已捏破 ' + game.progress + ' / ' + target, game.progress / target);
    const p = m.panel;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(ctx, p.x, p.y, p.width, p.height, 34); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    roundRect(ctx, p.x, p.y, p.width, p.height, 34); ctx.stroke();
    const r = p.cell * 0.39;
    for (let i = 0; i < GRID_SIZE; i++) {
      const col = i % GRID;
      const row = Math.floor(i / GRID);
      const cx = p.x + (col + 0.5) * p.cell;
      const cy = p.y + (row + 0.5) * p.cell;
      const b = game.bubbles[i];
      if (b && b.popped) {
        const fade = Math.max(0, b.popT / 0.3);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.06 + fade * 0.12).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2); ctx.fill();
        if (fade > 0) {
          ctx.strokeStyle = 'rgba(255,255,255,' + (fade * 0.7).toFixed(2) + ')';
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(cx, cy, r + (1 - fade) * 26, 0, Math.PI * 2); ctx.stroke();
        }
      } else {
        ctx.fillStyle = mood.c1 + '22';
        ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0, Math.PI * 2); ctx.fill();
        drawBubbleFace(ctx, cx, cy, r, mood.c1, t + i);
      }
    }
    text(ctx, app.font, '点按泡泡，捏破 ' + target + ' 个就进入下一步', m.cx, m.hintY, 26, 'rgba(255,255,255,0.75)');
  }

  function drawWipeStep(ctx, m) {
    const mood = moodById(game.mood);
    const info = stepInfo(1);
    const target = currentTarget();
    drawTop(ctx, m, '第 2 / 3 步 · ' + info.title, info.hint);
    drawProgress(ctx, m, mood, '已擦开 ' + game.progress + ' / ' + target + ' 格', game.progress / target);
    const p = m.panel;
    ctx.save();
    roundRect(ctx, p.x, p.y, p.width, p.height, 34);
    ctx.clip();
    const glass = ctx.createLinearGradient(p.x, p.y, p.x + p.width, p.y + p.height);
    glass.addColorStop(0, '#ffe4b8');
    glass.addColorStop(0.55, '#ffb9c9');
    glass.addColorStop(1, '#9ac7ff');
    ctx.fillStyle = glass;
    ctx.fillRect(p.x, p.y, p.width, p.height);
    ctx.fillStyle = 'rgba(60, 40, 90, 0.75)';
    ctx.beginPath();
    ctx.arc(p.x + p.width * 0.73, p.y + p.height * 0.28, p.width * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(p.x + p.width * 0.73, p.y + p.height * 0.28, p.width * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '700 34px ' + app.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('今晚也辛苦了', p.x + p.width / 2, p.y + p.height * 0.62);
    for (let i = 0; i < GRID_SIZE; i++) {
      if (game.cleared[i]) continue;
      const col = i % GRID;
      const row = Math.floor(i / GRID);
      const x = p.x + col * p.cell + 3;
      const y = p.y + row * p.cell + 3;
      const w = p.cell - 6;
      const h = p.cell - 6;
      const fog = ctx.createLinearGradient(x, y, x + w, y + h);
      fog.addColorStop(0, 'rgba(214, 232, 255, 0.88)');
      fog.addColorStop(0.5, 'rgba(176, 205, 240, 0.80)');
      fog.addColorStop(1, 'rgba(198, 222, 252, 0.86)');
      ctx.fillStyle = fog;
      roundRect(ctx, x, y, w, h, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.2, y + h * 0.7);
      ctx.lineTo(x + w * 0.7, y + h * 0.22);
      ctx.stroke();
    }
    for (let i = 0; i < GRID_SIZE; i++) {
      if (!game.cleared[i]) continue;
      const col = i % GRID;
      const row = Math.floor(i / GRID);
      const cx = p.x + (col + 0.5) * p.cell;
      const cy = p.y + (row + 0.5) * p.cell;
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(cx - 14, cy - 16, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 18, cy + 14, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 5;
    roundRect(ctx, p.x, p.y, p.width, p.height, 34); ctx.stroke();
    text(ctx, app.font, '按住手指划过雾面，擦开 ' + target + ' 格', m.cx, m.hintY, 26, 'rgba(255,255,255,0.75)');
  }

  function drawShakeStep(ctx, m) {
    const mood = moodById(game.mood);
    const info = stepInfo(2);
    const target = currentTarget();
    const ratio = Math.max(0, Math.min(1, game.progress / target));
    drawTop(ctx, m, '第 3 / 3 步 · ' + info.title, info.hint);
    drawProgress(ctx, m, mood, '已摇 ' + game.progress + ' / ' + target + ' 下', ratio);
    const r = m.cup;
    ctx.save();
    const tilt = Math.sin(t * 28) * 0.04 * (pulse / 0.2);
    ctx.translate(r.cx, r.cy);
    ctx.rotate(tilt);
    ctx.translate(-r.cx, -r.cy);
    // 蒸汽。
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const sx = r.cx - 56 + i * 56;
      const off = Math.sin(t * 2.2 + i) * 8;
      ctx.beginPath();
      ctx.moveTo(sx, r.y + 54);
      ctx.quadraticCurveTo(sx - 18 + off, r.y + 24, sx + off, r.y - 4);
      ctx.stroke();
    }
    // 杯身。
    const cupW = Math.min(r.width * 0.82, 300);
    const cupH = 232;
    const cupX = r.cx - cupW / 2;
    const cupY = r.y + 92;
    ctx.fillStyle = '#fff4e2';
    ctx.beginPath();
    ctx.moveTo(cupX, cupY);
    ctx.lineTo(cupX + cupW, cupY);
    ctx.quadraticCurveTo(cupX + cupW - 14, cupY + cupH, r.cx, cupY + cupH);
    ctx.quadraticCurveTo(cupX + 14, cupY + cupH, cupX, cupY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 80, 60, 0.35)';
    ctx.lineWidth = 4;
    ctx.stroke();
    // 杯里的热可可随点击上涨。
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cupX, cupY);
    ctx.lineTo(cupX + cupW, cupY);
    ctx.quadraticCurveTo(cupX + cupW - 14, cupY + cupH, r.cx, cupY + cupH);
    ctx.quadraticCurveTo(cupX + 14, cupY + cupH, cupX, cupY);
    ctx.closePath();
    ctx.clip();
    const level = cupY + cupH - Math.max(28, (cupH - 26) * ratio);
    const cocoa = ctx.createLinearGradient(0, level, 0, cupY + cupH);
    cocoa.addColorStop(0, '#b97955');
    cocoa.addColorStop(1, '#7a4a38');
    ctx.fillStyle = cocoa;
    ctx.beginPath();
    ctx.moveTo(cupX, level + Math.sin(t * 5) * 3);
    ctx.quadraticCurveTo(r.cx, level - 10, cupX + cupW, level + Math.sin(t * 5 + 1) * 3);
    ctx.lineTo(cupX + cupW, cupY + cupH + 10);
    ctx.lineTo(cupX, cupY + cupH + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 4; i++) {
      const bx = cupX + 40 + ((i * 61 + game.progress * 17) % (cupW - 70));
      const by = cupY + cupH - 18 - ((t * 40 + i * 37) % Math.max(40, cupY + cupH - level - 20));
      ctx.beginPath(); ctx.arc(bx, by, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // 杯把。
    ctx.strokeStyle = '#fff4e2';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(cupX + cupW + 2, cupY + 96, 44, -0.45 * Math.PI, 0.45 * Math.PI);
    ctx.stroke();
    // 杯身表情。
    const faceY = cupY + 64;
    ctx.fillStyle = 'rgba(90, 55, 45, 0.72)';
    ctx.beginPath();
    ctx.arc(r.cx - 34, faceY, 7, 0, Math.PI * 2);
    ctx.arc(r.cx + 34, faceY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 55, 45, 0.72)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(r.cx, faceY + 6, 24, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
    ctx.restore();
    // 提示小手。
    const bob = Math.sin(t * 4) * 8;
    text(ctx, app.font, '点这里', r.cx, cupY + cupH + 44 + bob, 26, 'rgba(255,255,255,0.8)');
    text(ctx, app.font, '连续点点杯子，摇出热可可', m.cx, m.hintY, 26, 'rgba(255,255,255,0.75)');
  }

  function drawReceipt(ctx, m) {
    const ending = game.receipt;
    if (!ending) return;
    const mood = moodById(ending.mood);
    const card = m.receiptCard;
    drawTop(ctx, m, '你的深夜情绪小票', '收好这张小票，今晚好梦');
    const paper = ctx.createLinearGradient(0, card.y, 0, card.y + card.height);
    paper.addColorStop(0, '#fff8ec');
    paper.addColorStop(1, '#ffe9dc');
    ctx.fillStyle = paper;
    roundRect(ctx, card.x, card.y, card.width, card.height, 28); ctx.fill();
    ctx.strokeStyle = 'rgba(120, 70, 80, 0.16)';
    ctx.lineWidth = 3;
    roundRect(ctx, card.x, card.y, card.width, card.height, 28); ctx.stroke();
    // 顶部店名与锯齿装饰。
    ctx.fillStyle = 'rgba(90, 55, 70, 0.62)';
    text(ctx, app.font, '深夜情绪便利店 · EMOTION RECEIPT', card.x + card.width / 2, card.y + 54, 22, 'rgba(90, 55, 70, 0.62)', '700');
    ctx.strokeStyle = 'rgba(120, 70, 80, 0.25)';
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(card.x + 36, card.y + 92);
    ctx.lineTo(card.x + card.width - 36, card.y + 92);
    ctx.stroke();
    ctx.setLineDash([]);
    // 称号印章。
    const sealX = card.x + card.width - 88;
    const sealY = card.y + 164;
    ctx.fillStyle = mood.c1 + '22';
    ctx.beginPath(); ctx.arc(sealX, sealY, 58, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = mood.c1;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(sealX, sealY, 54, 0, Math.PI * 2); ctx.stroke();
    text(ctx, app.font, ending.seal, sealX, sealY, 24, mood.c1, '700');
    // 称号与文案。
    ctx.fillStyle = '#3d2433';
    if (typeof app.drawFittedText === 'function') {
      app.drawFittedText(ctx, ending.title, card.x + (card.width - 132) / 2, card.y + 158, card.width - 172, 110, {
        fontSize: 42, minFontSize: 28, fontWeight: '700', fontFamily: app.font, maxLines: 2, lineHeight: 1.15,
      });
      ctx.fillStyle = '#6c4b5c';
      app.drawFittedText(ctx, '「' + ending.quote + '」', card.x + card.width / 2, card.y + 300, card.width - 84, 130, {
        fontSize: 28, minFontSize: 20, fontFamily: app.font, maxLines: 3, lineHeight: 1.45,
      });
    } else {
      text(ctx, app.font, ending.title, card.x + 60, card.y + 158, 40, '#3d2433', '700');
      text(ctx, app.font, ending.quote, card.x + card.width / 2, card.y + 300, 26, '#6c4b5c');
    }
    const moodLabel = moodById(game.mood).label;
    text(ctx, app.font, '今晚心情：' + moodLabel + '　·　到店次数：' + app.store.visits, card.x + card.width / 2, card.y + card.height - 152, 24, 'rgba(90, 55, 70, 0.72)');
    // 收集进度圆点。
    const total = ENDINGS.length;
    const dotY = card.y + card.height - 96;
    const gap = 44;
    const startX = card.x + card.width / 2 - ((total - 1) * gap) / 2;
    for (let i = 0; i < total; i++) {
      const got = app.store.hasEnding(ENDINGS[i].id);
      const dx = startX + i * gap;
      ctx.fillStyle = got ? moodById(ENDINGS[i].mood).c1 : 'rgba(120, 80, 90, 0.18)';
      ctx.beginPath(); ctx.arc(dx, dotY, 11, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, app.font, '已收集 ' + app.store.endings.length + ' / ' + total + ' 张情绪小票', card.x + card.width / 2, card.y + card.height - 50, 24, 'rgba(90, 55, 70, 0.74)');
    drawButton(ctx, app, m.replayBtn, '再来一局', ['#ff4f8b', '#ff9a62']);
  }

  function clearAt(p, m) {
    if (game.phase !== 'wipe') return;
    const panel = m.panel;
    if (p.x < panel.x || p.x > panel.x + panel.width || p.y < panel.y || p.y > panel.y + panel.height) return;
    const col = Math.floor((p.x - panel.x) / panel.cell);
    const row = Math.floor((p.y - panel.y) / panel.cell);
    let changed = false;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = col + dc;
        const r = row + dr;
        if (c < 0 || r < 0 || c >= GRID || r >= GRID) continue;
        const cx = panel.x + (c + 0.5) * panel.cell;
        const cy = panel.y + (r + 0.5) * panel.cell;
        if (Math.hypot(p.x - cx, p.y - cy) > panel.cell * 0.78) continue;
        if (game.phase !== 'wipe') break;
        if (clearCell(r * GRID + c, app.store)) {
          changed = true;
          addSparks(cx, cy, '#bfe6ff', 4);
        }
      }
      if (game.phase !== 'wipe') break;
    }
    if (changed) {
      if (typeof app.vibrate === 'function') app.vibrate();
      app.invalidate();
    }
  }

  return {
    mount(hostApp) {
      app = hostApp;
      dragId = null;
      sparks = [];
      pulse = 0;
      cachedBox = null;
      cachedMetrics = null;
    },
    unmount() {
      app = null;
      dragId = null;
      sparks = [];
      pulse = 0;
      cachedBox = null;
      cachedMetrics = null;
    },
    cancelPress() {
      dragId = null;
    },
    onLayout() {
      dragId = null;
      cachedBox = null;
      cachedMetrics = null;
    },
    update(dt) {
      t += dt;
      pulse = Math.max(0, pulse - dt);
      tick(dt);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 360 * dt;
      }
      return true;
    },
    onPointer(type, p, e) {
      if (!app || !app.box || !p) return;
      const m = metrics();
      if (game.phase === 'mood') {
        if (type !== 'pointerdown') return;
        for (let i = 0; i < MOODS.length; i++) {
          if (!inside(p, m.cards[i])) continue;
          startRound(MOODS[i].id);
          if (typeof app.vibrate === 'function') app.vibrate();
          app.invalidate();
          return;
        }
        return;
      }
      if (game.phase === 'bubble') {
        if (type !== 'pointerdown') return;
        const pnl = m.panel;
        if (p.x < pnl.x || p.x > pnl.x + pnl.width || p.y < pnl.y || p.y > pnl.y + pnl.height) return;
        const col = Math.floor((p.x - pnl.x) / pnl.cell);
        const row = Math.floor((p.y - pnl.y) / pnl.cell);
        if (col < 0 || row < 0 || col >= GRID || row >= GRID) return;
        const index = row * GRID + col;
        const cx = pnl.x + (col + 0.5) * pnl.cell;
        const cy = pnl.y + (row + 0.5) * pnl.cell;
        if (Math.hypot(p.x - cx, p.y - cy) > pnl.cell * 0.48) return;
        const mood = moodById(game.mood);
        if (popBubble(index, app.store)) {
          addSparks(cx, cy, mood.c2, 8);
          if (typeof app.vibrate === 'function') app.vibrate();
          app.invalidate();
        }
        return;
      }
      if (game.phase === 'wipe') {
        if (type === 'pointerdown') {
          const pnl = m.panel;
          if (p.x < pnl.x || p.x > pnl.x + pnl.width || p.y < pnl.y || p.y > pnl.y + pnl.height) return;
          dragId = e.pointerId;
          clearAt(p, m);
          return;
        }
        if (e.pointerId !== dragId) return;
        if (type === 'pointermove') clearAt(p, m);
        else dragId = null;
        return;
      }
      if (game.phase === 'shake') {
        if (type !== 'pointerdown') return;
        if (!inside(p, m.cup)) return;
        pulse = 0.2;
        if (tapShake(app.store)) {
          addSparks(m.cup.cx + (Math.random() - 0.5) * 120, m.cup.y + 120, '#ffd9a0', 5);
          if (typeof app.vibrate === 'function') app.vibrate();
          app.invalidate();
        }
        return;
      }
      if (game.phase === 'receipt') {
        if (type !== 'pointerdown') return;
        if (!inside(p, m.replayBtn)) return;
        replay();
        if (typeof app.vibrate === 'function') app.vibrate();
        app.invalidate();
      }
    },
    render(ctx) {
      if (!app) return;
      drawNightBackground(ctx, app.canvas, 'detail');
      if (!app.box) return;
      const m = metrics();
      app.applyDesignTransform(ctx);
      // 背景光晕与装饰，铺满全屏，不做画中画内容框。
      const glow = ctx.createRadialGradient(m.cx, m.box.top + 380, 40, m.cx, m.box.top + 380, 560);
      glow.addColorStop(0, 'rgba(255, 160, 190, 0.14)');
      glow.addColorStop(1, 'rgba(255, 160, 190, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(70 + i * 84, 110 + (i % 3) * 36, 2 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      if (game.phase === 'mood') drawMoodScreen(ctx, m);
      else if (game.phase === 'bubble') drawBubbleStep(ctx, m);
      else if (game.phase === 'wipe') drawWipeStep(ctx, m);
      else if (game.phase === 'shake') drawShakeStep(ctx, m);
      else if (game.phase === 'receipt') drawReceipt(ctx, m);
      drawSparks(ctx);
    },
  };
}
