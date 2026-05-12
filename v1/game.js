'use strict';

/* ============================================================
   AUDIO MANAGER — Web Audio API Synthesized Sounds
   ============================================================ */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.initialized = true;
    } catch (e) {
      this.enabled = false;
    }
  }

  _play(freq, type, dur, vol, rampFreq) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (rampFreq) osc.frequency.exponentialRampToValueAtTime(rampFreq, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.start(t);
    osc.stop(t + dur);
  }

  playSlide() {
    this._play(300, 'sine', 0.1, 0.08, 200);
  }

  playMerge(value) {
    const freq = 250 + Math.log2(Math.max(value, 2)) * 60;
    this._play(freq, 'sine', 0.18, 0.12, freq * 1.4);
  }

  playGameOver() {
    if (!this.enabled || !this.ctx) return;
    [400, 340, 280, 220].forEach((f, i) => {
      setTimeout(() => this._play(f, 'triangle', 0.3, 0.1), i * 150);
    });
  }

  playWin() {
    if (!this.enabled || !this.ctx) return;
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this._play(f, 'sine', 0.45, 0.12, f * 1.2), i * 180);
    });
  }
}

/* ============================================================
   GAME ENGINE
   ============================================================ */
class Game {
  constructor() {
    this.size = 4;
    this.grid = [];
    this.score = 0;
    this.bestScore = parseInt(localStorage.getItem('best2048')) || 0;
    this.won = false;
    this.over = false;
    this.moving = false;
    this.history = [];
    this.maxHistory = 5;
    this.newTilePos = null;
    this.audio = new AudioManager();
    this.animDuration = 150;

    this.setupDOM();
    this.setupInput();

    if (!this.loadGame()) {
      this.init();
    }
    this.render();
    this.updateScoreDisplay();
  }

  /* ---- DOM SETUP ---- */
  setupDOM() {
    this.boardEl = document.getElementById('game-board');
    this.tileContainer = document.getElementById('tile-container');
    this.scoreEl = document.getElementById('score-value');
    this.bestEl = document.getElementById('best-value');
    this.scoreFloatEl = document.getElementById('score-float');
    this.gameOverOverlay = document.getElementById('game-over');
    this.winOverlay = document.getElementById('win-screen');

    document.getElementById('new-game-btn').addEventListener('click', () => this.init());
    document.getElementById('undo-btn').addEventListener('click', () => this.undo());
    document.getElementById('retry-btn').addEventListener('click', () => this.init());
    document.getElementById('win-new-btn').addEventListener('click', () => this.init());

    this.calcDimensions();
    window.addEventListener('resize', () => {
      this.calcDimensions();
      this.render();
    });
  }

  calcDimensions() {
    const rect = this.boardEl.getBoundingClientRect();
    const size = rect.width;
    const g = Math.round(size * 0.025);
    this.gap = Math.max(g, 6);
    this.cellSize = (size - this.gap * 5) / 4;
  }

  /* ---- INPUT SETUP ---- */
  setupInput() {
    // Keyboard
    document.addEventListener('keydown', (e) => {
      const map = {
        ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
        a: 'left', d: 'right', w: 'up', s: 'down',
        A: 'left', D: 'right', W: 'up', S: 'down'
      };
      if (map[e.key]) {
        e.preventDefault();
        this.audio.init();
        this.move(map[e.key]);
      }
    });

    // Touch swipe
    let tx, ty;
    this.boardEl.addEventListener('touchstart', (e) => {
      tx = e.touches[0].clientX;
      ty = e.touches[0].clientY;
    }, { passive: true });

    this.boardEl.addEventListener('touchend', (e) => {
      if (tx == null) return;
      this.audio.init();
      this._swipe(e.changedTouches[0].clientX - tx, e.changedTouches[0].clientY - ty);
      tx = ty = null;
    }, { passive: true });

    // Mouse drag
    let mx, my, md = false;
    this.boardEl.addEventListener('mousedown', (e) => { mx = e.clientX; my = e.clientY; md = true; });
    document.addEventListener('mouseup', (e) => {
      if (!md) return;
      md = false;
      this.audio.init();
      this._swipe(e.clientX - mx, e.clientY - my);
    });
  }

  _swipe(dx, dy) {
    const min = 30;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < min) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.move(dx > 0 ? 'right' : 'left');
    } else {
      this.move(dy > 0 ? 'down' : 'up');
    }
  }

  /* ---- INIT ---- */
  init() {
    this.grid = Array.from({ length: 4 }, () => Array(4).fill(0));
    this.score = 0;
    this.won = false;
    this.over = false;
    this.moving = false;
    this.history = [];
    this.newTilePos = null;
    this.hideOverlays();
    this.spawnTile();
    this.spawnTile();
    this.render();
    this.updateScoreDisplay();
    this.saveGame();
  }

  /* ---- CORE MOVE ---- */
  move(dir) {
    if (this.moving || this.won || this.over) return;

    this.pushHistory();

    let grid = this.cloneGrid();
    let moved = false;
    let mergeScore = 0;
    let mergedCells = [];

    // Transform so we always slide LEFT
    if (dir === 'right') grid = grid.map(r => r.reverse());
    if (dir === 'up') grid = this.transpose(grid);
    if (dir === 'down') { grid = this.transpose(grid); grid = grid.map(r => r.reverse()); }

    for (let r = 0; r < 4; r++) {
      const res = this.slideRow(grid[r]);
      if (res.moved) moved = true;
      mergeScore += res.score;
      grid[r] = res.row;
      res.mergedAt.forEach(c => mergedCells.push(this._unmap(r, c, dir)));
    }

    // Reverse transform
    if (dir === 'down') { grid = grid.map(r => r.reverse()); grid = this.transpose(grid); }
    if (dir === 'up') grid = this.transpose(grid);
    if (dir === 'right') grid = grid.map(r => r.reverse());

    if (!moved) {
      this.history.pop();
      this.boardEl.classList.add('shake');
      setTimeout(() => this.boardEl.classList.remove('shake'), 300);
      return;
    }

    this.moving = true;
    this.grid = grid;
    this.score += mergeScore;

    if (mergeScore > 0) {
      this.audio.playMerge(mergeScore);
      this.showScoreFloat(mergeScore);
    } else {
      this.audio.playSlide();
    }

    this.updateScoreDisplay();
    this.render(mergedCells);

    setTimeout(() => {
      this.spawnTile();
      this.render();
      this.moving = false;

      if (this.checkWin()) {
        this.won = true;
        this.audio.playWin();
        setTimeout(() => this.showWin(), 300);
      } else if (this.checkGameOver()) {
        this.over = true;
        this.audio.playGameOver();
        setTimeout(() => this.showGameOver(), 400);
      }
      this.saveGame();
    }, this.animDuration + 50);
  }

  /* ---- SLIDE ROW (core algorithm) ---- */
  slideRow(row) {
    const orig = [...row];
    let arr = row.filter(v => v !== 0);
    let score = 0;
    let mergedAt = [];

    for (let i = 0; i < arr.length - 1; i++) {
      if (arr[i] === arr[i + 1]) {
        arr[i] *= 2;
        score += arr[i];
        arr.splice(i + 1, 1);
        mergedAt.push(i);
      }
    }

    while (arr.length < 4) arr.push(0);
    const moved = arr.some((v, i) => v !== orig[i]);
    return { row: arr, score, moved, mergedAt };
  }

  /* ---- GRID HELPERS ---- */
  transpose(g) { return g[0].map((_, i) => g.map(r => r[i])); }
  cloneGrid() { return this.grid.map(r => [...r]); }

  _unmap(r, c, dir) {
    switch (dir) {
      case 'left': return { r, c };
      case 'right': return { r, c: 3 - c };
      case 'up': return { r: c, c: r };
      case 'down': return { r: 3 - c, c: r };
    }
  }

  /* ---- SPAWN ---- */
  spawnTile() {
    const empty = [];
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++)
        if (this.grid[r][c] === 0) empty.push({ r, c });

    if (empty.length === 0) return;
    const pos = empty[Math.floor(Math.random() * empty.length)];
    this.grid[pos.r][pos.c] = Math.random() < 0.9 ? 2 : 4;
    this.newTilePos = pos;
  }

  /* ---- WIN / GAME OVER ---- */
  checkWin() {
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++)
        if (this.grid[r][c] === 2048) return true;
    return false;
  }

  checkGameOver() {
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        if (this.grid[r][c] === 0) return false;
        if (c < 3 && this.grid[r][c] === this.grid[r][c + 1]) return false;
        if (r < 3 && this.grid[r][c] === this.grid[r + 1][c]) return false;
      }
    return true;
  }

  /* ---- UNDO ---- */
  pushHistory() {
    this.history.push({ grid: this.cloneGrid(), score: this.score });
    if (this.history.length > this.maxHistory) this.history.shift();
  }

  undo() {
    if (this.history.length === 0 || this.moving) return;
    const st = this.history.pop();
    this.grid = st.grid;
    this.score = st.score;
    this.won = false;
    this.over = false;
    this.newTilePos = null;
    this.hideOverlays();
    this.render();
    this.updateScoreDisplay();
    this.saveGame();
  }

  /* ---- RENDERING ---- */
  render(mergedCells = []) {
    this.tileContainer.innerHTML = '';

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const v = this.grid[r][c];
        if (v === 0) continue;

        const el = document.createElement('div');
        const cls = v <= 2048 ? `tile-${v}` : 'tile-super';
        el.className = `tile ${cls}`;
        el.textContent = v;

        // Position
        const x = this.gap + c * (this.cellSize + this.gap);
        const y = this.gap + r * (this.cellSize + this.gap);
        el.style.width = `${this.cellSize}px`;
        el.style.height = `${this.cellSize}px`;
        el.style.transform = `translate(${x}px, ${y}px)`;

        // Font size classes
        if (v >= 1000) el.classList.add('tile-small-font');
        else if (v >= 100) el.classList.add('tile-medium-font');

        // Animations
        if (this.newTilePos && this.newTilePos.r === r && this.newTilePos.c === c) {
          el.classList.add('tile-new');
        }
        if (mergedCells.some(p => p.r === r && p.c === c)) {
          el.classList.add('tile-merged');
        }

        this.tileContainer.appendChild(el);
      }
    }
    this.newTilePos = null;
  }

  /* ---- SCORE DISPLAY ---- */
  updateScoreDisplay() {
    this.scoreEl.textContent = this.score;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem('best2048', this.bestScore);
    }
    this.bestEl.textContent = this.bestScore;

    // Bump animation
    this.scoreEl.classList.remove('bump');
    void this.scoreEl.offsetWidth; // trigger reflow
    this.scoreEl.classList.add('bump');
  }

  showScoreFloat(pts) {
    const el = document.createElement('div');
    el.className = 'score-float-text';
    el.textContent = `+${pts}`;
    this.scoreFloatEl.appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  /* ---- OVERLAYS ---- */
  showGameOver() {
    document.getElementById('final-score').textContent = this.score;
    this.gameOverOverlay.classList.add('active');
  }

  showWin() {
    document.getElementById('win-score').textContent = this.score;
    this.winOverlay.classList.add('active');
  }

  hideOverlays() {
    this.gameOverOverlay.classList.remove('active');
    this.winOverlay.classList.remove('active');
  }

  /* ---- PERSISTENCE ---- */
  saveGame() {
    localStorage.setItem('gameState2048', JSON.stringify({
      grid: this.grid, score: this.score, won: this.won, over: this.over
    }));
  }

  loadGame() {
    const saved = localStorage.getItem('gameState2048');
    if (!saved) return false;
    try {
      const s = JSON.parse(saved);
      this.grid = s.grid;
      this.score = s.score;
      this.won = s.won || false;
      this.over = s.over || false;
      this.history = [];
      if (this.won) setTimeout(() => this.showWin(), 500);
      if (this.over) setTimeout(() => this.showGameOver(), 500);
      return true;
    } catch (e) {
      return false;
    }
  }
}

/* ---- BOOT WITH LOADING SCREEN ---- */
window.addEventListener('DOMContentLoaded', () => {
  const loader = document.getElementById('loading-screen');
  const bar = document.getElementById('loader-bar-fill');
  const app = document.getElementById('app-container');

  // Progress steps
  const steps = [30, 55, 75, 90, 100];
  let i = 0;

  function tick() {
    if (i >= steps.length) {
      // Done loading — fade out loader, reveal game
      setTimeout(() => {
        loader.classList.add('fade-out');
        setTimeout(() => {
          loader.style.display = 'none';
          app.style.opacity = '1';
          app.style.transition = 'opacity 0.4s ease';
          new Game();
        }, 600);
      }, 300);
      return;
    }
    bar.style.width = steps[i] + '%';
    i++;
    setTimeout(tick, 300 + Math.random() * 300);
  }

  tick();
});
