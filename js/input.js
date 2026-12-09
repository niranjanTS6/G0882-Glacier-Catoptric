(function (global) {
  'use strict';

  class InputManager {
    constructor(canvas, game) {
      this.canvas = canvas;
      this.game = game;
      this.keys = new Set();
      this.mouse = { x: 0, y: 0, down: false };
      this.dragTarget = null; // { type: 'reflector' | 'block', item }
      this.dragOffset = { x: 0, y: 0 };

      this._bindEvents();
    }

    toLogicalCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / Math.max(1, rect.width);
      const scaleY = this.canvas.height / Math.max(1, rect.height);
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    }

    _bindEvents() {
      window.addEventListener('keydown', (e) => {
        const key = e.key.toLowerCase();
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
          if (this.game.isInGameViewport()) {
            e.preventDefault();
          }
        }

        if (e.repeat) {
          this.keys.add(key);
          return;
        }

        this.keys.add(key);

        if (!this.game.isInGameViewport()) return;

        if (key === 'escape') {
          this.game.togglePause();
          return;
        }
        if (key === 'r') {
          this.game.restartCurrentLevel(true);
          return;
        }

        if (this.game.state !== 'playing') return;

        if (key === 'q') {
          this.game.cycleSelectedObject();
        } else if (key === 'e') {
          this.game.interactKeyAction();
        } else if (key === ' ') {
          this.game.confirmKeyAction();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.key.toLowerCase());
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
        this.releaseDrag();
      });

      this.canvas.addEventListener('mousedown', (e) => {
        if (this.game.state !== 'playing') return;
        const pt = this.toLogicalCoords(e.clientX, e.clientY);
        this.mouse.x = pt.x;
        this.mouse.y = pt.y;
        this.mouse.down = true;
        this.game.onCanvasMouseDown(pt.x, pt.y, this);
      });

      window.addEventListener('mousemove', (e) => {
        if (!this.game.isInGameViewport()) return;
        const pt = this.toLogicalCoords(e.clientX, e.clientY);
        this.mouse.x = pt.x;
        this.mouse.y = pt.y;
        if (this.game.state === 'playing') {
          this.game.onCanvasMouseMove(pt.x, pt.y, this);
        }
      });

      window.addEventListener('mouseup', () => {
        this.mouse.down = false;
        this.releaseDrag();
      });

      this.canvas.addEventListener(
        'wheel',
        (e) => {
          if (this.game.state !== 'playing') return;
          e.preventDefault();
          const delta = e.deltaY > 0 ? 1.5 : -1.5;
          this.game.nudgeActiveReflector(delta);
        },
        { passive: false }
      );
    }

    releaseDrag() {
      if (!this.dragTarget) return;
      this.game.onCanvasDragEnd(this.dragTarget);
      this.dragTarget = null;
    }

    getMoveDir() {
      let dir = 0;
      if (this.keys.has('a') || this.keys.has('arrowleft')) dir -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) dir += 1;
      return dir;
    }

    getTiltDir() {
      let dir = 0;
      if (this.keys.has('w') || this.keys.has('arrowup')) dir -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) dir += 1;
      return dir;
    }
  }

  global.GC = global.GC || {};
  global.GC.InputManager = InputManager;
})(window);
