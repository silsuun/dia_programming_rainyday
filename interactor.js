// 빗방울과 상호작용하는 모든 물체의 부모 클래스
class Interactor {
  constructor(x, y, light) {
    this.pos = createVector(x, y);
    this.light = light;
  }

  interact(p) {}  // 자식 클래스가 각자 구현
  show() {}
}

// 젖은 땅(수면): 빗방울이 부딪힌 자리가 송수신기가 되어, 이진수 정보를 파동에 실어 보냄
// - 블루투스처럼 비트마다 주파수를 바꿔 보냄 (FSK): 0은 비트마다 1번, 1은 2번 출렁임
// - 땅 위에 격자로 늘어선 점들이 지나가는 파동의 세기만큼 밝아지고 커짐, 여러 파동은 서로 더해짐 (중첩)
// - 다른 송수신기의 파동이 닿으면 받기 시작하고(RX), 비트를 다 받으면 그 내용을 다시 보냄(TX)
class Water extends Interactor {
  // top: 땅이 시작되는 높이 (그 아래가 수면)
  constructor(top, light) {
    super(0, top, light);
    this.sources = [];      // 퍼지고 있는 파동 { x, y, born, node, bits, phases, gen, amp }
    this.nodes = [];        // 송수신기 = 빗방울의 충돌 지점 { id, x, y, born, rx }
    this.watch = null;      // 수신 파형 패널에서 보여줄 송수신기
    this.count = 0;         // 빗방울 번호 매기기
    this.sent = 0;          // 지금까지 전달된 횟수

    // 신호: 빗방울 번호를 8비트 이진수로 보냄
    this.bitCount = 8;
    this.bitLen = 30;                   // 비트 하나를 보내는 시간 (프레임)
    this.freq0 = TWO_PI / this.bitLen;   // 0: 비트마다 1번 출렁임
    this.freq1 = 2 * this.freq0;         // 1: 비트마다 2번 출렁임
    this.duration = this.bitCount * this.bitLen; // 한 번 보내는 데 걸리는 시간

    this.speed = 2;       // 파동이 퍼지는 빠르기 (프레임당 px)
    this.reach = 120;       // 파동이 닿는 거리 (땅 위 px) — 이 안의 송수신기만 받을 수 있음
    this.tail = 10;         // 다 보낸 뒤 잦아드는 시간 (프레임)
    this.amp = 1.4;     // 빗방울 하나가 일으키는 파동의 세기
    this.falloff = 60;      // 멀어질수록 약해지는 정도 (작을수록 빨리 약해짐)
    this.squash = 0.3;      // 원근감: 앞뒤 거리는 화면에서 이만큼 납작하게 보임
    this.replyDelay = 8;    // 다 받고 나서 다시 보내기까지 (프레임)
    this.relay = 0.7;       // 다시 보낼 때마다 파동의 세기가 이만큼 줄어듦
    this.maxGen = 2;        // 처음 보낸 정보가 몇 번까지 이어서 전달되는지
    this.maxSources = 8;    // 동시에 보낼 수 있는 파동의 수 (차 있으면 빗방울은 받기만 함)
    this.nodeLife = 400;   // 송수신기가 남아 있는 시간 (프레임)

    // 수면의 점들 (가로 6px, 세로 4px 간격 — 1과 0의 물결 간격 차이가 보이도록 촘촘하게)
    this.dots = [];
    for (let y = top + 4; y < height; y += 4) {
      for (let x = 3; x < width; x += 6) {
        this.dots.push({ x, y, wave: 0 });
      }
    }
  }

  // 번호 → 8비트 이진수 (예: 12 → [0,0,0,0,1,1,0,0])
  toBits(n) {
    let bits = [];
    for (let i = this.bitCount - 1; i >= 0; i--) bits.push((n >> i) & 1);
    return bits;
  }

  // 송수신기 node가 bits를 실은 파동을 born 프레임부터 보냄
  emit(node, bits, gen, amp, born) {
    if (this.sources.length >= this.maxSources) return; // 이미 많이 보내는 중이면 보내지 않음
    // 비트가 바뀌어도 파동이 끊기지 않도록, 비트마다 시작 위상을 미리 더해 둠
    let phases = [0];
    for (let b of bits) phases.push(phases[phases.length - 1] + (b ? this.freq1 : this.freq0) * this.bitLen);
    this.sources.push({
      x: node.x, y: node.y, born, node, bits, phases, gen, amp,
      age: frameCount - born, outer2: -1, inner2: 0, // 시작 전이면 어떤 점에도 닿지 않음
    });
  }

  interact(p) {
    if (p.pos.y < p.groundY) return;
    p.dead = true; // 땅에 닿은 방울은 사라지고, 그 자리가 송수신기가 됨
    let x = p.pos.x, y = p.groundY;
    if (x < 0 || x > width) return;
    let node = { id: ++this.count, x, y, born: frameCount, rx: null };
    this.nodes.push(node);
    this.emit(node, this.toBits(node.id % 256), 0, this.amp, frameCount); // 자기 번호를 보냄
    this.light.flash("drop", x, y, color(200, 220, 255), 8);
  }

  // 파동 s가 어떤 자리에 도착한 뒤 t프레임이 지났을 때의 값 (-1 ~ 1)
  // 지금 보내고 있는 비트가 1이면 빠르게, 0이면 느리게 출렁임
  signal(s, t) {
    if (t < 0) return 0;
    if (t >= this.duration) {
      let end = s.phases[this.bitCount];
      let f = s.bits[this.bitCount - 1] ? this.freq1 : this.freq0;
      let k = t - this.duration;
      return Math.sin(end + k * f) * Math.exp(-k / 4); // 다 보낸 뒤 잦아듦
    }
    let i = Math.floor(t / this.bitLen);
    let f = s.bits[i] ? this.freq1 : this.freq0;
    return Math.sin(s.phases[i] + (t - i * this.bitLen) * f);
  }

  // 땅 위의 거리 (앞뒤 거리는 화면에서 납작하게 보이므로 되돌려서 계산)
  groundDist(a, b) {
    let dx = a.x - b.x;
    let dy = (a.y - b.y) / this.squash;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // 점 하나에 닿아 있는 모든 파동을 더함
  // 근원에서 멀수록 늦게 도착하고(delay = 거리 / 빠르기), 약하게 닿음
  // 계산을 줄이려고, 파동이 지금 지나가고 있는 고리 안이면서 닿는 거리(reach) 안의 점만 계산
  waveAt(x, y) {
    let sum = 0;
    let reach2 = this.reach * this.reach;
    for (let s of this.sources) {
      let dx = x - s.x;
      let dy = (y - s.y) / this.squash;
      let dd = dx * dx + dy * dy;
      if (dd > s.outer2 || dd < s.inner2 || dd > reach2) continue;
      let d = Math.sqrt(dd);
      sum += s.amp * this.signal(s, s.age - d / this.speed) / (1 + d / this.falloff);
    }
    return sum;
  }

  // 받기: 아직 아무것도 받고 있지 않은 송수신기에 파동의 앞부분이 닿으면 그 파동을 받기 시작
  // 다 받으면(duration 뒤): 비트를 모두 읽음 → 기록 → 잠시 뒤 같은 비트를 다시 보냄
  listen() {
    for (let s of this.sources) {
      if (s.age < 0 || s.gen >= this.maxGen) continue;
      let front = s.age * this.speed; // 지금 파동이 닿은 거리
      for (let n of this.nodes) {
        if (n.rx || n === s.node) continue;
        let d = this.groundDist(s, n);
        if (d > this.reach || d > front) continue;
        n.rx = { src: s, start: frameCount, done: false };
      }
    }
    for (let n of this.nodes) {
      if (!n.rx || n.rx.done || frameCount - n.rx.start < this.duration) continue;
      n.rx.done = true;
      let s = n.rx.src;
      this.sent++;
      this.emit(n, s.bits, s.gen + 1, s.amp * this.relay, frameCount + this.replyDelay);
    }
  }

  update() {
    let srcLife = this.duration + this.tail + this.reach / this.speed;
    this.sources = this.sources.filter((s) => frameCount - s.born < srcLife);
    this.nodes = this.nodes.filter((n) => frameCount - n.born < this.nodeLife);
    for (let s of this.sources) {
      s.age = frameCount - s.born; // 다시 보낼 파동은 아직 시작 전이라 음수
      let outer = max(0, s.age) * this.speed;
      let inner = max(0, (s.age - this.duration - this.tail) * this.speed);
      s.outer2 = s.age < 0 ? -1 : outer * outer;
      s.inner2 = inner * inner;
    }
    this.listen();
    for (let dot of this.dots) dot.wave = this.waveAt(dot.x, dot.y);
  }

  // 밝기를 8단계로 나눠 단계마다 한 번에 칠함 (점 수천 개를 빠르게 그리기)
  show() {
    let ctx = drawingContext;
    let paths = [];
    for (let i = 0; i < 8; i++) paths.push(new Path2D());
    for (let dot of this.dots) {
      let a = min(abs(dot.wave), 1);
      let far = map(dot.y, this.pos.y, height, 0.5, 1); // 먼 쪽(위)일수록 작게
      let r = (0.4 + 1.5 * a) * far;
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
