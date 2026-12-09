(function (global) {
  'use strict';

  class HUDManager {
    constructor(game) {
      this.game = game;
      this.el = {
        levelNum: document.getElementById('hud-level-num'),
        levelName: document.getElementById('hud-level-name'),
        score: document.getElementById('hud-score'),
        healthFill: document.getElementById('hud-health-fill'),
        healthText: document.getElementById('hud-health-text'),
        timerBox: document.getElementById('hud-timer-box'),
        levelTimer: document.getElementById('hud-level-timer'),
        objective: document.getElementById('hud-objective'),
        playerPos: document.getElementById('hud-player-pos'),
        collected: document.getElementById('hud-collected'),
        blocksList: document.getElementById('hud-blocks-list'),
        receiversList: document.getElementById('hud-receivers-list'),
        reflName: document.getElementById('hud-refl-name'),
        reflAngle: document.getElementById('hud-refl-angle'),
        alignmentAcc: document.getElementById('hud-alignment-acc'),
        alignmentFill: document.getElementById('hud-alignment-fill'),
        selectedPolarity: document.getElementById('hud-selected-polarity'),
        bridgeStability: document.getElementById('hud-bridge-stability'),
        hazardTimer: document.getElementById('hud-hazard-timer'),
        stageBanner: document.getElementById('stage-banner'),
        stageBannerTag: document.getElementById('stage-banner-tag'),
        stageBannerText: document.getElementById('stage-banner-text'),
        inspector: document.getElementById('receiver-inspector'),
        inspectorTitle: document.getElementById('inspector-title'),
        inspectorBody: document.getElementById('inspector-body'),
        soundBtn: document.getElementById('btn-hud-sound')
      };
      this.bannerTimeout = null;
      this.lastBlockSignature = '';
      this.lastReceiverSignature = '';
    }

    initLevel(levelCfg) {
      this.el.levelNum.textContent = `LEVEL ${levelCfg.num}`;
      this.el.levelName.textContent = levelCfg.name;
      this.el.objective.textContent = levelCfg.objective;
      if (levelCfg.timeLimit) {
        this.el.timerBox.classList.remove('hidden');
      } else {
        this.el.timerBox.classList.add('hidden');
      }
      this.lastBlockSignature = '';
      this.lastReceiverSignature = '';
      this.hideInspector();
    }

    showBanner(tag, text, durationMs = 0) {
      this.el.stageBannerTag.textContent = tag;
      this.el.stageBannerText.textContent = text;
      this.el.stageBanner.classList.remove('hidden');
      if (this.bannerTimeout) {
        clearTimeout(this.bannerTimeout);
        this.bannerTimeout = null;
      }
      if (durationMs > 0) {
        this.bannerTimeout = setTimeout(() => {
          this.el.stageBanner.classList.add('hidden');
        }, durationMs);
      }
    }

    hideBanner() {
      this.el.stageBanner.classList.add('hidden');
    }

    showInspector(receiver) {
      this.el.inspectorTitle.textContent = `${receiver.label} — ${receiver.activated ? 'ACTIVATED' : 'AWAITING SOLAR CHARGE'}`;
      this.el.inspectorBody.innerHTML = `
        <div><strong>Energy:</strong> ${Math.round(receiver.energy)}% (Need ${receiver.requiredDuration.toFixed(1)}s sustained beam)</div>
        <div><strong>Function:</strong> ${receiver.linkedDesc}</div>
        <div><strong>Guidance:</strong> ${receiver.hintText}</div>
      `;
      this.el.inspector.classList.remove('hidden');
    }

    hideInspector() {
      this.el.inspector.classList.add('hidden');
    }

    updateSoundButton(enabled) {
      this.el.soundBtn.textContent = enabled ? '🔊 Sound' : '🔇 Muted';
    }

    update(state) {
      // Score & Health
      this.el.score.textContent = String(state.score);
      const hpPct = Math.round((state.player.health / state.player.maxHealth) * 100);
      this.el.healthFill.style.width = `${hpPct}%`;
      this.el.healthFill.style.background =
        hpPct > 60
          ? 'linear-gradient(90deg, #4BE3AC, #35BDF2)'
          : hpPct > 30
            ? 'linear-gradient(90deg, #FF9F43, #FFD45A)'
            : 'linear-gradient(90deg, #FF786B, #FF9F43)';
      this.el.healthText.textContent = `${hpPct}%`;

      // Level Timer
      if (state.timeLimit) {
        const rem = Math.max(0, Math.ceil(state.timeRemaining));
        const mins = Math.floor(rem / 60);
        const secs = String(rem % 60).padStart(2, '0');
        this.el.levelTimer.textContent = `${mins}:${secs}`;
        this.el.levelTimer.style.color = rem <= 20 ? '#FF786B' : '#FFD45A';
      }

      // Player position & systems ready
      this.el.playerPos.textContent = `${Math.round(state.player.x)}, ${Math.round(state.player.y)}`;
      const recReady = state.receivers.filter((r) => r.activated).length;
      const brReady = state.bridges.filter((b) => b.state === 'stable').length;
      const totalSystems = state.receivers.length + state.bridges.length;
      this.el.collected.textContent = `${recReady + brReady} / ${totalSystems}`;

      // Polarity Blocks List
      const blockSig = state.blocks
        .map((b) => `${b.id}:${b.selected ? 1 : 0}:${b.placedBridgeId || 'free'}`)
        .join('|');
      if (blockSig !== this.lastBlockSignature) {
        this.lastBlockSignature = blockSig;
        this.el.blocksList.innerHTML = '';
        for (const b of state.blocks) {
          const chip = document.createElement('div');
          chip.className = `block-chip${b.selected ? ' selected' : ''}`;
          const posNegClass = b.polarity === '+' ? 'pos' : 'neg';
          const status = b.placedBridgeId ? `In ${b.placedBridgeId}` : 'Ready';
          chip.innerHTML = `
            <span style="display:flex;align-items:center;gap:7px;">
              <span class="pol-badge ${posNegClass}">${b.polarity}</span>
              <strong>${b.label}</strong>
            </span>
            <span style="color:#A7DFF5;font-size:11px;">${status}</span>
          `;
          chip.addEventListener('click', () => {
            this.game.selectBlock(b);
          });
          this.el.blocksList.appendChild(chip);
        }
      }

      // Receivers List
      const recSig = state.receivers
        .map((r) => `${r.id}:${Math.round(r.energy)}:${r.activated ? 1 : 0}:${r.alignmentAccuracy}:${r.isHit ? 1 : 0}`)
        .join('|');
      if (recSig !== this.lastReceiverSignature) {
        this.lastReceiverSignature = recSig;
        this.el.receiversList.innerHTML = '';
        for (const r of state.receivers) {
          const item = document.createElement('div');
          item.className = `receiver-item${r.isHit || r.activated ? ' active' : ''}`;
          const status = r.activated ? 'ACTIVE' : r.isHit ? 'CHARGING' : 'IDLE';
          const color = r.activated ? '#4BE3AC' : r.isHit ? '#FFD45A' : '#A7DFF5';
          item.innerHTML = `
            <div class="receiver-item-head">
              <strong>${r.label}</strong>
              <span style="color:${color};font-weight:700;font-size:11px;">${status} ${Math.round(r.energy)}%</span>
            </div>
            <div class="progress-bar-wrap">
              <div class="progress-bar-fill solar" style="width:${Math.round(r.energy)}%;"></div>
            </div>
            <div style="font-size:11px;color:#cfe9f7;display:flex;justify-content:space-between;">
              <span>Accuracy</span>
              <strong>${r.alignmentAccuracy}%</strong>
            </div>
          `;
          item.style.cursor = 'pointer';
          item.addEventListener('click', () => this.showInspector(r));
          this.el.receiversList.appendChild(item);
        }
      }

      // Active Reflector
      const refl = state.activeReflector;
      if (refl) {
        this.el.reflName.textContent = refl.label;
        this.el.reflAngle.textContent = `${Math.round(refl.angle)}°`;
      } else {
        this.el.reflName.textContent = 'None';
        this.el.reflAngle.textContent = '—';
      }

      // Best receiver alignment accuracy across active receivers
      let maxAcc = 0;
      for (const r of state.receivers) {
        if (r.isHit || r.activated) {
          maxAcc = Math.max(maxAcc, r.alignmentAccuracy);
        } else if (r.closestMissDist < 95) {
          const nearAcc = Math.round(Math.max(5, (1 - r.closestMissDist / 95) * 45));
          maxAcc = Math.max(maxAcc, nearAcc);
        }
      }
      this.el.alignmentAcc.textContent = `${maxAcc}%`;
      this.el.alignmentFill.style.width = `${maxAcc}%`;

      // Bottom Status Chips
      if (state.selectedBlock) {
        const sb = state.selectedBlock;
        this.el.selectedPolarity.textContent = `${sb.label} (${sb.polarity === '+' ? '+ Pos' : '− Neg'})`;
        this.el.selectedPolarity.style.color = sb.polarity === '+' ? '#35BDF2' : '#FF786B';
      } else {
        this.el.selectedPolarity.textContent = 'None';
        this.el.selectedPolarity.style.color = '#F4FAFF';
      }

      // Bridge Stability Summary
      const hasInvalid = state.bridges.some((b) => b.state === 'invalid');
      const allStable = state.bridges.every((b) => b.state === 'stable');
      if (hasInvalid) {
        this.el.bridgeStability.textContent = 'Invalid (+/+ or −/−)';
        this.el.bridgeStability.className = 'status-danger';
      } else if (allStable) {
        this.el.bridgeStability.textContent = 'All Stable';
        this.el.bridgeStability.className = 'status-ok';
      } else {
        this.el.bridgeStability.textContent = `${brReady}/${state.bridges.length} Stable`;
        this.el.bridgeStability.className = 'status-warn';
      }

      // Cornice Hazard Timer
      if (!state.hazards.length) {
        this.el.hazardTimer.textContent = 'None';
        this.el.hazardTimer.className = 'status-ok';
      } else {
        const falling = state.hazards.some((h) => h.state === 'falling');
        const warning = state.hazards.find((h) => h.state === 'warning');
        if (falling) {
          this.el.hazardTimer.textContent = 'AVALANCHE!';
          this.el.hazardTimer.className = 'status-danger';
        } else if (warning) {
          this.el.hazardTimer.textContent = `WARN ${warning.timer.toFixed(1)}s`;
          this.el.hazardTimer.className = 'status-warn';
        } else {
          const minWait = Math.min(...state.hazards.map((h) => h.getTimeUntilCollapse()));
          this.el.hazardTimer.textContent = `${minWait.toFixed(1)}s`;
          this.el.hazardTimer.className = 'status-ok';
        }
      }
    }
  }

  global.GC = global.GC || {};
  global.GC.HUDManager = HUDManager;
})(window);
