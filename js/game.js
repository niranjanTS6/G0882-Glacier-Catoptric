(function (global) {
  'use strict';

  const P = global.GC.Physics;
  const ParabolicReflector = global.GC.ParabolicReflector;
  const SolarReceiver = global.GC.SolarReceiver;
  const SunlightSystem = global.GC.SunlightSystem;
  const PolarityBlock = global.GC.PolarityBlock;
  const PolaritySystem = global.GC.PolaritySystem;
  const CrevasseBridge = global.GC.CrevasseBridge;
  const SnowCornice = global.GC.SnowCornice;
  const Player = global.GC.Player;
  const InputManager = global.GC.InputManager;
  const HUDManager = global.GC.HUDManager;

  class GameEngine {
    constructor() {
      this.worldW = 1000;
      this.worldH = 580;

      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.menuBgCanvas = document.getElementById('menu-bg-canvas');
      this.menuBgCtx = this.menuBgCanvas.getContext('2d');

      this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'won' | 'lost' | 'victory_anim'
      this.currentLevelIndex = 0;
      this.levelCfg = null;

      this.reflectors = [];
      this.receivers = [];
      this.bridges = [];
      this.blocks = [];
      this.hazards = [];
      this.blockerWalls = [];
      this.blockerSegments = [];
      this.platforms = [];
      this.player = new Player(80, 420);

      this.sunlight = new SunlightSystem();
      this.polaritySys = new PolaritySystem();
      this.hud = new HUDManager(this);
      this.input = new InputManager(this.canvas, this);

      this.activeReflectorIndex = 0;
      this.selectedObjectList = [];
      this.selectedObjectIndex = 0;
      this.selectedBlock = null;

      this.levelScore = 0;
      this.totalRunScore = 0;
      this.usedReset = false;
      this.awardedPairs = new Set();
      this.timeRemaining = 0;
      this.tutorialStep = 0;
      this.tutorialTimer = 0;
      this.victoryAnimTimer = 0;

      this.ambientSnow = this._createSnowFlakes(75, this.worldW, this.worldH);
      this.menuSnow = this._createSnowFlakes(65, 1280, 720);
      this.floatingPopups = [];

      this.animTime = 0;
      this.lastFrameTime = performance.now();
      this.menuBgTime = 0;

      const saveData = global.GC.Storage.load();
      global.GC.Audio.setEnabled(saveData.soundEnabled);
      this.hud.updateSoundButton(saveData.soundEnabled);
    }

    _createSnowFlakes(count, w, h) {
      const arr = [];
      for (let i = 0; i < count; i++) {
        arr.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.2 + Math.random() * 2.4,
          vy: 18 + Math.random() * 28,
          vx: -10 + Math.random() * 20,
          alpha: 0.25 + Math.random() * 0.55
        });
      }
      return arr;
    }

    isInGameViewport() {
      return !document.getElementById('game-viewport').classList.contains('hidden');
    }

    startLoop() {
      const loop = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;

        if (this.state === 'menu') {
          this.menuBgTime += dt;
          this.renderMenuBackground(dt);
        } else if (this.state === 'playing') {
          this.animTime += dt;
          this.update(dt);
          this.render();
        } else if (this.state === 'victory_anim') {
          this.animTime += dt;
          this.updateVictoryAnim(dt);
          this.render();
        } else if (this.state === 'paused' || this.state === 'won' || this.state === 'lost') {
          this.render();
        }

        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    loadLevel(levelNum, isRestart = false) {
      const cfg = global.GC.LEVELS.find((l) => l.num === levelNum) || global.GC.LEVELS[0];
      this.currentLevelIndex = cfg.num - 1;
      this.levelCfg = cfg;

      if (!isRestart) {
        this.usedReset = false;
      }

      this.platforms = cfg.platforms.map((p) => ({ ...p }));
      this.blockerWalls = (cfg.blockerWalls || []).map((w) => ({ ...w }));
      this.blockerSegments = this._buildBlockerSegments();

      this.reflectors = cfg.reflectors.map((r) => new ParabolicReflector(r));
      this.receivers = cfg.receivers.map((r) => new SolarReceiver(r));
      this.bridges = cfg.bridges.map((b) => new CrevasseBridge(b));
      this.blocks = cfg.blocks.map((b) => new PolarityBlock(b));
      this.hazards = (cfg.hazards || []).map((h) => new SnowCornice(h));

      this.sunlight.setEmitters(cfg.emitters);
      this.player.reset(cfg.spawn.x, cfg.spawn.y);

      this.levelScore = 0;
      this.awardedPairs.clear();
      this.floatingPopups = [];
      this.timeRemaining = cfg.timeLimit || 0;

      // Selection state
      this.activeReflectorIndex = 0;
      this.selectedBlock = null;
      this._rebuildSelectionCycle();
      this._applySelections();

      // Tutorial init
      this.tutorialStep = 0;
      this.tutorialTimer = 0;

      this.hud.initLevel(cfg);
      if (cfg.tutorialSteps && cfg.tutorialSteps.length > 0) {
        const st = cfg.tutorialSteps[0];
        this.hud.showBanner(st.tag, st.text);
      } else {
        this.hud.showBanner(`LEVEL ${cfg.num}`, `${cfg.name} — ${cfg.difficulty}`, 3600);
      }

      this.state = 'playing';
      this._hideAllDialogs();
      this._showGameViewport(true);

      // Run initial raytrace & bridge check so frame 1 is immediately accurate
      this.sunlight.trace(this.reflectors, this.receivers, this.blockerSegments, this.worldW, this.worldH);
      this._evaluateBridges(true);
      this.hud.update(this._getHudSnapshot());
    }

    restartCurrentLevel(markReset = true) {
      if (!this.levelCfg) return;
      if (markReset) {
        this.usedReset = true;
      }
      global.GC.Audio.playSelect();
      this.loadLevel(this.levelCfg.num, true);
    }

    _buildBlockerSegments() {
      const segs = [];
      // Solid platform cliffs block light rays
      for (const p of this.platforms) {
        segs.push({ a: { x: p.x1, y: p.y1 }, b: { x: p.x2, y: p.y2 } });
        segs.push({ a: { x: p.x1, y: p.y1 }, b: { x: p.x1, y: this.worldH } });
        segs.push({ a: { x: p.x2, y: p.y2 }, b: { x: p.x2, y: this.worldH } });
      }
      // Observatory / tower wall brackets
      for (const w of this.blockerWalls) {
        segs.push({ a: { x: w.x, y: w.y }, b: { x: w.x + w.w, y: w.y } });
        segs.push({ a: { x: w.x + w.w, y: w.y }, b: { x: w.x + w.w, y: w.y + w.h } });
        segs.push({ a: { x: w.x + w.w, y: w.y + w.h }, b: { x: w.x, y: w.y + w.h } });
        segs.push({ a: { x: w.x, y: w.y + w.h }, b: { x: w.x, y: w.y } });
      }
      return segs;
    }

    _rebuildSelectionCycle() {
      this.selectedObjectList = [
        ...this.reflectors.map((r) => ({ type: 'reflector', item: r })),
        ...this.blocks.map((b) => ({ type: 'block', item: b }))
      ];
      this.selectedObjectIndex = 0;
    }

    _applySelections() {
      this.reflectors.forEach((r, idx) => {
        r.selected = idx === this.activeReflectorIndex;
      });
      this.blocks.forEach((b) => {
        b.selected = b === this.selectedBlock;
      });
    }

    selectReflector(refl) {
      const idx = this.reflectors.indexOf(refl);
      if (idx !== -1) {
        this.activeReflectorIndex = idx;
        this._applySelections();
        global.GC.Audio.playSelect();
      }
    }

    selectBlock(block) {
      this.selectedBlock = block;
      this._applySelections();
      global.GC.Audio.playSelect();
    }

    cycleSelectedObject() {
      if (!this.selectedObjectList.length) return;
      this.selectedObjectIndex = (this.selectedObjectIndex + 1) % this.selectedObjectList.length;
      const sel = this.selectedObjectList[this.selectedObjectIndex];
      if (sel.type === 'reflector') {
        this.selectReflector(sel.item);
        this.hud.showBanner('OBJECT SELECTED', `Reflector ${sel.item.label} — Tilt with W/S or Arrow Keys`, 2000);
      } else {
        this.selectBlock(sel.item);
        this.hud.showBanner(
          'BLOCK SELECTED',
          `${sel.item.label} (${sel.item.polarity === '+' ? '+ Positive' : '− Negative'}) — Press E or Space to place in bridge`,
          2200
        );
      }
    }

    nudgeActiveReflector(deltaDeg) {
      const refl = this.reflectors[this.activeReflectorIndex];
      if (!refl) return;
      refl.nudge(deltaDeg);
      global.GC.Audio.playTiltTick();
    }

    interactKeyAction() {
      // If a block is selected, either place into nearest open bridge slot OR remove from current slot
      if (this.selectedBlock) {
        const b = this.selectedBlock;
        if (b.placedBridgeId !== null) {
          const br = this.bridges.find((item) => item.id === b.placedBridgeId);
          if (br) br.removeBlock(b);
          b.x = b.homeX;
          b.y = b.homeY;
          global.GC.Audio.playSelect();
          return;
        }
        // Try nearest bridge first
        const sortedBridges = [...this.bridges].sort(
          (a, c) =>
            Math.abs((a.x1 + a.x2) / 2 - this.player.x) - Math.abs((c.x1 + c.x2) / 2 - this.player.x)
        );
        for (const br of sortedBridges) {
          const res = br.placeInFirstOpenSlot(b);
          if (res.snapped) {
            this._handleSnapFeedback(br, b, res);
            return;
          }
        }
      }

      // Otherwise interact with nearest reflector or receiver near player
      let bestRefl = null;
      let bestDist = 90;
      for (const r of this.reflectors) {
        const d = P.dist({ x: this.player.x, y: this.player.y - 20 }, { x: r.x, y: r.y });
        if (d < bestDist) {
          bestDist = d;
          bestRefl = r;
        }
      }
      if (bestRefl) {
        this.selectReflector(bestRefl);
        this.hud.showBanner('REFLECTOR ACTIVE', `Selected ${bestRefl.label}. Use W/S or drag handle to tilt.`, 2000);
        return;
      }

      // Or pick up nearest polarity block near player
      let bestBlock = null;
      let bestBDist = 90;
      for (const b of this.blocks) {
        const d = P.dist({ x: this.player.x, y: this.player.y - 16 }, { x: b.x, y: b.y });
        if (d < bestBDist) {
          bestBDist = d;
          bestBlock = b;
        }
      }
      if (bestBlock) {
        this.selectBlock(bestBlock);
      }
    }

    confirmKeyAction() {
      // Confirm active reflector alignment or place selected block
      if (this.selectedBlock && this.selectedBlock.placedBridgeId === null) {
        this.interactKeyAction();
        return;
      }
      const refl = this.reflectors[this.activeReflectorIndex];
      if (refl) {
        refl.confirmed = true;
        global.GC.Audio.playSelect();
        const hitting = this.receivers.some((r) => r.isHit);
        if (hitting) {
          this.hud.showBanner('ALIGNMENT CONFIRMED', `${refl.label} locked on target! Hold beam to charge.`, 2000);
        } else {
          this.hud.showBanner('CHECK BEAM PATH', `${refl.label} at ${Math.round(refl.angle)}° — Adjust toward a solar receiver.`, 2000);
        }
      }
    }

    onCanvasMouseDown(mx, my, input) {
      // 1. Reflector handle or body
      for (const refl of this.reflectors) {
        if (refl.hitTestHandle(mx, my) || refl.hitTestBody(mx, my)) {
          this.selectReflector(refl);
          refl.isDragging = true;
          input.dragTarget = { type: 'reflector', item: refl };
          return;
        }
      }

      // 2. Polarity block
      for (let i = this.blocks.length - 1; i >= 0; i--) {
        const b = this.blocks[i];
        if (b.hitTest(mx, my)) {
          this.selectBlock(b);
          b.isDragging = true;
          if (b.placedBridgeId !== null) {
            const br = this.bridges.find((item) => item.id === b.placedBridgeId);
            if (br) br.removeBlock(b);
          }
          input.dragOffset.x = b.x - mx;
          input.dragOffset.y = b.y - my;
          input.dragTarget = { type: 'block', item: b };
          return;
        }
      }

      // 3. Solar receiver inspection
      for (const rec of this.receivers) {
        if (rec.hitTest(mx, my)) {
          this.hud.showInspector(rec);
          global.GC.Audio.playSelect();
          return;
        }
      }

      this.hud.hideInspector();
    }

    onCanvasMouseMove(mx, my, input) {
      if (input.dragTarget) {
        if (input.dragTarget.type === 'reflector') {
          input.dragTarget.item.aimHandleToward(mx, my);
          global.GC.Audio.playTiltTick();
        } else if (input.dragTarget.type === 'block') {
          const b = input.dragTarget.item;
          b.x = P.clamp(mx + input.dragOffset.x, 30, this.worldW - 30);
          b.y = P.clamp(my + input.dragOffset.y, 40, this.worldH - 30);
        }
        return;
      }

      // Hover state for cursor feedback
      let hoverInteractive = false;
      for (const r of this.reflectors) {
        r.isHovered = r.hitTestHandle(mx, my) || r.hitTestBody(mx, my);
        if (r.isHovered) hoverInteractive = true;
      }
      for (const b of this.blocks) {
        if (b.hitTest(mx, my)) hoverInteractive = true;
      }
      for (const rec of this.receivers) {
        if (rec.hitTest(mx, my)) hoverInteractive = true;
      }
      this.canvas.style.cursor = hoverInteractive ? 'grab' : 'crosshair';
    }

    onCanvasDragEnd(dragTarget) {
      if (dragTarget.type === 'reflector') {
        dragTarget.item.isDragging = false;
      } else if (dragTarget.type === 'block') {
        const b = dragTarget.item;
        b.isDragging = false;
        let snappedAny = false;
        for (const br of this.bridges) {
          const res = br.trySnapBlock(b, 56);
          if (res.snapped) {
            snappedAny = true;
            this._handleSnapFeedback(br, b, res);
            break;
          }
        }
        if (!snappedAny) {
          // Return smoothly near home tray if dropped over a deep crevasse
          const overCrevasse = this.bridges.some((br) => b.x >= br.x1 && b.x <= br.x2);
          if (overCrevasse || b.y > 475) {
            b.x = b.homeX;
            b.y = b.homeY;
          }
        }
      }
    }

    _handleSnapFeedback(bridge, block, snapRes) {
      if (snapRes.repel) {
        global.GC.Audio.playRepel();
        this.hud.showBanner('POLARITY REPULSION!', 'Matching polarities (+/+ or −/−) repel! Pair opposite (+ and −) blocks.', 2800);
      } else if (snapRes.oppositePair) {
        global.GC.Audio.playSnap();
        const pairKey = `${bridge.id}:${Math.min(snapRes.slotIndex, snapRes.slotIndex)}`;
        // Award +150 once per newly formed adjacent opposite polarity connection
        for (let i = 0; i < bridge.slots.length - 1; i++) {
          const sA = bridge.slots[i].block;
          const sB = bridge.slots[i + 1].block;
          if (sA && sB && sA.polarity !== sB.polarity) {
            const key = `${bridge.id}:pair:${i}`;
            if (!this.awardedPairs.has(key)) {
              this.awardedPairs.add(key);
              this._awardPoints(150, (sA.x + sB.x) / 2, sA.y - 24, '+150 Polarity Pair!');
            }
          }
        }
      } else {
        global.GC.Audio.playSelect();
      }
    }

    _awardPoints(pts, x, y, label) {
      this.levelScore += pts;
      this.floatingPopups.push({
        x,
        y,
        text: label || `+${pts}`,
        life: 1.4
      });
    }

    _evaluateBridges(silent = false) {
      for (const br of this.bridges) {
        br.evaluate(this.receivers);
        if (br.justStabilized && !silent) {
          global.GC.Audio.playBridgeLock();
          if (!br.stableAwarded) {
            br.stableAwarded = true;
            this._awardPoints(300, (br.x1 + br.x2) / 2, br.y - 36, '+300 Bridge Stable!');
          }
          this.hud.showBanner('BRIDGE STABILIZED', `${br.label} is locked and safe to cross!`, 2400);
        }
      }
    }

    update(dt) {
      // Ambient snow
      for (const s of this.ambientSnow) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.y > this.worldH) {
          s.y = -5;
          s.x = Math.random() * this.worldW;
        }
        if (s.x < 0) s.x = this.worldW;
        if (s.x > this.worldW) s.x = 0;
      }

      // Level solar window timer
      if (this.levelCfg.timeLimit) {
        this.timeRemaining -= dt;
        if (this.timeRemaining <= 0) {
          this.timeRemaining = 0;
          this.triggerLose('The solar alignment window closed before all glacier systems stabilized.');
          return;
        }
      }

      // Keyboard reflector tilting
      const tiltDir = this.input.getTiltDir();
      if (tiltDir !== 0) {
        const refl = this.reflectors[this.activeReflectorIndex];
        if (refl) {
          refl.nudge(tiltDir * 48 * dt);
          global.GC.Audio.playTiltTick();
        }
      }

      // Update reflectors & sunlight raytracing
      for (const r of this.reflectors) r.update(dt);
      this.sunlight.update(dt);
      this.sunlight.trace(this.reflectors, this.receivers, this.blockerSegments, this.worldW, this.worldH);

      // Award +200 for reflector alignment when a lit reflector contributes to hitting a receiver
      const anyReceiverHit = this.receivers.some((r) => r.isHit);
      if (anyReceiverHit) {
        for (const refl of this.reflectors) {
          if (refl.isLit && !refl.alignmentAwarded) {
            refl.alignmentAwarded = true;
            this._awardPoints(200, refl.x, refl.y - 45, '+200 Alignment!');
          }
        }
      }

      // Update solar receivers
      for (const rec of this.receivers) {
        const wasHit = rec.isHit;
        rec.update(dt);
        if (wasHit && !rec.activated && Math.random() < dt * 2.5) {
          global.GC.Audio.playReceiverHit();
        }
        if (rec.justActivated) {
          global.GC.Audio.playReceiverActivated();
          if (!rec.activationAwarded) {
            rec.activationAwarded = true;
            this._awardPoints(300, rec.x, rec.y - 36, `+300 ${rec.label} Active!`);
          }
          this.hud.showBanner('SOLAR RECEIVER ACTIVATED', `${rec.label} charged! ${rec.linkedDesc}.`, 2800);
        }
      }

      // Update polarity physics & bridges
      this.polaritySys.update(dt, this.blocks, this.bridges);
      this._evaluateBridges(false);
      for (const br of this.bridges) br.update(dt);

      // Update player movement
      const moveDir = this.input.getMoveDir();
      this.player.update(dt, moveDir, this.platforms, this.bridges, this.worldW, (blockedBridge) => {
        global.GC.Audio.playRepel();
        this.hud.showBanner(
          'BRIDGE NOT READY',
          `${blockedBridge.label}: ${blockedBridge.statusText}. Stabilize before crossing!`,
          2300
        );
      });

      // Update snow cornice hazards & player collisions
      for (const h of this.hazards) {
        h.update(dt);
        if (h.justWarned) {
          global.GC.Audio.playWarning();
        }
        if (h.checkPlayerCollision(this.player)) {
          if (this.player.takeDamage(34)) {
            global.GC.Audio.playDamage();
            this.hud.showBanner('SNOW CORNICE IMPACT!', 'Took 34% damage! Wait for cornice warning cycles before crossing.', 2600);
            if (this.player.health <= 0) {
              this.triggerLose('Your explorer suit was overwhelmed by collapsing snow cornices.');
              return;
            }
          }
        }
      }

      // Update floating popups
      for (let i = this.floatingPopups.length - 1; i >= 0; i--) {
        const fp = this.floatingPopups[i];
        fp.y -= 28 * dt;
        fp.life -= dt;
        if (fp.life <= 0) this.floatingPopups.splice(i, 1);
      }

      // Level 1 guided tutorial progression
      if (this.levelCfg.num === 1 && this.levelCfg.tutorialSteps) {
        this._updateLevel1Tutorial(dt);
      }

      // Check Win Condition: all receivers activated + all bridges stable + player reaches exit
      const allReceiversReady = this.receivers.every((r) => r.activated);
      const allBridgesReady = this.bridges.every((b) => b.state === 'stable');
      const exitDist = P.dist({ x: this.player.x, y: this.player.y }, this.levelCfg.exit);
      if (allReceiversReady && allBridgesReady && exitDist < 36) {
        this.triggerWin();
        return;
      }

      this.hud.update(this._getHudSnapshot());
    }

    _updateLevel1Tutorial(dt) {
      const steps = this.levelCfg.tutorialSteps;
      this.tutorialTimer += dt;
      const r1 = this.reflectors[0];
      const sr1 = this.receivers[0];
      const b1 = this.bridges[0];

      if (this.tutorialStep === 0 && this.tutorialTimer > 2.4) {
        this.tutorialStep = 1;
        this.tutorialTimer = 0;
        this.hud.showBanner(steps[1].tag, steps[1].text);
      } else if (this.tutorialStep === 1 && (this.tutorialTimer > 2.6 || (r1 && Math.abs(r1.angle - r1.initialAngle) > 2))) {
        this.tutorialStep = 2;
        this.tutorialTimer = 0;
        this.hud.showBanner(steps[2].tag, steps[2].text);
      } else if (this.tutorialStep === 2 && sr1 && sr1.isHit) {
        this.tutorialStep = 3;
        this.tutorialTimer = 0;
        this.hud.showBanner(steps[3].tag, steps[3].text);
      } else if (this.tutorialStep === 3 && sr1 && sr1.activated) {
        this.tutorialStep = 4;
        this.tutorialTimer = 0;
        this.hud.showBanner(steps[4].tag, steps[4].text);
      } else if (this.tutorialStep === 4 && (this.tutorialTimer > 2.5 || this.selectedBlock !== null)) {
        this.tutorialStep = 5;
        this.tutorialTimer = 0;
        this.hud.showBanner(steps[5].tag, steps[5].text);
      } else if (this.tutorialStep === 5 && b1 && b1.state === 'stable') {
        this.tutorialStep = 6;
        this.tutorialTimer = 0;
        this.hud.showBanner(steps[6].tag, steps[6].text);
      }
    }

    _getHudSnapshot() {
      return {
        score: this.levelScore,
        player: this.player,
        timeLimit: this.levelCfg.timeLimit,
        timeRemaining: this.timeRemaining,
        receivers: this.receivers,
        bridges: this.bridges,
        blocks: this.blocks,
        hazards: this.hazards,
        activeReflector: this.reflectors[this.activeReflectorIndex] || null,
        selectedBlock: this.selectedBlock
      };
    }

    triggerWin() {
      const noDamageBonus = this.player.tookDamage ? 0 : 250;
      const noResetBonus = this.usedReset ? 0 : 200;
      const completionBonus = 1000;
      const finalLevelScore = this.levelScore + completionBonus + noDamageBonus + noResetBonus;

      // Compute rating S / A / B / C
      let rating = 'B';
      if (!this.player.tookDamage && !this.usedReset) rating = 'S';
      else if (noDamageBonus > 0 || noResetBonus > 0) rating = 'A';
      else if (this.player.health < 50) rating = 'C';

      global.GC.Storage.recordLevelResult(this.levelCfg.num, finalLevelScore, rating);
      global.GC.Audio.playWin();

      const breakdownHtml = `
        <div class="score-row"><span>Mechanics &amp; Alignment</span><strong>+${this.levelScore}</strong></div>
        <div class="score-row"><span>Level Completion</span><strong>+${completionBonus}</strong></div>
        <div class="score-row"><span>No Damage Bonus</span><strong>+${noDamageBonus}</strong></div>
        <div class="score-row"><span>No Restart Bonus</span><strong>+${noResetBonus}</strong></div>
        <div class="score-row highlight"><span>FINAL LEVEL SCORE (Rating: ${rating})</span><strong>${finalLevelScore}</strong></div>
      `;

      const summaryItems = this.levelCfg.learningSummary.map((t) => `<li>${t}</li>`).join('');

      if (this.levelCfg.num === 5) {
        this.state = 'victory_anim';
        this.victoryAnimTimer = 0;
        this._pendingVictoryData = { breakdownHtml, summaryItems };
      } else {
        this.state = 'won';
        document.getElementById('win-heading').textContent = `LEVEL ${this.levelCfg.num} COMPLETED`;
        document.getElementById('win-score-breakdown').innerHTML = breakdownHtml;
        document.getElementById('win-learning-list').innerHTML = summaryItems;
        document.getElementById('win-overlay').classList.add('active');
      }
    }

    updateVictoryAnim(dt) {
      this.victoryAnimTimer += dt;
      for (const s of this.ambientSnow) {
        s.y += s.vy * dt * 0.6;
        if (s.y > this.worldH) s.y = -5;
      }
      if (this.victoryAnimTimer >= 2.6 && this._pendingVictoryData) {
        const data = this._pendingVictoryData;
        this._pendingVictoryData = null;
        this.state = 'won';
        document.getElementById('victory-score-breakdown').innerHTML = data.breakdownHtml;
        document.getElementById('victory-learning-list').innerHTML = data.summaryItems;
        document.getElementById('victory-overlay').classList.add('active');
      }
    }

    triggerLose(reasonText) {
      this.state = 'lost';
      global.GC.Audio.playLose();
      document.getElementById('lose-reason').textContent = reasonText;
      document.getElementById('lose-overlay').classList.add('active');
    }

    togglePause() {
      if (this.state === 'playing') {
        this.state = 'paused';
        document.getElementById('pause-overlay').classList.add('active');
      } else if (this.state === 'paused') {
        this.state = 'playing';
        document.getElementById('pause-overlay').classList.remove('active');
      }
    }

    goToMainMenu() {
      this.state = 'menu';
      this._hideAllDialogs();
      this._showGameViewport(false);
      document.getElementById('main-menu').classList.add('active');
      if (global.GC.refreshMenuStats) global.GC.refreshMenuStats();
    }

    _hideAllDialogs() {
      ['pause-overlay', 'win-overlay', 'lose-overlay', 'victory-overlay', 'modal-screen'].forEach((id) => {
        document.getElementById(id).classList.remove('active');
      });
    }

    _showGameViewport(show) {
      const vp = document.getElementById('game-viewport');
      const mm = document.getElementById('main-menu');
      if (show) {
        mm.classList.remove('active');
        vp.classList.remove('hidden');
      } else {
        vp.classList.add('hidden');
      }
    }

    // ==================== RENDERING ====================

    render() {
      const ctx = this.ctx;
      const w = this.worldW;
      const h = this.worldH;
      ctx.clearRect(0, 0, w, h);

      this._drawAlpineBackdrop(ctx, w, h);
      this._drawLevelEnvironment(ctx);
      this._drawReceiverConduits(ctx);

      // Bridges & Crevasses
      for (const br of this.bridges) {
        br.draw(ctx);
      }

      // Platforms & Ice Cliffs
      this._drawPlatforms(ctx);

      // Blocker walls (Observatory / Tower brackets)
      for (const bw of this.blockerWalls) {
        ctx.save();
        ctx.fillStyle = '#1b4f75';
        ctx.strokeStyle = '#A7DFF5';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(bw.x, bw.y, bw.w, bw.h, 4);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Exit Portal / Beacon
      this._drawExitBeacon(ctx);

      // Polarity magnetic field lines & blocks
      this.polaritySys.drawEffects(ctx, this.animTime);
      for (const b of this.blocks) {
        b.draw(ctx, this.animTime);
      }

      // Sunlight beams (show preview guide when Level >= 3 or reflector actively adjusted)
      const showPreview = this.levelCfg.num >= 3;
      this.sunlight.draw(ctx);

      // Reflectors & Receivers
      for (const r of this.reflectors) {
        r.draw(ctx, showPreview);
      }
      for (const rec of this.receivers) {
        rec.draw(ctx);
      }

      // Snow Cornice Hazards
      for (const hz of this.hazards) {
        hz.draw(ctx, this.animTime);
      }

      // Player Explorer
      this.player.draw(ctx, this.animTime);

      // Ambient falling snow
      ctx.save();
      ctx.fillStyle = '#F4FAFF';
      for (const s of this.ambientSnow) {
        ctx.globalAlpha = s.alpha;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Floating score popups
      ctx.save();
      ctx.font = 'bold 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      for (const fp of this.floatingPopups) {
        ctx.globalAlpha = P.clamp(fp.life, 0, 1);
        ctx.fillStyle = '#FFD45A';
        ctx.fillText(fp.text, fp.x, fp.y);
      }
      ctx.restore();

      // Special Level 5 victory convergence animation
      if (this.state === 'victory_anim') {
        this._drawVictoryConvergence(ctx, w, h);
      }
    }

    _drawAlpineBackdrop(ctx, w, h) {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#071c2e');
      sky.addColorStop(0.55, '#123B59');
      sky.addColorStop(1, '#1d567e');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Subtle aurora ribbon in upper sky
      ctx.save();
      const auroraGrad = ctx.createLinearGradient(0, 30, w, 170);
      auroraGrad.addColorStop(0, 'rgba(53, 189, 242, 0.05)');
      auroraGrad.addColorStop(0.5, 'rgba(75, 227, 172, 0.14)');
      auroraGrad.addColorStop(1, 'rgba(167, 223, 245, 0.05)');
      ctx.fillStyle = auroraGrad;
      ctx.beginPath();
      ctx.moveTo(0, 80);
      for (let x = 0; x <= w; x += 50) {
        const y = 75 + Math.sin(x * 0.008 + this.animTime * 0.8) * 18;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, 170);
      ctx.lineTo(0, 170);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Distant snow-capped peaks
      ctx.fillStyle = '#0e314d';
      ctx.beginPath();
      ctx.moveTo(0, 420);
      ctx.lineTo(140, 210);
      ctx.lineTo(280, 340);
      ctx.lineTo(440, 170);
      ctx.lineTo(610, 320);
      ctx.lineTo(790, 185);
      ctx.lineTo(940, 330);
      ctx.lineTo(1000, 270);
      ctx.lineTo(1000, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Midground icy ridges
      ctx.fillStyle = '#154467';
      ctx.beginPath();
      ctx.moveTo(0, 450);
      ctx.lineTo(95, 315);
      ctx.lineTo(220, 395);
      ctx.lineTo(360, 290);
      ctx.lineTo(520, 390);
      ctx.lineTo(710, 285);
      ctx.lineTo(860, 385);
      ctx.lineTo(1000, 320);
      ctx.lineTo(1000, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
    }

    _drawLevelEnvironment(ctx) {
      if (!this.levelCfg) return;
      ctx.save();

      // Decorative ice crystals on platforms
      const crystalSpots = [45, 215, 745, 955];
      for (const cx of crystalSpots) {
        const sup = this.player.getSupportAt(cx, this.platforms, []);
        if (!sup.walkable) continue;
        const gy = sup.y;
        ctx.fillStyle = 'rgba(167, 223, 245, 0.35)';
        ctx.strokeStyle = 'rgba(244, 250, 255, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - 7, gy);
        ctx.lineTo(cx - 2, gy - 18);
        ctx.lineTo(cx + 4, gy - 8);
        ctx.lineTo(cx + 8, gy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Level 3 Frozen Observatory Dome Arch
      if (this.levelCfg.num === 3) {
        ctx.strokeStyle = 'rgba(167, 223, 245, 0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(630, 260, 260, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      }

      // Level 5 Central Solar Energy Tower
      if (this.levelCfg.num === 5) {
        ctx.fillStyle = 'rgba(18, 59, 89, 0.65)';
        ctx.strokeStyle = 'rgba(167, 223, 245, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(452, 128, 76, 215, 10);
        ctx.fill();
        ctx.stroke();

        // Central tower spire
        ctx.beginPath();
        ctx.moveTo(468, 128);
        ctx.lineTo(490, 74);
        ctx.lineTo(512, 128);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#A7DFF5';
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SOLAR TOWER', 490, 328);
      }

      ctx.restore();
    }

    _drawReceiverConduits(ctx) {
      ctx.save();
      for (const br of this.bridges) {
        if (!br.requiredReceiverId) continue;
        const rec = this.receivers.find((r) => r.id === br.requiredReceiverId);
        if (!rec) continue;
        const targetX = (br.x1 + br.x2) / 2;
        const targetY = br.y;

        ctx.strokeStyle = rec.activated ? 'rgba(255, 212, 90, 0.65)' : 'rgba(167, 223, 245, 0.16)';
        ctx.lineWidth = rec.activated ? 2.5 : 1.5;
        ctx.setLineDash([6, 6]);
        if (rec.activated) ctx.lineDashOffset = -this.animTime * 28;
        ctx.beginPath();
        ctx.moveTo(rec.x, rec.y + rec.radius);
        ctx.lineTo(targetX, targetY - 8);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawPlatforms(ctx) {
      for (const p of this.platforms) {
        ctx.save();

        // Deep glacier ice body
        const grad = ctx.createLinearGradient(0, p.y1, 0, this.worldH);
        grad.addColorStop(0, '#2a6f9c');
        grad.addColorStop(0.22, '#123B59');
        grad.addColorStop(1, '#071b2c');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        ctx.lineTo(p.x2, p.y2);
        ctx.lineTo(p.x2, this.worldH);
        ctx.lineTo(p.x1, this.worldH);
        ctx.closePath();
        ctx.fill();

        // Snow crust cap
        ctx.strokeStyle = '#F4FAFF';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x1 + 3, p.y1 + 2);
        ctx.lineTo(p.x2 - 3, p.y2 + 2);
        ctx.stroke();

        // Ice-blue rim accent
        ctx.strokeStyle = '#A7DFF5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1 + 6);
        ctx.lineTo(p.x2, p.y2 + 6);
        ctx.stroke();

        ctx.restore();
      }
    }

    _drawExitBeacon(ctx) {
      const ex = this.levelCfg.exit.x;
      const ey = this.levelCfg.exit.y;
      const ready =
        this.receivers.every((r) => r.activated) && this.bridges.every((b) => b.state === 'stable');

      ctx.save();

      // Archway frame
      ctx.strokeStyle = ready ? '#4BE3AC' : '#6f93ad';
      ctx.fillStyle = ready ? 'rgba(75, 227, 172, 0.20)' : 'rgba(18, 59, 89, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(ex - 20, ey - 58, 40, 58, [18, 18, 2, 2]);
      ctx.fill();
      ctx.stroke();

      if (ready) {
        const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 5);
        const g = ctx.createRadialGradient(ex, ey - 28, 4, ex, ey - 28, 36 + pulse * 8);
        g.addColorStop(0, 'rgba(255, 248, 200, 0.9)');
        g.addColorStop(0.5, 'rgba(75, 227, 172, 0.5)');
        g.addColorStop(1, 'rgba(75, 227, 172, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ex, ey - 28, 42, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = ready ? '#4BE3AC' : '#A7DFF5';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ready ? 'EXIT OPEN' : 'EXIT LOCKED', ex, ey - 66);

      ctx.restore();
    }

    _drawVictoryConvergence(ctx, w, h) {
      const t = P.clamp(this.victoryAnimTimer / 2.4, 0, 1);
      ctx.save();
      const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, t * 520);
      grad.addColorStop(0, 'rgba(255, 248, 200, 0.85)');
      grad.addColorStop(0.4, 'rgba(255, 212, 90, 0.45)');
      grad.addColorStop(1, 'rgba(53, 189, 242, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#FFFBE0';
      ctx.font = 'bold 34px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.globalAlpha = t;
      ctx.fillText('GLACIER CONQUERED!', w / 2, h / 2 - 14);
      ctx.font = '600 17px "Segoe UI", sans-serif';
      ctx.fillStyle = '#A7DFF5';
      ctx.fillText('All optical systems synchronized.', w / 2, h / 2 + 20);
      ctx.restore();
    }

    renderMenuBackground(dt) {
      const c = this.menuBgCanvas;
      const ctx = this.menuBgCtx;
      if (c.width !== window.innerWidth || c.height !== window.innerHeight) {
        c.width = window.innerWidth;
        c.height = window.innerHeight;
      }
      const w = c.width;
      const h = c.height;
      const t = this.menuBgTime;

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#071b2d');
      sky.addColorStop(0.55, '#123B59');
      sky.addColorStop(1, '#1d577f');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Mountain silhouettes
      ctx.fillStyle = '#0d2e49';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.65);
      ctx.lineTo(w * 0.16, h * 0.36);
      ctx.lineTo(w * 0.33, h * 0.56);
      ctx.lineTo(w * 0.52, h * 0.28);
      ctx.lineTo(w * 0.72, h * 0.54);
      ctx.lineTo(w * 0.88, h * 0.32);
      ctx.lineTo(w, h * 0.52);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Animated mirror reflecting sunlight onto receiver in background!
      const sunX = w * 0.12;
      const sunY = h * 0.12;
      const mirX = w * 0.24;
      const mirY = h * 0.76;
      const recX = w * 0.82;
      const recY = h * 0.28;

      const incDir = P.norm({ x: mirX - sunX, y: mirY - sunY });
      const targetDir = P.norm({ x: recX - mirX, y: recY - mirY });
      const idealN = P.norm(P.sub(targetDir, incDir));
      const wobble = Math.sin(t * 1.1) * 0.06;
      const nAngle = Math.atan2(idealN.y, idealN.x) + wobble;
      const nVec = { x: Math.cos(nAngle), y: Math.sin(nAngle) };
      const refDir = P.reflect(incDir, nVec);
      const endX = mirX + refDir.x * (w * 0.85);
      const endY = mirY + refDir.y * (w * 0.85);

      // Sun glow
      const sg = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 60);
      sg.addColorStop(0, 'rgba(255, 248, 200, 0.95)');
      sg.addColorStop(0.5, 'rgba(255, 212, 90, 0.45)');
      sg.addColorStop(1, 'rgba(255, 212, 90, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 60, 0, Math.PI * 2);
      ctx.fill();

      // Incident & reflected beams
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 212, 90, 0.26)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(mirX, mirY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 242, 175, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(mirX, mirY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.restore();

      // Mirror dish
      const tan = { x: -nVec.y, y: nVec.x };
      ctx.strokeStyle = '#F4FAFF';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mirX - tan.x * 38, mirY - tan.y * 38);
      ctx.lineTo(mirX + tan.x * 38, mirY + tan.y * 38);
      ctx.stroke();

      // Receiver glow
      const hitDist = P.rayToPointDistance({ x: mirX, y: mirY }, refDir, { x: recX, y: recY });
      const lit = hitDist < 38;
      ctx.fillStyle = lit ? 'rgba(255, 212, 90, 0.7)' : 'rgba(167, 223, 245, 0.3)';
      ctx.beginPath();
      ctx.arc(recX, recY, lit ? 26 : 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = lit ? '#FFD45A' : '#A7DFF5';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Falling snow
      ctx.fillStyle = '#F4FAFF';
      for (const s of this.menuSnow) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.y > h) {
          s.y = -5;
          s.x = Math.random() * w;
        }
        if (s.x < 0) s.x = w;
        if (s.x > w) s.x = 0;
        ctx.globalAlpha = s.alpha;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  global.GC = global.GC || {};
  global.GC.GameEngine = GameEngine;
})(window);
