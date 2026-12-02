// ABYSSAL TIDE II — input: keyboard + mouse state, one object per frame.
// The game reads this object; shot-mode autopilot writes into it instead.

export class Input {
  constructor() {
    this.keys = new Set();
    this.mouseX = 480;
    this.mouseY = 320;
    this.mouseDown = false;
    this._pressed = new Set();
    this._clicked = false;
  }

  attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat) this._pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      this.mouseDown = true;
      this._clicked = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(key) {
    return this.keys.has(key.toLowerCase());
  }
  // True only on the frame the key went down.
  pressed(key) {
    return this._pressed.has(key.toLowerCase());
  }
  // True only on the frame the mouse was clicked.
  clicked() {
    return this._clicked;
  }
  // Movement vector from WASD / arrows, normalised.
  moveVec() {
    let x = 0;
    let y = 0;
    if (this.down('a') || this.down('arrowleft')) x -= 1;
    if (this.down('d') || this.down('arrowright')) x += 1;
    if (this.down('w') || this.down('arrowup')) y -= 1;
    if (this.down('s') || this.down('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }
  // Aim angle from the player position toward the mouse.
  aimAngle(px, py) {
    return Math.atan2(this.mouseY - py, this.mouseX - px);
  }
  // End-of-frame housekeeping: edge-triggered sets clear each tick.
  endFrame() {
    this._pressed.clear();
    this._clicked = false;
  }
}
