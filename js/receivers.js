(function (global) {
  'use strict';

  const P = global.GC.Physics;

  class SolarReceiver {
    constructor(cfg) {
      this.id = cfg.id;
      this.label = cfg.label || cfg.id;
      this.x = cfg.x;
      this.y = cfg.y;
      this.radius = cfg.radius || 20;
      this.targetZoneRadius = cfg.targetZoneRadius || 24;
      this.requiredDuration = cfg.requiredDuration || 1.8;
      this.isRelayCrystal = !!cfg.isRelayCrystal; // Translucent solar crystal: charges and passes beam through
      this.linkedDesc = cfg.linkedDesc || 'Powers glacier lock';
      this.hintText = cfg.hintText || 'Direct concentrated sunlight into the receiver ring.';

      this.energy = 0; // 0 to 100
      this.activated = false;
      this.isHit = false;
      this.alignmentAccuracy = 0; // 0 to 100
      this.closestMissDist = Infinity;
      this.pulsePhase = 0;
      this.activationAwarded = false;
      this.justActivated = false;
      this.inspected = false;
    }

    reset() {
      this.energy = 0;
      this.activated = false;
      this.isHit = false;
      this.alignmentAccuracy = 0;
      this.closestMissDist = Infinity;
      this.activationAwarded = false;
      this.justActivated = false;
      this.inspected = false;
    }

    beginFrame() {
      this.isHit = false;
      this.alignmentAccuracy = 0;
      this.closestMissDist = Infinity;
      this.justActivated = false;
    }

    registerRayHit(closestDist) {
      this.isHit = true;
      const acc = P.clamp(1 - closestDist / (this.targetZoneRadius * 1.15), 0.25, 1) * 100;
      this.alignmentAccuracy = Math.max(this.alignmentAccuracy, Math.round(acc));
    }

    registerNearMiss(dist) {
      if (dist < this.closestMissDist) {
        this.closestMissDist = dist;
      }
    }

    update(dt) {
      this.pulsePhase += dt * (this.isHit || this.activated ? 4.5 : 1.8);

      if (this.activated) {
        this.energy = 100;
        if (!this.isHit) {
          this.alignmentAccuracy = 100;
        }
        return;
      }

      if (this.isHit) {
        const rate = (100 / this.requiredDuration) * (0.45 + 0.55 * (this.alignmentAccuracy / 100));
        this.energy = Math.min(100, this.energy + rate * dt);
        if (this.energy >= 100) {
          this.energy = 100;
          this.activated = true;
          this.justActivated = true;
        }
      } else {
        // Gentle discharge when sunlight leaves before completion
        this.energy = Math.max(0, this.energy - 22 * dt);
      }
    }

    hitTest(mx, my) {
      return P.dist({ x: mx, y: my }, { x: this.x, y: this.y }) <= this.targetZoneRadius + 10;
    }

    draw(ctx) {
      ctx.save();
      const pulse = 0.5 + 0.5 * Math.sin(this.pulsePhase);

      // Pedestal if not floating relay crystal
      if (!this.isRelayCrystal) {
        ctx.fillStyle = '#1d4b6e';
        ctx.strokeStyle = '#A7DFF5';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(this.x - 16, this.y + 18, 32, 16, 4);
        ctx.fill();
        ctx.stroke();
      }

      // Outer target alignment zone ring
      ctx.save();
      ctx.strokeStyle = this.activated
        ? 'rgba(75, 227, 172, 0.75)'
        : this.isHit
          ? 'rgba(255, 212, 90, 0.9)'
          : 'rgba(167, 223, 245, 0.42)';
      ctx.lineWidth = this.isHit ? 2.6 : 1.6;
      ctx.setLineDash(this.activated ? [] : [5, 4]);
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.targetZoneRadius + (this.isHit ? pulse * 3 : 0), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Glow aura when lit or activated
      if (this.isHit || this.activated) {
        const glowR = this.targetZoneRadius + 18 + pulse * 6;
        const grad = ctx.createRadialGradient(this.x, this.y, 4, this.x, this.y, glowR);
        grad.addColorStop(0, this.activated ? 'rgba(75, 227, 172, 0.55)' : 'rgba(255, 212, 90, 0.55)');
        grad.addColorStop(1, 'rgba(255, 212, 90, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(this.x, this.y, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Receiver body (Crystal polygon for relay, circular solar dish for standard)
      if (this.isRelayCrystal) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 6;
          const px = this.x + Math.cos(a) * this.radius;
          const py = this.y + Math.sin(a) * this.radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = this.activated
          ? 'rgba(75, 227, 172, 0.45)'
          : this.isHit
            ? 'rgba(255, 212, 90, 0.42)'
            : 'rgba(167, 223, 245, 0.25)';
        ctx.fill();
        ctx.strokeStyle = this.activated ? '#4BE3AC' : '#A7DFF5';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#0e2d45';
        ctx.fill();
        ctx.strokeStyle = this.activated ? '#4BE3AC' : (this.isHit ? '#FFD45A' : '#B8C6D1');
        ctx.lineWidth = 3;
        ctx.stroke();

        // Inner solar core
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius * 0.56, 0, Math.PI * 2);
        ctx.fillStyle = this.activated
          ? '#4BE3AC'
          : this.isHit
            ? '#FFD45A'
            : `rgba(255, 212, 90, ${0.15 + 0.65 * (this.energy / 100)})`;
        ctx.fill();
      }

      // Circular energy charge arc
      if (this.energy > 0) {
        ctx.beginPath();
        ctx.strokeStyle = this.activated ? '#4BE3AC' : '#FFD45A';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.arc(
          this.x,
          this.y,
          this.radius + 5,
          -Math.PI / 2,
          -Math.PI / 2 + (Math.PI * 2 * (this.energy / 100))
        );
        ctx.stroke();
      }

      // Near-miss subtle guidance indicator
      if (!this.activated && !this.isHit && this.closestMissDist < 95) {
        ctx.fillStyle = 'rgba(255, 159, 67, 0.9)';
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CLOSE!', this.x, this.y - this.targetZoneRadius - 10);
      }

      // Label
      ctx.fillStyle = this.activated ? '#4BE3AC' : '#F4FAFF';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.label, this.x, this.y + this.radius + 26);

      ctx.restore();
    }
  }

  global.GC = global.GC || {};
  global.GC.SolarReceiver = SolarReceiver;
})(window);
