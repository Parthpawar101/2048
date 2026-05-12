'use strict';
/* ============================================================
   AUDIO MANAGER
   ============================================================ */
class AudioManager {
  constructor(){this.ctx=null;this.enabled=true;this.initialized=false}
  init(){if(this.initialized)return;try{this.ctx=new(window.AudioContext||window.webkitAudioContext)();this.initialized=true}catch(e){this.enabled=false}}
  _play(f,t,d,v,r){if(!this.enabled||!this.ctx)return;const now=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.connect(g);g.connect(this.ctx.destination);o.type=t;o.frequency.setValueAtTime(f,now);if(r)o.frequency.exponentialRampToValueAtTime(r,now+d);g.gain.setValueAtTime(v,now);g.gain.exponentialRampToValueAtTime(0.001,now+d);o.start(now);o.stop(now+d)}
  playSlide(){this._play(300,'sine',0.1,0.08,200)}
  playMerge(v){const f=250+Math.log2(Math.max(v,2))*60;this._play(f,'sine',0.18,0.12,f*1.4)}
  playGameOver(){if(!this.enabled||!this.ctx)return;[400,340,280,220].forEach((f,i)=>setTimeout(()=>this._play(f,'triangle',0.3,0.1),i*150))}
  playWin(){if(!this.enabled||!this.ctx)return;[523,659,784,1047].forEach((f,i)=>setTimeout(()=>this._play(f,'sine',0.45,0.12,f*1.2),i*180))}
}

/* ============================================================
   PARTICLE SYSTEM (merge particles + win confetti)
   ============================================================ */
class ParticleSystem {
  constructor() {
    this.canvas = document.getElementById('particle-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.running = false;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }
  // Burst particles at screen position
  burst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const speed = 2 + Math.random() * 4;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        size: 3 + Math.random() * 4,
        color,
        life: 1,
        decay: 0.02 + Math.random() * 0.02,
        type: 'circle'
      });
    }
    if (!this.running) this.animate();
  }
  // Confetti rain
  confetti(count = 100) {
    const colors = ['#fbbf24','#f97316','#a78bfa','#34d399','#f87171','#60a5fa','#fb923c'];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * this.canvas.width,
        y: -20 - Math.random() * 200,
        vx: (Math.random() - 0.5) * 4,
        vy: 2 + Math.random() * 4,
        size: 4 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
        decay: 0.003 + Math.random() * 0.004,
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 10,
        type: 'rect'
      });
    }
    if (!this.running) this.animate();
  }
  animate() {
    this.running = true;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.particles = this.particles.filter(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.15; // gravity
      p.life -= p.decay;
      if (p.life <= 0) return false;
      this.ctx.save();
      this.ctx.globalAlpha = p.life;
      this.ctx.fillStyle = p.color;
      if (p.type === 'rect') {
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate((p.rotation += p.rotSpeed) * Math.PI / 180);
        this.ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
      } else {
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        this.ctx.fill();
      }
      this.ctx.restore();
      return true;
    });
    if (this.particles.length > 0) {
      requestAnimationFrame(() => this.animate());
    } else {
      this.running = false;
    }
  }
}

/* ============================================================
   STATS MANAGER
   ============================================================ */
class StatsManager {
  constructor() {
    this.key = 'stats2048';
    this.data = this.load();
  }
  defaults() {
    return { gamesPlayed: 0, gamesWon: 0, totalMerges: 0, highestTile: 0, bestScore: 0, totalScore: 0 };
  }
  load() {
    try { return { ...this.defaults(), ...JSON.parse(localStorage.getItem(this.key)) }; }
    catch { return this.defaults(); }
  }
  save() { localStorage.setItem(this.key, JSON.stringify(this.data)); }
  addGame(score, won, highTile, merges) {
    this.data.gamesPlayed++;
    if (won) this.data.gamesWon++;
    this.data.totalMerges += merges;
    this.data.totalScore += score;
    if (highTile > this.data.highestTile) this.data.highestTile = highTile;
    if (score > this.data.bestScore) this.data.bestScore = score;
    this.save();
  }
  reset() { this.data = this.defaults(); this.save(); }
  render(container) {
    const d = this.data;
    const winRate = d.gamesPlayed > 0 ? Math.round((d.gamesWon / d.gamesPlayed) * 100) : 0;
    const icons = {
      games: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="3"/><circle cx="8.5" cy="12" r="1.5"/><circle cx="15.5" cy="12" r="1.5"/><path d="M6 6V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2"/></svg>',
      trophy: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
      chart: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
      star: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
      flame: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
      merge: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4"/><path d="M12 18v4"/><path d="m4.93 4.93 2.83 2.83"/><path d="m16.24 16.24 2.83 2.83"/><path d="M2 12h4"/><path d="M18 12h4"/><path d="m4.93 19.07 2.83-2.83"/><path d="m16.24 4.93 2.83 2.83"/></svg>'
    };
    container.innerHTML = [
      [icons.games, d.gamesPlayed, 'Games Played'],
      [icons.trophy, d.gamesWon, 'Games Won'],
      [icons.chart, winRate + '%', 'Win Rate'],
      [icons.star, d.bestScore, 'Best Score'],
      [icons.flame, d.highestTile, 'Highest Tile'],
      [icons.merge, d.totalMerges, 'Total Merges'],
    ].map(([icon, val, label]) =>
      `<div class="stat-card"><div class="stat-icon">${icon}</div><div class="stat-value">${val}</div><div class="stat-label">${label}</div></div>`
    ).join('');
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
    this.moves = 0;
    this.mergeCount = 0;
    this.timerSeconds = 0;
    this.timerInterval = null;
    this.audio = new AudioManager();
    this.particles = new ParticleSystem();
    this.stats = new StatsManager();
    this.animDuration = 150;

    this.setupDOM();
    this.setupInput();
    this.setupTheme();
    this.setupStats();

    if (!this.loadGame()) this.init();
    this.render();
    this.updateScoreDisplay();
  }

  /* ---- DOM ---- */
  setupDOM() {
    this.boardEl = document.getElementById('game-board');
    this.tileContainer = document.getElementById('tile-container');
    this.scoreEl = document.getElementById('score-value');
    this.bestEl = document.getElementById('best-value');
    this.scoreFloatEl = document.getElementById('score-float');
    this.gameOverOverlay = document.getElementById('game-over');
    this.winOverlay = document.getElementById('win-screen');
    this.moveEl = document.getElementById('move-value');
    this.timerEl = document.getElementById('timer-value');

    document.getElementById('new-game-btn').addEventListener('click', () => this.init());
    document.getElementById('undo-btn').addEventListener('click', () => this.undo());
    document.getElementById('retry-btn').addEventListener('click', () => this.init());
    document.getElementById('win-new-btn').addEventListener('click', () => this.init());

    this.calcDimensions();
    window.addEventListener('resize', () => { this.calcDimensions(); this.render(); });
  }

  calcDimensions() {
    const rect = this.boardEl.getBoundingClientRect();
    const s = rect.width;
    this.gap = Math.max(Math.round(s * 0.025), 6);
    this.cellSize = (s - this.gap * 5) / 4;
  }

  /* ---- INPUT ---- */
  setupInput() {
    document.addEventListener('keydown', (e) => {
      const map = { ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',a:'left',d:'right',w:'up',s:'down',A:'left',D:'right',W:'up',S:'down' };
      if (map[e.key]) { e.preventDefault(); this.audio.init(); this.move(map[e.key]); }
    });
    let tx, ty;
    this.boardEl.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
    this.boardEl.addEventListener('touchend', e => { if (tx == null) return; this.audio.init(); this._swipe(e.changedTouches[0].clientX - tx, e.changedTouches[0].clientY - ty); tx = ty = null; }, { passive: true });
    let mx, my, md = false;
    this.boardEl.addEventListener('mousedown', e => { mx = e.clientX; my = e.clientY; md = true; });
    document.addEventListener('mouseup', e => { if (!md) return; md = false; this.audio.init(); this._swipe(e.clientX - mx, e.clientY - my); });
  }
  _swipe(dx, dy) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    this.move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  }

  /* ---- THEME ---- */
  setupTheme() {
    const saved = localStorage.getItem('theme2048') || 'dark';
    this.setTheme(saved);
    document.getElementById('theme-toggle').addEventListener('click', () => {
      this.setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
  }
  setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme2048', theme);
    document.getElementById('theme-icon-moon').style.display = theme === 'dark' ? 'block' : 'none';
    document.getElementById('theme-icon-sun').style.display = theme === 'light' ? 'block' : 'none';
  }

  /* ---- STATS ---- */
  setupStats() {
    const modal = document.getElementById('stats-modal');
    const grid = document.getElementById('stats-grid');
    document.getElementById('stats-btn').addEventListener('click', () => { this.stats.render(grid); modal.classList.add('active'); });
    document.getElementById('stats-close').addEventListener('click', () => modal.classList.remove('active'));
    modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('active'); });
    document.getElementById('stats-reset').addEventListener('click', () => { this.stats.reset(); this.stats.render(grid); });
  }

  /* ---- TIMER ---- */
  startTimer() {
    this.stopTimer();
    this.timerSeconds = 0;
    this.updateTimerDisplay();
    this.timerInterval = setInterval(() => { this.timerSeconds++; this.updateTimerDisplay(); }, 1000);
  }
  stopTimer() { if (this.timerInterval) { clearInterval(this.timerInterval); this.timerInterval = null; } }
  updateTimerDisplay() {
    const m = Math.floor(this.timerSeconds / 60);
    const s = this.timerSeconds % 60;
    this.timerEl.textContent = `${m}:${s.toString().padStart(2, '0')}`;
  }

  /* ---- HAPTIC ---- */
  haptic(ms = 10) { if (navigator.vibrate) navigator.vibrate(ms); }

  /* ---- INIT ---- */
  init() {
    this.grid = Array.from({ length: 4 }, () => Array(4).fill(0));
    this.score = 0; this.won = false; this.over = false; this.moving = false;
    this.history = []; this.newTilePos = null; this.moves = 0; this.mergeCount = 0;
    this.moveEl.textContent = '0';
    this.hideOverlays();
    this.spawnTile(); this.spawnTile();
    this.render(); this.updateScoreDisplay();
    this.startTimer(); this.saveGame();
  }

  /* ---- MOVE ---- */
  move(dir) {
    if (this.moving || this.won || this.over) return;
    this.pushHistory();
    let grid = this.cloneGrid(), moved = false, mergeScore = 0, mergedCells = [], mergeCt = 0;

    if (dir === 'right') grid = grid.map(r => r.reverse());
    if (dir === 'up') grid = this.transpose(grid);
    if (dir === 'down') { grid = this.transpose(grid); grid = grid.map(r => r.reverse()); }

    for (let r = 0; r < 4; r++) {
      const res = this.slideRow(grid[r]);
      if (res.moved) moved = true;
      mergeScore += res.score; mergeCt += res.mergedAt.length;
      grid[r] = res.row;
      res.mergedAt.forEach(c => mergedCells.push(this._unmap(r, c, dir)));
    }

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
    this.moves++;
    this.mergeCount += mergeCt;
    this.moveEl.textContent = this.moves;

    if (mergeScore > 0) {
      this.audio.playMerge(mergeScore);
      this.showScoreFloat(mergeScore);
      this.haptic(15);
      // Particle burst at each merged cell
      mergedCells.forEach(p => {
        const rect = this.boardEl.getBoundingClientRect();
        const px = rect.left + this.gap + p.c * (this.cellSize + this.gap) + this.cellSize / 2;
        const py = rect.top + this.gap + p.r * (this.cellSize + this.gap) + this.cellSize / 2;
        const val = this.grid[p.r][p.c];
        const hue = Math.min(val, 2048) / 2048 * 40 + 20;
        this.particles.burst(px, py, `hsl(${hue},85%,60%)`, 10);
      });
    } else {
      this.audio.playSlide();
      this.haptic(5);
    }

    this.updateScoreDisplay();
    this.render(mergedCells);

    setTimeout(() => {
      this.spawnTile(); this.render(); this.moving = false;
      if (this.checkWin()) {
        this.won = true; this.audio.playWin(); this.stopTimer(); this.haptic(50);
        this.particles.confetti(120);
        this.stats.addGame(this.score, true, this.getHighestTile(), this.mergeCount);
        setTimeout(() => this.showWin(), 300);
      } else if (this.checkGameOver()) {
        this.over = true; this.audio.playGameOver(); this.stopTimer(); this.haptic(30);
        this.stats.addGame(this.score, false, this.getHighestTile(), this.mergeCount);
        setTimeout(() => this.showGameOver(), 400);
      }
      this.saveGame();
    }, this.animDuration + 50);
  }

  getHighestTile() {
    let max = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (this.grid[r][c] > max) max = this.grid[r][c];
    return max;
  }

  /* ---- ALGORITHM ---- */
  slideRow(row) {
    const orig = [...row];
    let arr = row.filter(v => v !== 0), score = 0, mergedAt = [];
    for (let i = 0; i < arr.length - 1; i++) {
      if (arr[i] === arr[i + 1]) { arr[i] *= 2; score += arr[i]; arr.splice(i + 1, 1); mergedAt.push(i); }
    }
    while (arr.length < 4) arr.push(0);
    return { row: arr, score, moved: arr.some((v, i) => v !== orig[i]), mergedAt };
  }
  transpose(g) { return g[0].map((_, i) => g.map(r => r[i])); }
  cloneGrid() { return this.grid.map(r => [...r]); }
  _unmap(r, c, dir) {
    switch (dir) { case 'left': return {r,c}; case 'right': return {r,c:3-c}; case 'up': return {r:c,c:r}; case 'down': return {r:3-c,c:r}; }
  }

  /* ---- SPAWN ---- */
  spawnTile() {
    const empty = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (this.grid[r][c] === 0) empty.push({r,c});
    if (!empty.length) return;
    const pos = empty[Math.floor(Math.random() * empty.length)];
    this.grid[pos.r][pos.c] = Math.random() < 0.9 ? 2 : 4;
    this.newTilePos = pos;
  }

  /* ---- CHECKS ---- */
  checkWin() { for (let r=0;r<4;r++) for (let c=0;c<4;c++) if (this.grid[r][c]===2048) return true; return false; }
  checkGameOver() {
    for (let r=0;r<4;r++) for (let c=0;c<4;c++) {
      if (this.grid[r][c]===0) return false;
      if (c<3 && this.grid[r][c]===this.grid[r][c+1]) return false;
      if (r<3 && this.grid[r][c]===this.grid[r+1][c]) return false;
    }
    return true;
  }

  /* ---- UNDO ---- */
  pushHistory() { this.history.push({grid:this.cloneGrid(),score:this.score,moves:this.moves}); if (this.history.length > this.maxHistory) this.history.shift(); }
  undo() {
    if (!this.history.length || this.moving) return;
    const st = this.history.pop();
    this.grid = st.grid; this.score = st.score; this.moves = st.moves;
    this.won = false; this.over = false; this.newTilePos = null;
    this.moveEl.textContent = this.moves;
    this.hideOverlays(); this.render(); this.updateScoreDisplay(); this.saveGame();
  }

  /* ---- RENDER ---- */
  render(mergedCells = []) {
    this.tileContainer.innerHTML = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const v = this.grid[r][c]; if (v === 0) continue;
        const el = document.createElement('div');
        el.className = `tile tile-${v <= 2048 ? v : 'super'}`;
        el.textContent = v;
        const x = this.gap + c * (this.cellSize + this.gap);
        const y = this.gap + r * (this.cellSize + this.gap);
        el.style.width = `${this.cellSize}px`; el.style.height = `${this.cellSize}px`;
        el.style.transform = `translate(${x}px,${y}px)`;
        if (v >= 1000) el.classList.add('tile-small-font');
        else if (v >= 100) el.classList.add('tile-medium-font');
        if (this.newTilePos && this.newTilePos.r === r && this.newTilePos.c === c) el.classList.add('tile-new');
        if (mergedCells.some(p => p.r === r && p.c === c)) el.classList.add('tile-merged');
        this.tileContainer.appendChild(el);
      }
    }
    this.newTilePos = null;
  }

  /* ---- SCORE ---- */
  updateScoreDisplay() {
    this.scoreEl.textContent = this.score;
    if (this.score > this.bestScore) { this.bestScore = this.score; localStorage.setItem('best2048', this.bestScore); }
    this.bestEl.textContent = this.bestScore;
    this.scoreEl.classList.remove('bump'); void this.scoreEl.offsetWidth; this.scoreEl.classList.add('bump');
  }
  showScoreFloat(pts) {
    const el = document.createElement('div'); el.className = 'score-float-text'; el.textContent = `+${pts}`;
    this.scoreFloatEl.appendChild(el); setTimeout(() => el.remove(), 800);
  }

  /* ---- OVERLAYS ---- */
  showGameOver() { document.getElementById('final-score').textContent = this.score; this.gameOverOverlay.classList.add('active'); }
  showWin() { document.getElementById('win-score').textContent = this.score; this.winOverlay.classList.add('active'); }
  hideOverlays() { this.gameOverOverlay.classList.remove('active'); this.winOverlay.classList.remove('active'); }

  /* ---- PERSISTENCE ---- */
  saveGame() {
    localStorage.setItem('gameState2048', JSON.stringify({
      grid:this.grid, score:this.score, won:this.won, over:this.over, moves:this.moves, timer:this.timerSeconds, mergeCount:this.mergeCount
    }));
  }
  loadGame() {
    const saved = localStorage.getItem('gameState2048');
    if (!saved) return false;
    try {
      const s = JSON.parse(saved);
      this.grid = s.grid; this.score = s.score; this.won = s.won || false; this.over = s.over || false;
      this.moves = s.moves || 0; this.timerSeconds = s.timer || 0; this.mergeCount = s.mergeCount || 0;
      this.history = [];
      this.moveEl.textContent = this.moves;
      this.updateTimerDisplay();
      if (!this.won && !this.over) {
        this.timerInterval = setInterval(() => { this.timerSeconds++; this.updateTimerDisplay(); }, 1000);
      }
      if (this.won) setTimeout(() => this.showWin(), 500);
      if (this.over) setTimeout(() => this.showGameOver(), 500);
      return true;
    } catch { return false; }
  }
}

/* ---- BOOT WITH LOADING SCREEN ---- */
window.addEventListener('DOMContentLoaded', () => {
  const loader = document.getElementById('loading-screen');
  const bar = document.getElementById('loader-bar-fill');
  const app = document.getElementById('app-container');
  const steps = [30, 55, 75, 90, 100];
  let i = 0;
  function tick() {
    if (i >= steps.length) {
      setTimeout(() => {
        loader.classList.add('fade-out');
        setTimeout(() => { loader.style.display = 'none'; app.style.opacity = '1'; app.style.transition = 'opacity 0.4s ease'; new Game(); }, 600);
      }, 300);
      return;
    }
    bar.style.width = steps[i] + '%'; i++;
    setTimeout(tick, 300 + Math.random() * 300);
  }
  tick();
  // Register SW for PWA
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
});
