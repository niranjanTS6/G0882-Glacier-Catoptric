(function (global) {
  'use strict';

  const P = global.GC.Physics;

  class PolarityBlock {
    constructor(cfg) {
      this.id = cfg.id;
      this.label = cfg.label || cfg.id;
      this.polarity = cfg.polarity; // '+' or '-'
      this.homeX = cfg.x;
      this.homeY = cfg.y;
      this.x = cfg.x;
      this.y = cfg.y;
      this.vx = 0;
      this.vy = 0;
      this.w = cfg.w || 46;
      this.h = cfg.h || 24;
      this.selected = false;
      this.isDragging = false;
      this.placedBridgeId = null;
      this.placedSlotIndex = -1;
      this.repelTimer = 0;
      this.attractTimer = 0;
      this.connectionAwarded = false;
    }

    reset() {
      this.x = this.homeX;
      this.y = this.homeY;
      this.vx = 0;
      this.vy = 0;
      this.isDragging = false;
      this.placedBridgeId = null;
      this.placedSlotIndex = -1;
      this.repelTimer = 0;
      this.attractTimer = 0;
      this.connectionAwarded = false;
    }

    getCenter() {
      return { x: this.x, y: this.y };
    }

    hitTest(mx, my) {
      return (
        mx >= this.x - this.w / 2 - 4 &&
        mx <= this.x + this.w / 2 + 4 &&
        my >= this.y - this.h / 2 - 4 &&
        my <= this.y + this.h / 2 + 4
      );
    }

    draw(ctx, time) {
      ctx.save();

      const isPos = this.polarity === '+';
      const baseColor = isPos ? '#35BDF2' : '#FF786B';
      const darkColor = isPos ? '#114d6b' : '#63231e';

      // Shake offset if repelling
      let shakeX = 0;
      let shakeY = 0;
      if (this.repelTimer > 0) {
        shakeX = Math.sin(time * 55) * 3;
        shakeY = Math.cos(time * 48) * 1.5;
      }

      const cx = this.x + shakeX;
      const cy = this.y + shakeY;

      // Magnetic aura
      if (this.selected || this.isDragging || this.attractTimer > 0) {
        ctx.save();
        ctx.shadowColor = this.repelTimer > 0 ? '#FF9F43' : baseColor;
        ctx.shadowBlur = 16;
        ctx.strokeStyle = this.selected ? '#FFD45A' : baseColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(cx - this.w / 2 - 3, cy - this.h / 2 - 3, this.w + 6, this.h + 6, 7);
        ctx.stroke();
        ctx.restore();
      }

      // Block body
      const grad = ctx.createLinearGradient(cx, cy - this.h / 2, cx, cy + this.h / 2);
      grad.addColorStop(0, baseColor);
      grad.addColorStop(1, darkColor);
      ctx.fillStyle = grad;
      ctx.strokeStyle = this.repelTimer > 0 ? '#FF9F43' : (this.selected ? '#FFD45A' : '#F4FAFF');
      ctx.lineWidth = this.selected ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.roundRect(cx - this.w / 2, cy - this.h / 2, this.w, this.h, 5);
      ctx.fill();
      ctx.stroke();

      // Polarity icon & label
      ctx.fillStyle = '#F4FAFF';
      ctx.font = 'bold 15px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isPos ? '+' : '−', cx - 10, cy + 0.5);

      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.fillStyle = 'rgba(244, 250, 255, 0.9)';
      ctx.fillText(this.label, cx + 9, cy + 0.5);

      ctx.restore();
    }
  }

  class PolaritySystem {
    constructor() {
      this.fieldEffects = []; // Visual attraction/repulsion arcs between blocks
    }

    update(dt, blocks, bridges) {
      this.fieldEffects = [];

      for (const b of blocks) {
        if (b.repelTimer > 0) b.repelTimer = Math.max(0, b.repelTimer - dt);
        if (b.attractTimer > 0) b.attractTimer = Math.max(0, b.attractTimer - dt);
      }

      // Pairwise magnetic forces between free / dragged blocks & placed blocks
      for (let i = 0; i < blocks.length; i++) {
        for (let j = i + 1; j < blocks.length; j++) {
          const a = blocks[i];
          const b = blocks[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d < 1 || d > 110) continue;

          const opposite = a.polarity !== b.polarity;
          const nx = dx / d;
          const ny = dy / d;

          // Only apply free velocity push/pull to unslotted, non-dragged blocks
          const canMoveA = !a.isDragging && a.placedBridgeId === null;
          const canMoveB = !b.isDragging && b.placedBridgeId === null;

          if (opposite) {
            if (d < 92) {
              a.attractTimer = Math.max(a.attractTimer, 0.12);
              b.attractTimer = Math.max(b.attractTimer, 0.12);
              this.fieldEffects.push({
                type: 'attract',
                x1: a.x,
                y1: a.y,
                x2: b.x,
                y2: b.y
              });
              const pull = (1 - d / 110) * 180;
              if (canMoveA && d > 50) {
                a.vx += nx * pull * dt;
                a.vy += ny * pull * dt;
              }
              if (canMoveB && d > 50) {
                b.vx -= nx * pull * dt;
                b.vy -= ny * pull * dt;
              }
            }
          } else {
            // Matching polarities repel!
            if (d < 86) {
              a.repelTimer = Math.max(a.repelTimer, 0.25);
              b.repelTimer = Math.max(b.repelTimer, 0.25);
              this.fieldEffects.push({
                type: 'repel',
                x1: a.x,
                y1: a.y,
                x2: b.x,
                y2: b.y
              });
              const push = (1 - d / 90) * 320;
              if (canMoveA) {
                a.vx -= nx * push * dt;
                a.vy -= ny * push * dt;
              }
              if (canMoveB) {
                b.vx += nx * push * dt;
                b.vy += ny * push * dt;
              }
            }
          }
        }
      }

      // Apply gentle damping & spring-back toward home tray if unslotted and not dragged
      for (const b of blocks) {
        if (!b.isDragging && b.placedBridgeId === null) {
          b.vx *= Math.pow(0.08, dt);
          b.vy *= Math.pow(0.08, dt);
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          // Keep blocks softly bounded inside canvas
          b.x = P.clamp(b.x, 30, 970);
          b.y = P.clamp(b.y, 60, 540);
        }
      }

      // Check adjacent blocks inside bridges for visual magnetic effects
      for (const br of bridges) {
        for (let s = 0; s < br.slots.length - 1; s++) {
          const b1 = br.slots[s].block;
          const b2 = br.slots[s + 1].block;
          if (b1 && b2) {
            if (b1.polarity !== b2.polarity) {
              b1.attractTimer = Math.max(b1.attractTimer, 0.15);
              b2.attractTimer = Math.max(b2.attractTimer, 0.15);
              this.fieldEffects.push({
                type: 'bond',
                x1: b1.x,
                y1: b1.y,
                x2: b2.x,
                y2: b2.y
              });
            } else {
              b1.repelTimer = Math.max(b1.repelTimer, 0.2);
              b2.repelTimer = Math.max(b2.repelTimer, 0.2);
              this.fieldEffects.push({
                type: 'repel',
                x1: b1.x,
                y1: b1.y,
                x2: b2.x,
                y2: b2.y
              });
            }
          }
        }
      }
    }

    drawEffects(ctx, time) {
      ctx.save();
      for (const fx of this.fieldEffects) {
        if (fx.type === 'bond' || fx.type === 'attract') {
          ctx.strokeStyle = fx.type === 'bond' ? 'rgba(75, 227, 172, 0.85)' : 'rgba(167, 223, 245, 0.6)';
          ctx.lineWidth = fx.type === 'bond' ? 3 : 1.8;
          ctx.setLineDash([4, 4]);
          ctx.lineDashOffset = -time * 24;
          ctx.beginPath();
          ctx.moveTo(fx.x1, fx.y1);
          ctx.lineTo(fx.x2, fx.y2);
          ctx.stroke();
        } else if (fx.type === 'repel') {
          ctx.strokeStyle = 'rgba(255, 159, 67, 0.9)';
          ctx.lineWidth = 2.4;
          const mx = (fx.x1 + fx.x2) / 2;
          const my = (fx.y1 + fx.y2) / 2;
          ctx.beginPath();
          ctx.moveTo(fx.x1, fx.y1);
          ctx.lineTo(mx + Math.sin(time * 40) * 6, my - 10);
          ctx.lineTo(fx.x2, fx.y2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  global.GC = global.GC || {};
  global.GC.PolarityBlock = PolarityBlock;
  global.GC.PolaritySystem = PolaritySystem;
})(window);
