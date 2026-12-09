(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const Storage = global.GC.Storage;
    const Audio = global.GC.Audio;
    const LEVELS = global.GC.LEVELS;
    const TOPICS = global.GC.LEARNING_CENTER_TOPICS;

    const game = new global.GC.GameEngine();
    global.GC.game = game;

    const modalScreen = document.getElementById('modal-screen');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');

    function refreshMenuStats() {
      const save = Storage.load();
      document.getElementById('menu-best-score').textContent = String(Storage.getTotalBestScore());
      document.getElementById('menu-levels-cleared').textContent = `${Storage.getClearedCount()} / 5`;
      document.getElementById('btn-menu-sound').textContent = save.soundEnabled ? 'Sound: ON' : 'Sound: OFF';
      game.hud.updateSoundButton(save.soundEnabled);
    }
    global.GC.refreshMenuStats = refreshMenuStats;

    function openModal(title, htmlContent) {
      Audio.playSelect();
      modalTitle.textContent = title;
      modalBody.innerHTML = htmlContent;
      modalScreen.classList.add('active');
    }

    function closeModal() {
      modalScreen.classList.remove('active');
    }

    function toggleSound() {
      const save = Storage.load();
      const next = !save.soundEnabled;
      Storage.setSoundEnabled(next);
      Audio.setEnabled(next);
      if (next) Audio.playSelect();
      refreshMenuStats();
    }

    function showLevelSelection() {
      const save = Storage.load();
      const cards = LEVELS.map((lvl) => {
        const unlocked = lvl.num <= save.unlockedLevel;
        const best = save.bestScores[lvl.num] || 0;
        const rating = save.bestRatings[lvl.num] || '—';
        return `
          <div class="level-tile ${unlocked ? '' : 'locked'}">
            <div class="level-tile-head">
              <span>LEVEL ${lvl.num}</span>
              <span>${lvl.difficulty}</span>
            </div>
            <h4>${lvl.name}</h4>
            <p>${lvl.description}</p>
            <div class="level-tile-meta">
              <span>Best: ${best}</span>
              <span>Rating: ${rating}</span>
            </div>
            <button class="btn btn-sm ${unlocked ? 'btn-primary' : 'btn-ghost'}" data-play-level="${lvl.num}" ${unlocked ? '' : 'disabled'}>
              ${unlocked ? 'Play Level' : 'Locked'}
            </button>
          </div>
        `;
      }).join('');

      openModal(
        'LEVEL SELECTION',
        `
          <div class="level-grid">${cards}</div>
          <div style="margin-top:16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <span style="color:#A7DFF5;font-size:12.5px;">Complete levels in sequence to unlock new glacier sectors, or unlock all for practice.</span>
            <button id="btn-unlock-all" class="btn btn-sm btn-ghost">Unlock All Sectors</button>
          </div>
        `
      );

      modalBody.querySelectorAll('[data-play-level]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const num = Number(btn.getAttribute('data-play-level'));
          closeModal();
          game.loadLevel(num, false);
        });
      });

      const unlockAllBtn = document.getElementById('btn-unlock-all');
      if (unlockAllBtn) {
        unlockAllBtn.addEventListener('click', () => {
          const data = Storage.load();
          data.unlockedLevel = 5;
          Storage.save(data);
          Audio.playBridgeLock();
          showLevelSelection();
        });
      }
    }

    function showHowToPlay() {
      openModal(
        'HOW TO PLAY',
        `
          <div class="guide-grid">
            <div class="guide-card">
              <h4>Keyboard Controls</h4>
              <ul>
                <li><strong>A / D</strong> or <strong>← / →</strong>: Move explorer left &amp; right</li>
                <li><strong>W / S</strong> or <strong>↑ / ↓</strong>: Tilt active parabolic reflector</li>
                <li><strong>Q</strong>: Cycle between reflectors and polarity blocks</li>
                <li><strong>E</strong>: Interact / place or retrieve selected block</li>
                <li><strong>Space</strong>: Confirm alignment or place block</li>
                <li><strong>R</strong>: Instant restart level</li>
                <li><strong>ESC</strong>: Pause / Resume</li>
              </ul>
            </div>
            <div class="guide-card">
              <h4>Mouse Controls</h4>
              <ul>
                <li><strong>Drag Reflector Handle</strong>: Aim reflected sunlight beam</li>
                <li><strong>Mouse Wheel</strong>: Fine-tune reflector tilt angle</li>
                <li><strong>Drag Polarity Blocks</strong>: Snap into crevasse bridge slots</li>
                <li><strong>Click Solar Receivers</strong>: Inspect target &amp; power link</li>
                <li><strong>HUD Buttons</strong>: Quick tilt, sound, restart &amp; pause</li>
              </ul>
            </div>
            <div class="guide-card">
              <h4>Core Physics Rules</h4>
              <ul>
                <li>Hold sunlight on every <strong>Solar Receiver</strong> until 100% charged.</li>
                <li>Pair <strong>Positive (+)</strong> and <strong>Negative (−)</strong> blocks to attract and stabilize bridges.</li>
                <li>Avoid matching polarities (+/+ or −/−) — they repel!</li>
                <li>Watch for <strong>Snow Cornice</strong> warning timers before crossing!</li>
              </ul>
            </div>
          </div>
        `
      );
    }

    function showLearningCenter() {
      const html = TOPICS.map(
        (t) => `
          <div class="learn-topic">
            <h4>${t.title}</h4>
            <p>${t.body}</p>
            <div class="learn-diagram">${t.diagram}</div>
          </div>
        `
      ).join('');
      openModal('LEARNING CENTER — OPTICS & POLARITY', html);
    }

    function showCredits() {
      openModal(
        'CREDITS',
        `
          <div class="learn-topic">
            <h4>G0882: GLACIER CATOPTRIC</h4>
            <p><strong>Subtitle:</strong> Reflect. Connect. Discover.</p>
            <p><strong>Genre:</strong> 2D Educational Optical &amp; Magnetic Physics Puzzle</p>
            <p><strong>Technology:</strong> HTML5 Canvas, Vanilla JavaScript, CSS, Web Audio Synthesizer &amp; localStorage Progression</p>
          </div>
          <div class="learn-topic">
            <h4>Educational Curriculum Covered</h4>
            <p>Geometric Optics (Law of Reflection, Parabolic Redirection, Multi-Mirror Relays) &amp; Magnetism (Opposite Polarity Attraction, Like-Pole Repulsion, Alternating Structural Equilibrium).</p>
          </div>
        `
      );
    }

    // Main Menu bindings
    document.getElementById('btn-play').addEventListener('click', () => {
      Audio.init();
      Audio.playSelect();
      const save = Storage.load();
      game.loadLevel(save.unlockedLevel || 1, false);
    });
    document.getElementById('btn-level-select').addEventListener('click', showLevelSelection);
    document.getElementById('btn-how-to-play').addEventListener('click', showHowToPlay);
    document.getElementById('btn-learning-center').addEventListener('click', showLearningCenter);
    document.getElementById('btn-menu-sound').addEventListener('click', toggleSound);
    document.getElementById('btn-credits').addEventListener('click', showCredits);
    document.getElementById('btn-modal-close').addEventListener('click', closeModal);
    modalScreen.addEventListener('click', (e) => {
      if (e.target === modalScreen) closeModal();
    });

    // HUD buttons
    document.getElementById('btn-hud-sound').addEventListener('click', toggleSound);
    document.getElementById('btn-hud-restart').addEventListener('click', () => game.restartCurrentLevel(true));
    document.getElementById('btn-hud-pause').addEventListener('click', () => game.togglePause());
    document.getElementById('btn-tilt-ccw').addEventListener('click', () => game.nudgeActiveReflector(-2));
    document.getElementById('btn-tilt-cw').addEventListener('click', () => game.nudgeActiveReflector(2));
    document.getElementById('btn-tilt-confirm').addEventListener('click', () => game.confirmKeyAction());
    document.getElementById('btn-inspector-close').addEventListener('click', () => game.hud.hideInspector());

    // Pause overlay
    document.getElementById('btn-resume').addEventListener('click', () => game.togglePause());
    document.getElementById('btn-pause-restart').addEventListener('click', () => game.restartCurrentLevel(true));
    document.getElementById('btn-pause-menu').addEventListener('click', () => game.goToMainMenu());

    // Win overlay
    document.getElementById('btn-next-level').addEventListener('click', () => {
      const nextNum = Math.min(5, game.levelCfg.num + 1);
      game.loadLevel(nextNum, false);
    });
    document.getElementById('btn-win-replay').addEventListener('click', () => {
      game.loadLevel(game.levelCfg.num, false);
    });
    document.getElementById('btn-win-menu').addEventListener('click', () => game.goToMainMenu());

    // Lose overlay
    document.getElementById('btn-lose-restart').addEventListener('click', () => game.restartCurrentLevel(true));
    document.getElementById('btn-lose-menu').addEventListener('click', () => game.goToMainMenu());

    // Victory overlay
    document.getElementById('btn-victory-replay').addEventListener('click', () => {
      game.loadLevel(5, false);
    });
    document.getElementById('btn-victory-menu').addEventListener('click', () => game.goToMainMenu());

    refreshMenuStats();
    game.startLoop();
  });
})(window);
