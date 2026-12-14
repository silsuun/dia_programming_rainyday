// 빗방울과 상호작용하는 모든 물체의 부모 클래스
class Interactor {
  constructor(x, y, light) {
    this.pos = createVector(x, y);
    this.light = light;
  }

  interact(p) {}  // 자식 클래스가 각자 구현
  show() {}
}

// 물 웅덩이: 빗방울이 떨어지면 물결이 퍼지고, 그 자리에 가로등이 비침
class Puddle extends Interactor {
  // onDrop(x, y): 웅덩이에 방울이 떨어졌을 때 부를 함수 (sketch가 가로등을 만듦)
  constructor(x, y, rx, ry, light, onDrop) {
    super(x, y, light);
    this.rx = rx;
    this.ry = ry;
    this.onDrop = onDrop;
    this.ripples = [];
  }

  contains(x, y) {
    let dx = (x - this.pos.x) / this.rx;
    let dy = (y - this.pos.y) / this.ry;
    return dx * dx + dy * dy < 1;
  }

  interact(p) {
    if (p.pos.y < p.groundY) return;
    p.dead = true; // 땅에 닿은 방울은 사라짐
    let x = p.pos.x, y = p.groundY;
    if (!this.contains(x, y)) return; // 웅덩이 밖 맨땅

    this.ripples.push({ x, y, born: millis() });
    this.light.flash("drop", x, y, color(200, 220, 255), 10); // 떨어진 순간 작게 반짝
    this.onDrop(x, y);
  }

  // 웅덩이 모양으로 잘라서 그리기 (가로등 그림자가 웅덩이 밖으로 안 나가게)
  clip(drawFn) {
    let ctx = drawingContext;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(this.pos.x, this.pos.y, this.rx, this.ry, 0, 0, TWO_PI);
    ctx.clip();
    drawFn();
    ctx.restore();
  }

  show() {
    noStroke();
    fill(10, 12, 22);
    ellipse(this.pos.x, this.pos.y, this.rx * 2, this.ry * 2);
    // 하늘이 희미하게 비친 수면
    fill(40, 50, 80, 40);
    ellipse(this.pos.x, this.pos.y - this.ry * 0.3, this.rx * 1.6, this.ry * 0.8);
  }

  // 물결: 원근감 때문에 납작한 타원이 1초 동안 퍼짐
  showRipples() {
    let now = millis();
    noFill();
    strokeWeight(1);
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      let r = this.ripples[i];
      let t = (now - r.born) / 1000;
      if (t >= 1) {
        this.ripples.splice(i, 1);
        continue;
      }
      stroke(200, 215, 240, 160 * (1 - t));
      ellipse(r.x, r.y, 6 + 50 * t, (6 + 50 * t) * 0.3);
    }
    noStroke();
  }
}

// 물에 비친 가로등: 웅덩이에 떨어진 방울 자리에 생기고, 빗방울을 끌어당김
class Lamp extends Interactor {
  static count = 0;

  constructor(x, y, light) {
    super(x, y, light);
    this.id = Lamp.count++;
    this.strength = 800;
    this.r = 40;          // 이 거리 안을 지나가면 살짝 밝아짐
    // 대부분 주황빛 나트륨등, 가끔 하얀 등
    this.col = random() < 0.8 ? color(255, random(150, 200), random(60, 110)) : color(210, 225, 255);
    this.seed = random(1000);
    this.grow = 0;        // 0 → 1: 처음 생길 때 서서히 켜짐
    this.boost = 0;       // 방울을 맞으면 잠깐 밝아짐
    this.life = 1;        // 꺼지는 중이면 1 → 0
    this.fading = false;
    this.lastHit = millis();
  }

  interact(p) {
    let dir = p5.Vector.sub(this.pos, p.pos); // 가로등 쪽 방향
    let d = max(dir.mag(), 30);
    p.applyForce(dir.setMag(min(this.strength / (d * d), 0.5)));
    if (d < this.r) this.boost = max(this.boost, 0.5);
  }

  // 근처에 방울이 또 떨어짐 → 더 밝아지고 오래 남음
  brighten() {
    this.boost = 1;
    this.lastHit = millis();
  }

  isGone() {
    return this.fading && this.life <= 0;
  }

  show() {
    this.grow = min(this.grow + 0.04, 1);
    this.boost *= 0.94;
    if (this.fading) this.life -= 0.01;

    let a = this.grow * max(this.life, 0) * (0.75 + 0.25 * this.boost);
    let s = 0.6 + 0.4 * this.grow + 0.3 * this.boost;
    let r = red(this.col), g = green(this.col), b = blue(this.col);
    let x = this.pos.x, y = this.pos.y;
    let t = frameCount * 0.06;

    blendMode(ADD);
    noStroke();
    // 수면에 번진 빛
    for (let k = 3; k >= 1; k--) {
      fill(r, g, b, (70 * a) / k);
      ellipse(x, y, 34 * k * s, 10 * k * s);
    }
    // 아래로 길게 늘어지며 흔들리는 반사 기둥
    for (let i = 0; i < 12; i++) {
      let w = (18 - i * 1.2) * s * (0.7 + 0.6 * noise(this.seed, i * 0.4, t));
      let off = sin(t * 1.3 + i * 0.8 + this.seed) * (1 + i * 0.3);
      fill(r, g, b, 190 * a * (1 - i / 12));
      rect(x - w / 2 + off, y + i * 4, w, 2.5);
    }
    blendMode(BLEND);
  }
}
