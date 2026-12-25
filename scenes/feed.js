// Feed 场景：只用独立单击。点破情绪泡泡，窗户亮起，再点「推门进店」进入详情页。
import {
  game, MOODS, FEED_PHRASES, W, H, tick, popFeedBubble,
  roundRect, text, inside, drawButton, drawBubbleFace, drawNightBackground,
} from '../emotion.js';

const TAP_SLOP = 22;
const TAP_TIME = 750;
const SLOTS = [
  [0.17, 0.16],
  [0.83, 0.15],
  [0.50, 0.44],
  [0.18, 0.76],
  [0.82, 0.74],
];
const RADIUS = 48;

export function createScene() {
  let app = null;
  let press = null;
  let bubbles = SLOTS.map(function (_, i) { return { popT: 0, respawn: 0, color: i % MOODS.length }; });
  let t = 0;
  let cachedBox = null;
  let cachedMetrics = null;

  function metrics() {
    const box = app.box;
    const safe = app.safe || box;
    if (cachedBox === box && cachedMetrics && cachedMetrics.safe === safe) return cachedMetrics;
    const cx = (safe.left + safe.right) / 2;
    const band = typeof app.centeredBand === 'function'
      ? app.centeredBand(safe.top, safe.top + 230)
      : { left: safe.left, right: safe.right, width: safe.right - safe.left, cx: cx };
    const headTop = safe.top + 12;
    const placeHit = typeof app.placeCenteredHitbox === 'function'
      ? function (opts) { return app.placeCenteredHitbox(opts); }
      : function (opts) {
          const w = Math.min(opts.width, safe.right - safe.left);
          const h = opts.height;
          const y = safe.bottom - (opts.bottomGap || 0) - h;
          return { x: cx - w / 2, y: y, width: w, height: h, cx: cx, cy: y + h / 2 };
        };
    const entry = placeHit({
      width: Math.min(480, box.right - box.left + 36),
      height: 96,
      preferredY: safe.bottom - 70,
      bottomGap: 12,
      hardMinWidth: 240,
      minHeight: 88,
    });
    const fieldTop = box.top + 272;
    const fieldBottom = Math.max(fieldTop + 220, entry.y - 76);
    cachedBox = box;
    cachedMetrics = {
      box: box,
      safe: safe,
      cx: cx,
      band: band,
      titleY: headTop + 74,
      subY: headTop + 142,
      phraseY: box.top + 228,
      field: { left: box.left + 44, right: box.right - 44, top: fieldTop, bottom: fieldBottom },
      entry: entry,
    };
    return cachedMetrics;
  }

  function bubbleCenter(m, i) {
    const x = m.field.left + (m.field.right - m.field.left) * SLOTS[i][0] + Math.sin(t * 0.9 + i * 1.7) * 7;
    const y = m.field.top + (m.field.bottom - m.field.top) * SLOTS[i][1] + Math.cos(t * 1.1 + i * 0.8) * 6;
    return { x: x, y: y };
  }

  function hitBubble(p, m) {
    for (let i = 0; i < bubbles.length; i++) {
      if (bubbles[i].respawn > 0) continue;
      const c = bubbleCenter(m, i);
      if (Math.hypot(p.x - c.x, p.y - c.y) <= RADIUS + 8) return i;
    }
    return -1;
  }

  function popOne(i) {
    const b = bubbles[i];
    if (!b || b.respawn > 0) return;
    b.popT = 0.34;
    b.respawn = 0.95;
    popFeedBubble(app.store);
    if (typeof app.vibrate === 'function') app.vibrate();
  }

  function drawWorld(ctx, m) {
    // 夜空、星星和月亮铺满整个视口。
    const stars = [
      [88, 150, 3], [190, 96, 2], [320, 128, 2], [520, 108, 3], [642, 172, 2],
      [70, 430, 2], [656, 420, 3], [140, 560, 2], [605, 548, 2], [252, 80, 2],
    ];
    for (let i = 0; i < stars.length; i++) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + 0.25 * Math.sin(t * 1.4 + i)).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(stars[i][0], stars[i][1], stars[i][2], 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 226, 150, 0.92)';
    ctx.beginPath();
    ctx.arc(590, 165, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 226, 150, 0.16)';
    ctx.beginPath();
    ctx.arc(590, 165, 96, 0, Math.PI * 2);
    ctx.fill();

    // 远处楼影。
    ctx.fillStyle = '#17142e';
    roundRect(ctx, 20, 640, 130, 620, 16); ctx.fill();
    roundRect(ctx, 570, 700, 130, 560, 16); ctx.fill();
    ctx.fillStyle = 'rgba(255, 200, 120, 0.22)';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillRect(42 + c * 48, 700 + r * 90, 24, 34);
        ctx.fillRect(594 + c * 48, 758 + r * 90, 24, 34);
      }
    }

    // 便利店主体。
    const shopX = 64, shopY = 590, shopW = 592, shopH = 700;
    const shop = ctx.createLinearGradient(0, shopY, 0, shopY + shopH);
    shop.addColorStop(0, '#2c2554');
    shop.addColorStop(1, '#191633');
    ctx.fillStyle = shop;
    roundRect(ctx, shopX, shopY, shopW, shopH, 26); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 190, 120, 0.35)';
    ctx.lineWidth = 4;
    roundRect(ctx, shopX + 4, shopY + 4, shopW - 8, shopH - 8, 24); ctx.stroke();

    // 雨棚条纹。
    const awnY = shopY + 40, awnH = 86, stripes = 8, sw = shopW / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ff6a8e' : '#ffe3c2';
      ctx.beginPath();
      ctx.moveTo(shopX + i * sw, awnY);
      ctx.lineTo(shopX + (i + 1) * sw, awnY);
      ctx.lineTo(shopX + (i + 1) * sw - 10, awnY + awnH);
      ctx.lineTo(shopX + (i + 1) * sw - 28, awnY + awnH);
      ctx.lineTo(shopX + i * sw + 28, awnY + awnH);
      ctx.lineTo(shopX + i * sw + 10, awnY + awnH);
      ctx.closePath();
      ctx.fill();
    }

    // 三扇橱窗，按照点破泡泡的数量依次亮起。
    const winY = 810, winW = 150, winH = 250;
    const winXs = [100, 286, 472];
    for (let i = 0; i < 3; i++) {
      const lit = game.feedLit > i;
      const wx = winXs[i];
      ctx.fillStyle = lit ? 'rgba(255, 205, 125, 0.95)' : 'rgba(70, 76, 120, 0.55)';
      roundRect(ctx, wx, winY, winW, winH, 18); ctx.fill();
      if (lit) {
        const glow = ctx.createRadialGradient(wx + winW / 2, winY + winH * 0.45, 10, wx + winW / 2, winY + winH * 0.45, 210);
        glow.addColorStop(0, 'rgba(255, 214, 140, 0.35)');
        glow.addColorStop(1, 'rgba(255, 214, 140, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(wx + winW / 2, winY + winH * 0.45, 210, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 5;
      roundRect(ctx, wx, winY, winW, winH, 18); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(wx + 12, winY + 20, 8, winH - 40);
    }

    // 店门与地垫。
    ctx.fillStyle = '#3d336b';
    roundRect(ctx, 300, 1108, 150, 180, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 190, 120, 0.7)';
    ctx.lineWidth = 4;
    roundRect(ctx, 300, 1108, 150, 180, 16); ctx.stroke();
    ctx.fillStyle = '#ffcf7a';
    ctx.beginPath(); ctx.arc(428, 1200, 6, 0, Math.PI * 2); ctx.fill();

    // 霓虹招牌。
    const band = m.band;
    const signX = Math.max(36, band.left + 10);
    const signW = Math.min(W - 72, Math.max(300, band.width - 20));
    const signY = m.safe.top + 24;
    ctx.fillStyle = 'rgba(20, 16, 48, 0.86)';
    roundRect(ctx, signX, signY, signW, 188, 30); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 110, 160, 0.8)';
    ctx.lineWidth = 4;
    roundRect(ctx, signX + 5, signY + 5, signW - 10, 178, 26); ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 220, 255, 0.3)';
    ctx.lineWidth = 10;
    roundRect(ctx, signX - 2, signY - 2, signW + 4, 192, 32); ctx.stroke();
  }

  return {
    mount(hostApp) {
      app = hostApp;
      press = null;
      cachedBox = null;
      cachedMetrics = null;
      bubbles = SLOTS.map(function (_, i) { return { popT: 0, respawn: 0, color: i % MOODS.length }; });
    },
    unmount() {
      app = null;
      press = null;
    },
    cancelPress() {
      press = null;
    },
    onLayout() {
      press = null;
      cachedBox = null;
      cachedMetrics = null;
    },
    update(dt) {
      t += dt;
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (b.popT > 0) b.popT = Math.max(0, b.popT - dt);
        if (b.respawn > 0) {
          b.respawn -= dt;
          if (b.respawn <= 0) {
            b.respawn = 0;
            b.popT = 0;
            b.color = (b.color + 1) % MOODS.length;
          }
        }
      }
      tick(dt);
      return true;
    },
    onPointer(type, p, e) {
      if (!app || !app.box || !p) return;
      const m = metrics();
      if (type === 'pointerdown') {
        if (press) return;
        const idx = hitBubble(p, m);
        const onEntry = inside(p, m.entry);
        if (idx >= 0 || onEntry) {
          press = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            time: e.timeStamp,
            idx: idx,
            entry: onEntry,
          };
        }
        return;
      }
      if (!press || e.pointerId !== press.id) return;
      if (type === 'pointermove') {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) press = null;
        return;
      }
      if (type === 'pointerup') {
        const held = e.timeStamp - press.time;
        const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
        const target = press;
        press = null;
        if (held > TAP_TIME || moved > TAP_SLOP) return;
        if (target.entry && inside(p, m.entry)) return 'enter-detail';
        if (target.idx >= 0 && bubbles[target.idx] && bubbles[target.idx].respawn <= 0) popOne(target.idx);
        return;
      }
      if (type === 'pointercancel') press = null;
    },
    render(ctx) {
      if (!app) return;
      drawNightBackground(ctx, app.canvas, 'feed');
      if (!app.box) return;
      const m = metrics();
      app.applyDesignTransform(ctx);
      drawWorld(ctx, m);

      // 标题与副标题。
      const title = '深夜情绪便利店';
      const sub = '今晚的情绪，打烊前补给一下';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (typeof app.drawFittedText === 'function') {
        app.drawFittedText(ctx, title, m.cx, m.titleY, m.band.width - 56, 72, {
          fontSize: 58, minFontSize: 40, fontWeight: '700', fontFamily: app.font, maxLines: 1,
        });
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        app.drawFittedText(ctx, sub, m.cx, m.subY, m.band.width - 40, 44, {
          fontSize: 27, minFontSize: 20, fontFamily: app.font, maxLines: 1,
        });
      } else {
        text(ctx, app.font, title, m.cx, m.titleY, 56, '#ffffff', '700');
        text(ctx, app.font, sub, m.cx, m.subY, 27, 'rgba(255,255,255,0.82)');
      }

      // 提示语气泡与计数。
      const phrase = FEED_PHRASES[game.feedPhrase] + ' · 已收下 ' + game.feedPops + ' 份小情绪';
      const pillW = Math.min(m.box.right - m.box.left, 420);
      const pillX = m.cx - pillW / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      roundRect(ctx, pillX, m.phraseY - 28, pillW, 56, 28); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      if (typeof app.drawFittedText === 'function') {
        app.drawFittedText(ctx, phrase, m.cx, m.phraseY, pillW - 32, 42, {
          fontSize: 25, minFontSize: 18, fontFamily: app.font, maxLines: 1,
        });
      } else {
        text(ctx, app.font, phrase, m.cx, m.phraseY, 25, 'rgba(255,255,255,0.9)');
      }

      // 情绪泡泡。
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (b.respawn > 0) {
          if (b.popT > 0) {
            const c = bubbleCenter(m, i);
            const k = 1 - b.popT / 0.34;
            ctx.strokeStyle = 'rgba(255,255,255,' + (b.popT / 0.34 * 0.8).toFixed(2) + ')';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(c.x, c.y, RADIUS + k * 74, 0, Math.PI * 2);
            ctx.stroke();
            for (let k2 = 0; k2 < 6; k2++) {
              const a = k2 * Math.PI / 3 + i;
              const rr = RADIUS + 20 + k * 66;
              ctx.fillStyle = 'rgba(255, 230, 170,' + (1 - k).toFixed(2) + ')';
              ctx.beginPath();
              ctx.arc(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr, 5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          continue;
        }
        const c = bubbleCenter(m, i);
        const mood = MOODS[b.color];
        ctx.fillStyle = mood.c1 + '22';
        ctx.beginPath();
        ctx.arc(c.x, c.y, RADIUS + 18, 0, Math.PI * 2);
        ctx.fill();
        drawBubbleFace(ctx, c.x, c.y, RADIUS, mood.c1, t + i);
      }

      // 自定义进店按钮。
      drawButton(ctx, app, m.entry, '推门进店 · 领取情绪补给', ['#ff4f8b', '#ff9a62']);
    },
  };
}
