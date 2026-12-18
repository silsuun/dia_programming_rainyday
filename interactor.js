// 빗방울과 상호작용하는 모든 물체의 부모 클래스
class Interactor {
  constructor(x, y, light) {
    this.pos = createVector(x, y);
    this.light = light;
  }

  interact(p) {}  // 자식 클래스가 각자 구현
  show() {}
}

// 젖은 땅(수면): 빗방울이 부딪힌 자리가 파동의 근원(source)이 됨
// 땅 위에 격자로 늘어선 점들이 지나가는 파동의 세기만큼 밝아지고 커짐
// 여러 빗방울의 파동은 서로 더해짐 (중첩)
class Water extends Interactor {
  // top: 땅이 시작되는 높이 (그 아래가 수면)
  constructor(top, light) {
    super(0, top, light);
    this.sources = [];      // 빗방울이 부딪힌 자리 { x, y, born }
    this.speed = 1.5;       // 파동이 퍼지는 빠르기 (프레임당 px)
    this.freq = 0.15;       // 한 자리에서 출렁이는 빠르기 (작을수록 물결 간격이 넓음)
    this.decay = 12;        // 파동이 지나간 뒤 잦아드는 시간 (프레임)
    this.tail = 4;          // 파동이 지나간 뒤 decay × tail 프레임까지만 계산 (그 뒤는 거의 0)
    this.life = 100;        // 이 시간이 지난 근원은 지움 (프레임)
    this.amp = 1.6;         // 빗방울 하나가 일으키는 파동의 세기
    this.squash = 0.3;      // 원근감: 앞뒤 거리는 화면에서 이만큼 납작하게 보임

    // 수면의 점들 (가로 10px, 세로 6px 간격)
    this.dots = [];
    for (let y = top + 4; y < height; y += 6) {
      for (let x = 5; x < width; x += 10) {
        this.dots.push({ x, y, wave: 0 });
      }
    }
  }

  interact(p) {
    if (p.pos.y < p.groundY) return;
    p.dead = true; // 땅에 닿은 방울은 사라지고, 그 자리가 파동의 근원이 됨
    let x = p.pos.x, y = p.groundY;
    if (x < 0 || x > width) return;
    this.sources.push({ x, y, born: frameCount });
    this.light.flash("drop", x, y, color(200, 220, 255), 8);
  }

  // 점 하나에 닿아 있는 모든 파동을 더함
  // 근원에서 멀수록 늦게 도착하고(delay = 거리 / 빠르기), 약하게 닿음
  // 계산을 줄이려고, 파동이 지금 지나가고 있는 고리(안쪽 반지름 ~ 바깥 반지름) 안의 점만 계산
  waveAt(x, y) {
    let sum = 0;
    for (let s of this.sources) {
      let dx = x - s.x;
      let dy = (y - s.y) / this.squash;
      let dd = dx * dx + dy * dy;
      if (dd > s.outer2 || dd < s.inner2) continue; // 아직 도착 전이거나, 이미 잦아듦
      let d = Math.sqrt(dd);
      let t = s.age - d / this.speed; // 파동이 이 점에 도착한 뒤 지난 시간
      sum += this.amp * Math.sin(t * this.freq) * Math.exp(-t / this.decay) / (1 + d / 80);
    }
    return sum;
  }

  update() {
    this.sources = this.sources.filter((s) => frameCount - s.born < this.life);
    for (let s of this.sources) {
      s.age = frameCount - s.born;
      let outer = s.age * this.speed;
      let inner = max(0, (s.age - this.decay * this.tail) * this.speed);
      s.outer2 = outer * outer;
      s.inner2 = inner * inner;
    }
    for (let dot of this.dots) dot.wave = this.waveAt(dot.x, dot.y);
  }

  // 밝기를 8단계로 나눠 단계마다 한 번에 칠함 (점 1500개를 빠르게 그리기)
  show() {
    let ctx = drawingContext;
    let paths = [];
    for (let i = 0; i < 8; i++) paths.push(new Path2D());
    for (let dot of this.dots) {
      let a = min(abs(dot.wave), 1);
      let far = map(dot.y, this.pos.y, height, 0.5, 1); // 먼 쪽(위)일수록 작게
      let r = (0.5 + 2 * a) * far;
      let path = paths[min(floor(a * 8), 7)];
      path.moveTo(dot.x + r, dot.y);
      path.arc(dot.x, dot.y, r, 0, TWO_PI);
    }
    for (let i = 0; i < 8; i++) {
      let v = round(map(i, 0, 7, 40, 255));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fill(paths[i]);
    }
  }
}
