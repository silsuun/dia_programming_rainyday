// 빗방울 하나
class Particle {
  // groundY: 이 높이에 닿으면 땅(또는 웅덩이)에 떨어진 것 — 원근감을 위해 방울마다 다름
  constructor(x, y, vx, vy, groundY) {
    this.pos = createVector(x, y);
    this.vel = createVector(vx, vy);
    this.groundY = groundY;
    this.dead = false;
  }

  applyForce(f) {
    this.vel.add(f);
  }

  update() {
    this.vel.y += 0.15; // 중력
    this.pos.add(this.vel);
  }

  isDead() {
    return this.dead || this.pos.y > height || this.pos.x < -300 || this.pos.x > width + 300;
  }

  // 떨어지는 빗줄기: 움직이는 방향으로 짧은 선
  show() {
    line(this.pos.x, this.pos.y, this.pos.x - this.vel.x * 1.5, this.pos.y - this.vel.y * 1.5);
  }
}
