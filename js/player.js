(function (global) {
  'use strict';

  const P = global.GC.Physics;

  class Player {
    constructor(spawnX, spawnY) {
      this.spawnX = spawnX;
      this.spawnY = spawnY;
      this.x = spawnX;
      this.y = spawnY; // Bottom-center foot Y
      this.w = 24;
      this.h = 42;
      this.vx = 0;
      this.speed = 210;
      this.facing = 1;
      this.walkPhase = 0;
      this.health = 100;
      this.maxHealth = 100;
      this.invulnTimer = 0;
      this.tookDamage = false;
      this.blockedMsgCooldown = 0;
    }

    reset(spawnX, spawnY) {
      if (spawnX !== undefined) this.spawnX = spawnX;
      if (spawnY !== undefined) this.spawnY = spawnY;
      this.x = this.spawnX;
      this.y = this.spawnY;
      this.vx = 0;
      this.facing = 1;
      this.walkPhase = 0;
      this.health = this.maxHealth;
      this.invulnTimer = 0;
      this.tookDamage = false;
      this.blockedMsgCooldown = 0;
    }

    getAABB() {
      return {
        x: this.x - this.w / 2,
        y: this.y - this.h,
        w: this.w,
        h: this.h
      };
    }

    takeDamage(amount) {
      if (this.invulnTimer > 0) return false;
      this.health = Math.max(0, this.health - amount);
      this.invulnTimer = 1.1;
      this.tookDamage = true;
      return true;
    }

    /**
     * Queries walkable ground Y at a given X across solid platforms and stable bridges.
     * Returns { walkable: boolean, y: number, blockedByBridge: CrevasseBridge | null }
     */
    getSupportAt(x, platforms, bridges) {
      // Check stable bridges first
      for (const br of bridges) {
        if (x >= br.x1 - 4 && x <= br.x2 + 4) {
          if (br.isWalkable()) {
            return { walkable: true, y: br.y, blockedByBridge: null };
          }
          return { walkable: false, y: br.y, blockedByBridge: br };
        }
      }
      // Check solid glacier platforms (supports flat or sloped segments)
      for (const plat of platforms) {
        if (x >= plat.x1 && x <= plat.x2) {
          const t = (x - plat.x1) / Math.max(1, plat.x2 - plat.x1);
          const groundY = plat.y1 + (plat.y2 - plat.y1) * t;
          return { walkable: true, y: groundY, blockedByBridge: null };
        }
      }
      return { walkable: false, y: this.y, blockedByBridge: null };
    }

    update(dt, moveDir, platforms, bridges, worldW, onBlockedBridge) {
      if (this.invulnTimer > 0) {
        this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      }
      if (this.blockedMsgCooldown > 0) {
        this.blockedMsgCooldown = Math.max(0, this.blockedMsgCooldown - dt);
      }

      if (moveDir !== 0) {
        this.facing = moveDir > 0 ? 1 : -1;
        this.walkPhase += dt * 10;
      } else {
        this.walkPhase = 0;
      }

      const targetVx = moveDir * this.speed;
      this.vx = targetVx;

      const nextX = P.clamp(this.x + this.vx * dt, 22, worldW - 22);
      const probeX = nextX + this.facing * (this.w * 0.35);
      const support = this.getSupportAt(probeX, platforms, bridges);

      if (support.walkable) {
        this.x = nextX;
        const centerSupport = this.getSupportAt(this.x, platforms, bridges);
        if (centerSupport.walkable) {
          this.y = centerSupport.y;
        } else {
          this.y = support.y;
        }
      } else if (support.blockedByBridge && moveDir !== 0 && this.blockedMsgCooldown <= 0) {
        this.blockedMsgCooldown = 1.4;
        if (onBlockedBridge) onBlockedBridge(support.blockedByBridge);
      }
    }

    draw(ctx, time) {
      ctx.save();
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0) {
        ctx.globalAlpha = 0.45;
      }

      const cx = this.x;
      const by = this.y;
      const bob = this.walkPhase > 0 ? Math.abs(Math.sin(this.walkPhase)) * 2.5 : 0;
      const stride = this.walkPhase > 0 ? Math.sin(this.walkPhase) * 6 : 0;

      // Ground shadow
      ctx.fillStyle = 'rgba(5, 19, 32, 0.4)';
      ctx.beginPath();
      ctx.ellipse(cx, by + 1, 13, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Boots / legs
      ctx.strokeStyle = '#123B59';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 3, by - 12 - bob);
      ctx.lineTo(cx - 4 - stride, by - 2);
      ctx.moveTo(cx + 3, by - 12 - bob);
      ctx.lineTo(cx + 4 + stride, by - 2);
      ctx.stroke();

      // Solar backpack
      ctx.fillStyle = '#33536d';
      ctx.strokeStyle = '#A7DFF5';
      ctx.lineWidth = 1.3;
      const packX = this.facing > 0 ? cx - 12 : cx + 4;
      ctx.beginPath();
      ctx.roundRect(packX, by - 30 - bob, 8, 16, 3);
      ctx.fill();
      ctx.stroke();

      // Insulated alpine parka torso
      ctx.fillStyle = '#257aa8';
      ctx.strokeStyle = '#F4FAFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - 9, by - 31 - bob, 18, 20, 6);
      ctx.fill();
      ctx.stroke();

      // Fluttering scarf
      const scarfWave = Math.sin(time * 6 + this.walkPhase) * 3;
      ctx.strokeStyle = '#FF9F43';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx, by - 30 - bob);
      ctx.quadraticCurveTo(
        cx - this.facing * 10,
        by - 28 - bob + scarfWave,
        cx - this.facing * 15,
        by - 23 - bob + scarfWave
      );
      ctx.stroke();

      // Hood & head
      ctx.fillStyle = '#F4FAFF';
      ctx.strokeStyle = '#A7DFF5';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, by - 37 - bob, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cyan glacier goggles
      const eyeX = cx + this.facing * 3.5;
      ctx.fillStyle = '#35BDF2';
      ctx.strokeStyle = '#123B59';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(eyeX - 4.5, by - 40 - bob, 9, 5, 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  global.GC = global.GC || {};
  global.GC.Player = Player;
})(window);
