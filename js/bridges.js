(function (global) {
  'use strict';

  const P = global.GC.Physics;

  class CrevasseBridge {
    constructor(cfg) {
      this.id = cfg.id;
      this.label = cfg.label || cfg.id;
      this.x1 = cfg.x1;
      this.x2 = cfg.x2;
      this.y = cfg.y;
      this.slotCount = cfg.slotCount || 2;
      this.requiredReceiverId = cfg.requiredReceiverId || null;

      this.slots = [];
      const span = this.x2 - this.x1;
      const slotW = span / this.slotCount;
      for (let i = 0; i < this.slotCount; i++) {
        this.slots.push({
          index: i,
          x: this.x1 + slotW * (i + 0.5),
          y: this.y + 10,
          w: Math.min(54, slotW - 6),
          h: 26,
          block: null
        });
      }

      this.state = 'empty'; // 'empty' | 'partial' | 'invalid' | 'unpowered' | 'stable'
      this.statusText = 'Needs Blocks';
      this.stableAwarded = false;
      this.justStabilized = false;
      this.hoverPhase = Math.random() * Math.PI * 2;
    }

    reset() {
      for (const s of this.slots) {
        s.block = null;
      }
      this.state = 'empty';
      this.statusText = 'Needs Blocks';
      this.stableAwarded = false;
      this.justStabilized = false;
    }

    removeBlock(block) {
      for (const s of this.slots) {
        if (s.block === block) {
          s.block = null;
        }
      }
      block.placedBridgeId = null;
      block.placedSlotIndex = -1;
    }

    /**
     * Tries to place a block into the nearest open slot within snap distance.
     * Returns { snapped: boolean, oppositePair: boolean, repel: boolean, slotIndex: number }
     */
    trySnapBlock(block, maxDist = 52) {
      let bestSlot = null;
      let bestD = Infinity;
      for (const s of this.slots) {
        if (s.block && s.block !== block) continue;
        const d = P.dist({ x: block.x, y: block.y }, { x: s.x, y: s.y });
        if (d < maxDist && d < bestD) {
          bestD = d;
          bestSlot = s;
        }
      }

      if (!bestSlot) return { snapped: false, oppositePair: false, repel: false };

      // Detach from any previous slot
      if (block.placedBridgeId !== null) {
        for (const s of this.slots) {
          if (s.block === block) s.block = null;
        }
      }

      bestSlot.block = block;
      block.x = bestSlot.x;
      block.y = bestSlot.y;
      block.vx = 0;
      block.vy = 0;
      block.placedBridgeId = this.id;
      block.placedSlotIndex = bestSlot.index;

      // Evaluate immediate neighbor polarity match/mismatch
      let oppositePair = false;
      let repel = false;
      const neighbors = [this.slots[bestSlot.index - 1], this.slots[bestSlot.index + 1]];
      for (const nb of neighbors) {
        if (nb && nb.block) {
          if (nb.block.polarity !== block.polarity) {
            oppositePair = true;
          } else {
            repel = true;
          }
        }
      }

      return { snapped: true, oppositePair, repel, slotIndex: bestSlot.index };
    }

    /**
     * Places a block into the first open slot (for keyboard E / Space placement).
     */
    placeInFirstOpenSlot(block) {
      for (const s of this.slots) {
        if (!s.block) {
          block.x = s.x;
          block.y = s.y;
          return this.trySnapBlock(block, 80);
        }
      }
      return { snapped: false, oppositePair: false, repel: false };
    }

    evaluate(receivers) {
      this.justStabilized = false;
      const prevState = this.state;

      const filledCount = this.slots.filter((s) => s.block !== null).length;
      if (filledCount === 0) {
        this.state = 'empty';
        this.statusText = 'Unbuilt';
        return;
      }

      // Check for any adjacent same-polarity pair
      let hasSamePolarity = false;
      for (let i = 0; i < this.slots.length - 1; i++) {
        const a = this.slots[i].block;
        const b = this.slots[i + 1].block;
        if (a && b && a.polarity === b.polarity) {
          hasSamePolarity = true;
          break;
        }
      }

      if (hasSamePolarity) {
        this.state = 'invalid';
        this.statusText = 'Invalid (Same Polarity Repels!)';
        return;
      }

      if (filledCount < this.slots.length) {
        this.state = 'partial';
        this.statusText = `Incomplete (${filledCount}/${this.slots.length})`;
        return;
      }

      // Check receiver power dependency if present
      if (this.requiredReceiverId) {
        const rec = receivers.find((r) => r.id === this.requiredReceiverId);
        if (rec && !rec.activated) {
          this.state = 'unpowered';
          this.statusText = `Needs ${rec.label} Power`;
          return;
        }
      }

      this.state = 'stable';
      this.statusText = 'Stable';
      if (prevState !== 'stable') {
        this.justStabilized = true;
      }
    }

    isWalkable() {
      return this.state === 'stable';
    }

    update(dt) {
      this.hoverPhase += dt * 3.0;
      const hoverY = this.state === 'stable' ? Math.sin(this.hoverPhase) * 1.4 : 0;
      for (const s of this.slots) {
        if (s.block && !s.block.isDragging) {
          s.block.x = s.x;
          s.block.y = s.y + hoverY;
        }
      }
    }

    draw(ctx) {
      ctx.save();

      // Deep icy crevasse backdrop between x1 and x2
      const crevGrad = ctx.createLinearGradient(0, this.y, 0, 580);
      crevGrad.addColorStop(0, 'rgba(9, 32, 51, 0.85)');
      crevGrad.addColorStop(0.5, 'rgba(6, 22, 38, 0.96)');
      crevGrad.addColorStop(1, '#030d17');
      ctx.fillStyle = crevGrad;
      ctx.fillRect(this.x1, this.y, this.x2 - this.x1, 580 - this.y);

      // Jagged ice walls on left & right of crevasse
      ctx.strokeStyle = 'rgba(167, 223, 245, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.x1, this.y);
      ctx.lineTo(this.x1 + 6, this.y + 45);
      ctx.lineTo(this.x1 + 2, this.y + 110);
      ctx.lineTo(this.x1 + 10, 580);
      ctx.moveTo(this.x2, this.y);
      ctx.lineTo(this.x2 - 6, this.y + 50);
      ctx.lineTo(this.x2 - 3, this.y + 120);
      ctx.lineTo(this.x2 - 9, 580);
      ctx.stroke();

      // Magnetic anchor pylons on both edges of the crevasse
      for (const ax of [this.x1, this.x2]) {
        ctx.fillStyle = '#123B59';
        ctx.strokeStyle = this.state === 'stable' ? '#4BE3AC' : '#A7DFF5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(ax - 7, this.y - 12, 14, 22, 3);
        ctx.fill();
        ctx.stroke();
      }

      // Glowing bridge deck beam when stable
      const hoverY = this.state === 'stable' ? Math.sin(this.hoverPhase) * 1.4 : 0;
      if (this.state === 'stable') {
        ctx.save();
        ctx.shadowColor = '#4BE3AC';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = '#4BE3AC';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(this.x1, this.y + hoverY);
        ctx.lineTo(this.x2, this.y + hoverY);
        ctx.stroke();

        ctx.fillStyle = 'rgba(75, 227, 172, 0.16)';
        ctx.fillRect(this.x1, this.y + hoverY, this.x2 - this.x1, 22);
        ctx.restore();
      } else if (this.state === 'invalid') {
        ctx.strokeStyle = '#FF786B';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(this.x1, this.y);
        ctx.lineTo(this.x2, this.y);
        ctx.stroke();
      } else if (this.state === 'unpowered') {
        ctx.strokeStyle = '#FFD45A';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(this.x1, this.y);
        ctx.lineTo(this.x2, this.y);
        ctx.stroke();
      }

      // Draw bridge placement slots
      for (const s of this.slots) {
        ctx.save();
        ctx.strokeStyle = s.block
          ? (this.state === 'invalid' ? '#FF9F43' : '#4BE3AC')
          : 'rgba(167, 223, 245, 0.55)';
        ctx.fillStyle = s.block ? 'rgba(18, 59, 89, 0.35)' : 'rgba(18, 59, 89, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash(s.block ? [] : [4, 4]);
        ctx.beginPath();
        ctx.roundRect(s.x - s.w / 2, s.y - s.h / 2 + hoverY, s.w, s.h, 5);
        ctx.fill();
        ctx.stroke();

        if (!s.block) {
          ctx.fillStyle = 'rgba(167, 223, 245, 0.7)';
          ctx.font = '10px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('SLOT', s.x, s.y);
        }
        ctx.restore();
      }

      // Bridge status pill below crevasse top
      ctx.fillStyle =
        this.state === 'stable'
          ? '#4BE3AC'
          : this.state === 'invalid'
            ? '#FF9F43'
            : this.state === 'unpowered'
              ? '#FFD45A'
              : '#A7DFF5';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${this.label}: ${this.statusText}`, (this.x1 + this.x2) / 2, this.y + 42);

      ctx.restore();
    }
  }

  global.GC = global.GC || {};
  global.GC.CrevasseBridge = CrevasseBridge;
})(window);
