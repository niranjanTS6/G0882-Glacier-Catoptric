(function (global) {
  'use strict';

  const P = global.GC.Physics;

  class ParabolicReflector {
    constructor(cfg) {
      this.id = cfg.id;
      this.label = cfg.label || cfg.id;
      this.x = cfg.x;
      this.y = cfg.y;
      this.radius = cfg.radius || 34; // Half-aperture length
      this.angle = cfg.angle; // Degrees: normal direction (0 = right, -90 = up, -180 = left, 90 = down)
      this.initialAngle = cfg.angle;
      this.minAngle = cfg.minAngle !== undefined ? cfg.minAngle : -175;
      this.maxAngle = cfg.maxAngle !== undefined ? cfg.maxAngle : 15;
      this.handleDist = cfg.handleDist || 50;
      this.selected = false;
      this.isDragging = false;
      this.isHovered = false;
      this.isLit = false;
      this.lastIncidentDir = null;
      this.lastReflectedDir = null;
      this.lastHitPoint = null;
      this.alignmentAwarded = false;
      this.confirmed = false;
      this.previewTimer = 0;
    }

    reset() {
      this.angle = this.initialAngle;
      this.isDragging = false;
      this.isLit = false;
      this.lastIncidentDir = null;
      this.lastReflectedDir = null;
      this.lastHitPoint = null;
      this.alignmentAwarded = false;
      this.confirmed = false;
      this.previewTimer = 0;
    }

    setAngle(deg) {
      this.angle = P.clamp(deg, this.minAngle, this.maxAngle);
      this.previewTimer = 1.6;
    }

    nudge(deltaDeg) {
      this.setAngle(this.angle + deltaDeg);
    }

    getNormal() {
      const rad = P.degToRad(this.angle);
      return { x: Math.cos(rad), y: Math.sin(rad) };
    }

    getTangent() {
      const n = this.getNormal();
      return { x: -n.y, y: n.x };
    }

    getEndpoints() {
      const t = this.getTangent();
      return {
        a: { x: this.x - t.x * this.radius, y: this.y - t.y * this.radius },
        b: { x: this.x + t.x * this.radius, y: this.y + t.y * this.radius }
      };
    }

    getHandlePos() {
      const n = this.getNormal();
      // Place control handle behind the dish so it never obscures the beam
      return {
        x: this.x - n.x * this.handleDist,
        y: this.y - n.y * this.handleDist
      };
    }

    /**
     * Checks if mouse coordinates hit the handle knob or dish body.
     */
    hitTestHandle(mx, my) {
      const h = this.getHandlePos();
      return P.dist({ x: mx, y: my }, h) <= 15;
    }

    hitTestBody(mx, my) {
      return P.dist({ x: mx, y: my }, { x: this.x, y: this.y }) <= this.radius + 8;
    }

    /**
     * Updates angle from mouse position when dragging the back handle.
     */
    aimHandleToward(mx, my) {
      // Handle sits opposite to normal (-normal), so normal points from (mx,my) toward (x,y)
      const dx = this.x - mx;
      const dy = this.y - my;
      if (Math.hypot(dx, dy) < 6) return;
      let deg = P.radToDeg(Math.atan2(dy, dx));
      // Normalize angle into range closest to [minAngle, maxAngle]
      while (deg < this.minAngle - 180) deg += 360;
      while (deg > this.maxAngle + 180) deg -= 360;
      this.setAngle(deg);
    }

    update(dt) {
      if (this.previewTimer > 0) {
        this.previewTimer = Math.max(0, this.previewTimer - dt);
      }
    }

    draw(ctx, showPreviewGuide) {
      const n = this.getNormal();
      const t = this.getTangent();
      const { a, b } = this.getEndpoints();
      const handle = this.getHandlePos();

      ctx.save();

      // Base pedestal / tripod mount
      ctx.strokeStyle = '#607d94';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(this.x - 14, this.y + 24);
      ctx.lineTo(this.x, this.y);
      ctx.lineTo(this.x + 14, this.y + 24);
      ctx.stroke();

      ctx.fillStyle = '#123B59';
      ctx.strokeStyle = '#A7DFF5';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(this.x - 18, this.y + 22, 36, 7, 3);
      ctx.fill();
      ctx.stroke();

      // Rotation limits arc when selected or hovered
      if (this.selected || this.isHovered || this.isDragging) {
        ctx.save();
        ctx.strokeStyle = 'rgba(167, 223, 245, 0.32)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius + 14, P.degToRad(this.minAngle), P.degToRad(this.maxAngle));
        ctx.stroke();

        // Normal guide line
        ctx.strokeStyle = 'rgba(255, 212, 90, 0.45)';
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + n.x * (this.radius + 26), this.y + n.y * (this.radius + 26));
        ctx.stroke();
        ctx.restore();
      }

      // Parabolic dish back housing
      const curveDepth = 10;
      const ctrl = {
        x: this.x - n.x * curveDepth,
        y: this.y - n.y * curveDepth
      };

      // Selection glow
      if (this.selected) {
        ctx.save();
        ctx.shadowColor = '#FFD45A';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = 'rgba(255, 212, 90, 0.7)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(ctrl.x, ctrl.y, b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }

      // Metallic back casing
      ctx.strokeStyle = '#33536d';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x - n.x * 3, a.y - n.y * 3);
      ctx.quadraticCurveTo(ctrl.x - n.x * 4, ctrl.y - n.y * 4, b.x - n.x * 3, b.y - n.y * 3);
      ctx.stroke();

      // Reflective silver parabolic surface (#B8C6D1 -> #F4FAFF)
      const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      grad.addColorStop(0, '#9eb0be');
      grad.addColorStop(0.5, this.isLit ? '#FFF8D6' : '#F4FAFF');
      grad.addColorStop(1, '#B8C6D1');

      ctx.strokeStyle = grad;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(ctrl.x, ctrl.y, b.x, b.y);
      ctx.stroke();

      // Focal axis tick at mirror center
      ctx.fillStyle = this.isLit ? '#FFD45A' : '#A7DFF5';
      ctx.beginPath();
      ctx.arc(this.x - n.x * (curveDepth * 0.45), this.y - n.y * (curveDepth * 0.45), 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Handle arm & grab knob
      ctx.strokeStyle = this.selected ? '#FFD45A' : '#A7DFF5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.x - n.x * 6, this.y - n.y * 6);
      ctx.lineTo(handle.x, handle.y);
      ctx.stroke();

      ctx.fillStyle = this.isDragging ? '#FFD45A' : (this.selected ? '#35BDF2' : '#123B59');
      ctx.strokeStyle = this.selected ? '#FFD45A' : '#F4FAFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(handle.x, handle.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Label tag
      ctx.fillStyle = this.selected ? '#FFD45A' : '#F4FAFF';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.label, this.x, this.y + 42);

      // Subtle dashed preview extension while adjusting
      if ((showPreviewGuide || this.previewTimer > 0 || this.isDragging) && this.lastReflectedDir && this.lastHitPoint) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 212, 90, 0.38)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(this.lastHitPoint.x, this.lastHitPoint.y);
        ctx.lineTo(
          this.lastHitPoint.x + this.lastReflectedDir.x * 220,
          this.lastHitPoint.y + this.lastReflectedDir.y * 220
        );
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }
  }

  global.GC = global.GC || {};
  global.GC.ParabolicReflector = ParabolicReflector;
})(window);
