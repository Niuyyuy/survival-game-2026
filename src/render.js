// Emberwild's renderer: one canvas, one camera, everything drawn from the
// world state. The camera follows the player; the night is a darkness layer
// with holes cut where the campfires and the lantern shine; the HUD is drawn
// last, above the dark, so it always reads.
import { WORLD, PLAYER, WOLF, CRAFT } from './config.js';
import { darkness, isNight, workHint } from './world.js';
import { hash2 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Build a renderer for a canvas element. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let darkLayer = null;
  let darkCtx = null;
  const camera = { x: WORLD.width / 2, y: WORLD.height / 2 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    darkLayer = document.createElement('canvas');
    darkLayer.width = canvas.width;
    darkLayer.height = canvas.height;
    darkCtx = darkLayer.getContext('2d');
  }
  resize();
  window.addEventListener('resize', resize);

  function view() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const scale = Math.min(w / 1150, h / 720);
    return { w, h, scale };
  }

  function ground(x0, y0, x1, y1) {
    ctx.fillStyle = '#6d9a4e';
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // Deterministic grass tufts: a hash per 46-unit cell, so the ground
    // looks the same every run and every screenshot.
    const cell = 46;
    const cx0 = Math.floor(x0 / cell);
    const cy0 = Math.floor(y0 / cell);
    const cx1 = Math.floor(x1 / cell);
    const cy1 = Math.floor(y1 / cell);
    for (let gx = cx0; gx <= cx1; gx += 1) {
      for (let gy = cy0; gy <= cy1; gy += 1) {
        const h1 = hash2(gx, gy, 11);
        const h2 = hash2(gx, gy, 77);
        if (h1 < 0.55) continue;
        const px = gx * cell + h2 * cell;
        const py = gy * cell + hash2(gx, gy, 33) * cell;
        ctx.strokeStyle = h1 > 0.8 ? '#7fae5e' : '#5d8542';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + 3, py - 9);
        ctx.moveTo(px + 6, py);
        ctx.lineTo(px + 8, py - 7);
        ctx.stroke();
      }
    }
  }

  function drawPond(pond) {
    ctx.fillStyle = '#3f7fa8';
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a9cc4';
    ctx.beginPath();
    ctx.ellipse(pond.x - 20, pond.y - 12, pond.rx * 0.78, pond.ry * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7fc4e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx * 0.5, pond.ry * 0.4, 0.2, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawTree(tree, time) {
    const sway = Math.sin(time * 1.4 + tree.sway) * 2;
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(tree.x - 5, tree.y - 6, 10, 26);
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.arc(tree.x + sway, tree.y - 26, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d8540';
    ctx.beginPath();
    ctx.arc(tree.x - 10 + sway, tree.y - 14, 16, 0, Math.PI * 2);
    ctx.arc(tree.x + 12 + sway, tree.y - 16, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57a357';
    ctx.beginPath();
    ctx.arc(tree.x - 4 + sway, tree.y - 36, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRock(rock) {
    ctx.fillStyle = '#8a8f96';
    ctx.beginPath();
    ctx.moveTo(rock.x - 20, rock.y + 8);
    ctx.lineTo(rock.x - 12, rock.y - 14);
    ctx.lineTo(rock.x + 8, rock.y - 18);
    ctx.lineTo(rock.x + 20, rock.y + 2);
    ctx.lineTo(rock.x + 10, rock.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a8adb5';
    ctx.beginPath();
    ctx.moveTo(rock.x - 12, rock.y - 14);
    ctx.lineTo(rock.x + 8, rock.y - 18);
    ctx.lineTo(rock.x + 14, rock.y - 4);
    ctx.lineTo(rock.x - 6, rock.y - 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(bush) {
    ctx.fillStyle = '#2c5e2e';
    ctx.beginPath();
    ctx.arc(bush.x - 8, bush.y, 13, 0, Math.PI * 2);
    ctx.arc(bush.x + 9, bush.y - 2, 12, 0, Math.PI * 2);
    ctx.arc(bush.x, bush.y - 10, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c23b4e';
    for (let i = 0; i < bush.berries; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(bush.x + Math.cos(a) * 9, bush.y - 4 + Math.sin(a) * 7, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFire(fire, time) {
    ctx.fillStyle = '#7d838c';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fire.x + Math.cos(a) * 20, fire.y + Math.sin(a) * 13, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fire.x - 12, fire.y + 4);
    ctx.lineTo(fire.x + 12, fire.y - 2);
    ctx.moveTo(fire.x - 12, fire.y - 2);
    ctx.lineTo(fire.x + 12, fire.y + 4);
    ctx.stroke();
    const flick = Math.sin(time * 9) * 2 + Math.sin(time * 13.7) * 1.5;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(fire.x - 10, fire.y + 2);
    ctx.quadraticCurveTo(fire.x - 8, fire.y - 22 - flick, fire.x, fire.y - 30 - flick);
    ctx.quadraticCurveTo(fire.x + 8, fire.y - 22 - flick, fire.x + 10, fire.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(fire.x - 6, fire.y + 2);
    ctx.quadraticCurveTo(fire.x - 4, fire.y - 14 - flick, fire.x, fire.y - 19 - flick);
    ctx.quadraticCurveTo(fire.x + 4, fire.y - 14 - flick, fire.x + 6, fire.y + 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawShelter(s) {
    ctx.fillStyle = '#7a5230';
    ctx.beginPath();
    ctx.moveTo(s.x - 34, s.y + 18);
    ctx.lineTo(s.x - 20, s.y - 26);
    ctx.lineTo(s.x + 30, s.y - 26);
    ctx.lineTo(s.x + 34, s.y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9c6b3f';
    for (let i = 0; i < 4; i += 1) {
      const x0 = s.x - 30 + i * 16;
      ctx.fillRect(x0, s.y - 24 + i * 2, 5, 40);
    }
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x - 36, s.y - 26);
    ctx.lineTo(s.x + 36, s.y - 26);
    ctx.stroke();
  }

  function drawWolf(wolf, time) {
    const bob = Math.sin(time * 10 + wolf.x) * 1.5;
    ctx.fillStyle = '#5c6470';
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + bob, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(wolf.x + 20, wolf.y - 8 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wolf.x + 14, wolf.y - 16 + bob);
    ctx.lineTo(wolf.x + 17, wolf.y - 26 + bob);
    ctx.lineTo(wolf.x + 21, wolf.y - 15 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5c6470';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(wolf.x - 18, wolf.y + 4 + bob);
    ctx.lineTo(wolf.x - 30, wolf.y - 4 + bob);
    ctx.stroke();
    ctx.fillStyle = '#e23b3b';
    ctx.beginPath();
    ctx.arc(wolf.x + 23, wolf.y - 10 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Health bar over a hurt wolf, so a fight reads at a glance.
    if (wolf.hp < WOLF.maxHealth) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(wolf.x - 16, wolf.y - 30 + bob, 32, 5);
      ctx.fillStyle = '#e23b3b';
      ctx.fillRect(wolf.x - 16, wolf.y - 30 + bob, 32 * Math.max(0, wolf.hp / WOLF.maxHealth), 5);
    }
  }

  function drawPlayer(p, time) {
    const walking = Math.hypot(p.vx, p.vy) > 10;
    const bob = walking ? Math.sin(time * 12) * 2 : Math.sin(time * 2) * 0.8;
    const hurt = p.hurtTimer > 0;
    ctx.fillStyle = hurt ? '#a33' : '#2e5d3a';
    ctx.beginPath();
    ctx.moveTo(p.x - 14, p.y + 16);
    ctx.quadraticCurveTo(p.x - 16, p.y - 8 + bob, p.x, p.y - 20 + bob);
    ctx.quadraticCurveTo(p.x + 16, p.y - 8 + bob, p.x + 14, p.y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hurt ? '#c05555' : '#3a7a48';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 16 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(p.x + p.facing * 3, p.y - 15 + bob, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Work swing: a small axe arc while gathering.
    if (p.workTarget) {
      const a = time * 14;
      const hx = p.x + Math.cos(a) * 24;
      const hy = p.y - 10 + Math.sin(a) * 12;
      ctx.strokeStyle = '#8a6b3f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x + p.facing * 10, p.y - 6);
      ctx.lineTo(hx, hy);
      ctx.stroke();
    }
    // Lantern glow spot at night or with a torch.
    if (p.torchLit) {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(p.x + p.facing * 14, p.y + 6, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function bar(x, y, w, h, frac, fill, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#222';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, Math.max(0, w * frac), h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function hud(world, screen, time) {
    const { w, h } = view();
    const p = world.player;
    // Top-left vitals.
    bar(16, 16, 220, 20, p.health / PLAYER.maxHealth, '#d23b3b', `❤ ${Math.ceil(p.health)}`);
    bar(16, 42, 220, 20, p.hunger / PLAYER.maxHunger, '#e8912d', `🍖 ${Math.ceil(p.hunger)}`);
    // Top-centre day dial.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(w / 2, 34, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, 34, 20, Math.PI, Math.PI * 2);
    ctx.stroke();
    const ang = Math.PI + world.time * Math.PI;
    const sx = w / 2 + Math.cos(ang) * 20;
    const sy = 34 + Math.sin(ang) * 20 * 0.9;
    ctx.fillStyle = isNight(world) ? '#dfe6ff' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Day ${world.day}`, w / 2, 74);
    // Top-right inventory.
    ctx.textAlign = 'right';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(w - 208, 12, 192, 64);
    ctx.fillStyle = '#fff';
    ctx.fillText(`🪵 ${p.wood}   🪨 ${p.stone}`, w - 26, 30);
    ctx.fillText(`🫐 ${p.berry}   🍲 ${p.stew}   Score ${world.score}`, w - 26, 56);
    // Bottom crafting bar.
    const crafts = [
      { key: '1', label: 'Campfire', cost: '5🪵 3🪨', ok: p.wood >= 5 && p.stone >= 3 },
      { key: '2', label: 'Shelter', cost: '8🪵 2🪨', ok: p.wood >= 8 && p.stone >= 2 },
      { key: '3', label: 'Torch', cost: '2🪵', ok: p.wood >= 2 },
      { key: '4', label: 'Stew', cost: '2🫐', ok: p.berry >= 2 },
    ];
    const bw = 132;
    const bx0 = (w - bw * crafts.length) / 2;
    ctx.textAlign = 'center';
    crafts.forEach((c, i) => {
      const x = bx0 + i * bw;
      ctx.fillStyle = c.ok ? 'rgba(46,93,58,0.85)' : 'rgba(0,0,0,0.55)';
      ctx.fillRect(x + 3, h - 52, bw - 6, 42);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`[${c.key}] ${c.label}`, x + bw / 2, h - 36);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = c.ok ? '#ffe9a8' : '#bbb';
      ctx.fillText(c.cost, x + bw / 2, h - 19);
    });
    // Hint + toasts.
    if (screen === SCREEN_PLAY && !world.over) {
      const hint = workHint(world);
      ctx.fillStyle = '#fff';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(hint || 'WASD move · hold CLICK to gather · Q eat · 1–4 craft', w / 2, h - 64);
    }
    world.toasts.forEach((t, i) => {
      ctx.globalAlpha = Math.min(1, t.left);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(t.text, w / 2, 108 + i * 22);
      ctx.globalAlpha = 1;
    });
    if (world.over) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillText('You did not survive', w / 2, h / 2 - 30);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText(world.overReason, w / 2, h / 2 + 8);
      ctx.fillText(`Days: ${world.day} · Score: ${world.score} · Wolves beaten: ${world.wolvesDown}`, w / 2, h / 2 + 38);
      ctx.fillText('Press R to try again', w / 2, h / 2 + 72);
    }
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.fillText('EMBERWILD', w / 2, h / 2 - 60);
      ctx.fillStyle = '#fff';
      ctx.font = '19px system-ui, sans-serif';
      ctx.fillText('Gather by day. Build by dusk. Survive the wolves at night.', w / 2, h / 2 - 18);
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('WASD move · hold CLICK to gather and fight · Q eat · 1 campfire · 2 shelter · 3 torch · 4 stew', w / 2, h / 2 + 18);
      ctx.fillText('Press any key to begin', w / 2, h / 2 + 52);
    }
    void time;
  }

  /** Paint one frame of `world` at clock `time` (seconds, for animation). */
  function render(world, screen, time) {
    const { w, h, scale } = view();
    const p = world.player;
    camera.x += (p.x - camera.x) * 0.12;
    camera.y += (p.y - camera.y) * 0.12;
    const halfW = w / 2 / scale;
    const halfH = h / 2 / scale;
    camera.x = Math.max(halfW, Math.min(WORLD.width - halfW, camera.x));
    camera.y = Math.max(halfH, Math.min(WORLD.height - halfH, camera.y));
    const x0 = camera.x - halfW;
    const y0 = camera.y - halfH;

    ctx.fillStyle = '#11141b';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-x0, -y0);
    ground(x0, y0, x0 + halfW * 2, y0 + halfH * 2);
    drawPond(world.pond);
    // Static things, roughly back to front.
    const drawables = [];
    for (const s of world.shelters) drawables.push({ y: s.y, fn: () => drawShelter(s) });
    for (const t of world.trees) drawables.push({ y: t.y, fn: () => drawTree(t, time) });
    for (const r of world.rocks) drawables.push({ y: r.y, fn: () => drawRock(r) });
    for (const b of world.bushes) drawables.push({ y: b.y, fn: () => drawBush(b) });
    for (const f of world.fires) drawables.push({ y: f.y, fn: () => drawFire(f, time) });
    for (const wolf of world.wolves) drawables.push({ y: wolf.y, fn: () => drawWolf(wolf, time) });
    drawables.push({ y: p.y, fn: () => drawPlayer(p, time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    // Work progress ring over the target.
    if (p.workTarget && p.workProgress > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.workTarget.x, p.workTarget.y - 8, 20, -Math.PI / 2, -Math.PI / 2 + p.workProgress * Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Night: a darkness layer with warm holes where fires and lanterns burn.
    const dark = darkness(world);
    if (dark > 0.12) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      darkCtx.setTransform(1, 0, 0, 1, 0, 0);
      darkCtx.clearRect(0, 0, darkLayer.width, darkLayer.height);
      darkCtx.fillStyle = `rgba(6,10,34,${Math.min(0.88, dark)})`;
      darkCtx.fillRect(0, 0, darkLayer.width, darkLayer.height);
      darkCtx.globalCompositeOperation = 'destination-out';
      const hole = (wx, wy, radius) => {
        const sx = (wx - x0) * scale * dpr;
        const sy = (wy - y0) * scale * dpr;
        const g = darkCtx.createRadialGradient(sx, sy, 10, sx, sy, radius * scale * dpr);
        g.addColorStop(0, 'rgba(0,0,0,0.95)');
        g.addColorStop(0.7, 'rgba(0,0,0,0.55)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        darkCtx.fillStyle = g;
        darkCtx.beginPath();
        darkCtx.arc(sx, sy, radius * scale * dpr, 0, Math.PI * 2);
        darkCtx.fill();
      };
      for (const f of world.fires) hole(f.x, f.y, CRAFT.fireLight);
      hole(p.x, p.y, p.torchLit ? 260 : 130);
      darkCtx.globalCompositeOperation = 'source-over';
      ctx.drawImage(darkLayer, 0, 0, w, h);
    }

    hud(world, screen, time);
  }

  return { render, resize };
}
