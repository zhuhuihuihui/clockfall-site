/* Clockfall web chess clock: pure clock state, ported from the app's Engine/ChessClock.swift (Fischer mode).
   Every call takes `now` in milliseconds so tests drive time directly. Sides: 0 = top, 1 = bottom. */
(function (root) {
  'use strict';
  var TAP_GUARD = 150;   // ms: a second press this soon after an accepted one is a bounce, not a move
  var LOW_TIME = 10000;  // ms: one warning per side when it drops under this

  function Clock(baseMs, incMs) {
    this.base = baseMs; this.inc = incMs || 0;
    this.phase = 'ready';           // ready | running | paused | flagged
    this.side = null;               // running, paused or flagged side
    this.banked = [baseMs, baseMs]; // time left at the start of the running side's turn
    this.moves = [0, 0];
    this.turnStart = null; this.turnCarry = 0; this.lastPress = null; this.warned = [false, false];
  }
  Clock.prototype.turnElapsed = function (now) {
    if (this.phase !== 'running' || this.turnStart == null) return this.turnCarry;
    return this.turnCarry + Math.max(0, now - this.turnStart);
  };
  Clock.prototype.remaining = function (s, now) {
    if (this.side !== s || this.phase === 'flagged' || this.phase === 'ready') return Math.max(0, this.banked[s]);
    return Math.max(0, this.banked[s] - this.turnElapsed(now));
  };
  Clock.prototype._start = function (s, now) { this.phase = 'running'; this.side = s; this.turnStart = now; this.turnCarry = 0; };
  // A press on side s. Before the game it starts the other side (the opponent of the first mover presses,
  // as on a real board). In play only the running side's press counts. Returns true when accepted.
  Clock.prototype.press = function (s, now) {
    if (this.lastPress != null && now - this.lastPress < TAP_GUARD) return false;
    var ok = false;
    if (this.phase === 'ready') { this._start(1 - s, now); ok = true; }
    else if (this.phase === 'running' && this.side === s) {
      if (this.checkFlag(now)) return false;
      this.banked[s] = this.remaining(s, now) + this.inc;
      this.moves[s]++;
      this._start(1 - s, now); ok = true;
    }
    if (ok) this.lastPress = now;
    return ok;
  };
  Clock.prototype.pause = function (now) {
    if (this.phase !== 'running') return;
    this.turnCarry = this.turnElapsed(now); this.turnStart = null; this.phase = 'paused';
  };
  Clock.prototype.resume = function (now) {
    if (this.phase !== 'paused') return;
    this.phase = 'running'; this.turnStart = now;
  };
  // Flags the running side when its time is gone; true if the game just ended.
  Clock.prototype.checkFlag = function (now) {
    if (this.phase !== 'running' || this.remaining(this.side, now) > 0) return false;
    this.banked[this.side] = 0; this.turnCarry = 0; this.turnStart = null; this.phase = 'flagged';
    return true;
  };
  // The side that just dropped under 10 s, once per side per game (only if it started above 10 s).
  Clock.prototype.checkLowTime = function (now) {
    if (this.phase !== 'running' || this.warned[this.side] || this.base <= LOW_TIME) return null;
    var left = this.remaining(this.side, now);
    if (left <= 0 || left > LOW_TIME) return null;
    this.warned[this.side] = true;
    return this.side;
  };

  // 65000 -> "1:05", 3725000 -> "1:02:05", under 20 s -> "9.4" with tenths.
  function format(ms) {
    if (ms < 20000) { var t = Math.floor(ms / 100); return Math.floor(t / 10) + '.' + (t % 10); }
    var s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return h ? h + ':' + pad(m) + ':' + pad(sec) : m + ':' + pad(sec);
  }

  var M = { Clock: Clock, format: format, TAP_GUARD: TAP_GUARD, LOW_TIME: LOW_TIME };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.ChessClockCore = M;
})(typeof window !== 'undefined' ? window : this);
