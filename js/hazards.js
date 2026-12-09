(function (global) {
  'use strict';

  const P = global.GC.Physics;

  class SnowCornice {
    constructor(cfg) {
      this.id = cfg.id;
      this.x = cfg.x; // Center X of hazard zone
      this.y = cfg.y; // Overhang ceiling Y
      this.width = cfg.width || 72;
      this.dropFloorY = cfg.dropFloorY || 440;
      this.idleDuration = cfg.idleDuration || 5.5;
      this.warningDuration = cfg.warningDuration || 2.3;
      this.fallDuration = cfg.fallDuration || 1.05;
      this.initialDelay = cfg.initialDelay || 2.0;
      this.dislodgesBridgeId = cfg.dislodgesBridgeId || null;

      this.state = 'idle'; // 'idle' | 'warning' | 'falling'
      this.timer = this.initialDelay;
      this.fallProgress = 0;
      this.particles = [];
      this.hitPlayerThisCycle = false;
      this.hitBridgeThisCycle = false;
      this.justWarned = false;
      this.justCollapsed = false;
    }

    reset() {
      this.state = 'idle';
      this.timer = this.initialDelay;
      this.fallProgress = 0;
      this.particles = [];
      this.hitPlayerThisCycle = false;
      this.hitBridgeThisCycle = false;
      this.justWarned = false;
      this.justCollapsed = false;
    }

    getTimeUntilCollapse() {
      if (this.state === 'idle') return this.timer + this.warningDuration;
      if (this.state === 'warning') return this.timer;
      return 0;
    }

    getDangerRect() {
      return {
        x: this.x - this.width / 2,
        y: this.y,
        w: this.width,
        h: this.dropFloorY - this.y
      };
    }

    spawnSnowParticle(yPos, speedY, size) {
      this.particles.push({
        x: this.x + (Math.random() - 0.5) * this.width,
        y: yPos,
        vx: (Math.random() - 0.5) * 45,
        vy: speedY + Math.random() * 60,
        size: size || 2 + Math.random() * 3,
        life: 0.7 + Math.random() * 0.6,
        maxLife: 1.2
      });
    }

    update(dt) {
      this.justWarned = false;
      this.justCollapsed = false;
      this.timer -= dt;

      if (this.state === 'idle') {
        if (this.timer <= 0) {
          this.state = 'warning';
          this.timer = this.warningDuration;
          this.justWarned = true;
        }
      } else if (this.state === 'warning') {
        if (Math.random() < 0.45) {
          this.spawnSnowParticle(this.y + 18, 80, 2.5);
        }
        if (this.timer <= 0) {
          this.state = 'falling';
          this.timer = this.fallDuration;
          this.fallProgress = 0;
          this.hitPlayerThisCycle = false;
          this.hitBridgeThisCycle = false;
          this.justCollapsed = true;
          for (let i = 0; i < 22; i++) {
            this.spawnSnowParticle(this.y + 20, 220, 3.5 + Math.random() * 3);
          }
        }
      } else if (this.state === 'falling') {
        this.fallProgress = P.clamp(1 - this.timer / this.fallDuration, 0, 1);
        if (Math.random() < 0.7) {
          this.spawnSnowParticle(this.y + 24, 280, 3.5);
        }
        if (this.timer <= 0) {
          this.state = 'idle';
          this.timer = this.idleDuration;
          this.fallProgress = 0;
        }
      }

      // Update falling snow particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.y > this.dropFloorY) {
          p.y = this.dropFloorY;
          p.vy = -Math.abs(p.vy) * 0.25;
          p.vx *= 1.4;
        }
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    checkPlayerCollision(player) {
      if (this.state !== 'falling' || this.hitPlayerThisCycle) return false;
      // Only dangerous while avalanche column has reached lower half / player zone
      if (this.fallProgress < 0.15) return false;
      const pBox = player.getAABB();
      const dz = this.getDangerRect();
      // Active falling snow mass band
      const snowTop = this.y + Math.max(0, (this.fallProgress - 0.45) * dz.h);
      const snowBot = Math.min(this.dropFloorY, this.y + this.fallProgress * dz.h * 1.45);
      const activeBox = {
        x: dz.x + 6,
        y: snowTop,
        w: dz.w - 12,
        h: Math.max(20, snowBot - snowTop)
      };
      if (P.aabbOverlap(pBox, activeBox)) {
        this.hitPlayerThisCycle = true;
        return true;
      }
      return false;
    }

    draw(ctx, time) {
      ctx.save();
      const left = this.x - this.width / 2;

      // Warning danger zone column
      if (this.state === 'warning' || this.state === 'falling') {
        const alpha = this.state === 'falling' ? 0.22 : 0.08 + 0.1 * Math.abs(Math.sin(time * 9));
        ctx.fillStyle = `rgba(255, 159, 67, ${alpha})`;
        ctx.fillRect(left, this.y + 18, this.width, this.dropFloorY - this.y - 18);

        ctx.strokeStyle = this.state === 'falling' ? 'rgba(255, 120, 107, 0.7)' : 'rgba(255, 159, 67, 0.65)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(left, this.y + 18, this.width, this.dropFloorY - this.y - 18);
        ctx.setLineDash([]);
      }

      // Overhanging cornice shelf at top
      const shake = this.state === 'warning' ? Math.sin(time * 42) * 2.5 : 0;
      const corniceScale = this.state === 'falling' ? Math.max(0.35, 1 - this.fallProgress * 0.65) : 1;

      ctx.save();
      ctx.translate(this.x + shake, this.y);
      ctx.scale(1, corniceScale);

      // Rock/ice anchor ledge
      ctx.fillStyle = '#194a6e';
      ctx.fillRect(-this.width / 2 - 6, -14, this.width + 12, 16);

      // Overhanging snow mass
      ctx.fillStyle = this.state === 'warning' ? '#FFE8D2' : '#F4FAFF';
      ctx.strokeStyle = this.state === 'warning' ? '#FF9F43' : '#A7DFF5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-this.width / 2 - 4, 0);
      ctx.lineTo(this.width / 2 + 4, 0);
      ctx.quadraticCurveTo(this.width / 2 + 12, 18, this.width / 3, 24);
      ctx.lineTo(0, 28);
      ctx.lineTo(-this.width / 3, 22);
      ctx.quadraticCurveTo(-this.width / 2 - 6, 14, -this.width / 2 - 4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      // Active avalanche snow mass falling
      if (this.state === 'falling') {
        const dz = this.getDangerRect();
        const snowY = this.y + this.fallProgress * (dz.h - 46);
        ctx.fillStyle = 'rgba(244, 250, 255, 0.88)';
        ctx.beginPath();
        ctx.roundRect(left + 6, snowY, this.width - 12, 48, 12);
        ctx.fill();
        ctx.strokeStyle = '#A7DFF5';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Warning badge above cornice
      if (this.state === 'warning') {
        ctx.fillStyle = '#FF9F43';
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⚠ CORNICE ${this.timer.toFixed(1)}s`, this.x, this.y - 20);
      }

      // Draw snow burst particles
      ctx.fillStyle = '#F4FAFF';
      for (const p of this.particles) {
        ctx.globalAlpha = P.clamp(p.life / 0.8, 0, 1);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  global.GC = global.GC || {};
  global.GC.SnowCornice = SnowCornice;
})(window);
