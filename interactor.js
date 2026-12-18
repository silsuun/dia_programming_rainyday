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
    this.amp = 0.9;    // 빗방울 하나가 일으키는 파동의 세기
    this.falloff = 60;      // 멀어질수록 약해지는 정도 (작을수록 빨리 약해짐)
    this.squash = 0.3;      // 원근감: 앞뒤 거리는 화면에서 이만큼 납작하게 보임
    this.replyDelay = 8;    // 다 받고 나서 다시 보내기까지 (프레임)
    this.relay = 0.7;       // 다시 보낼 때마다 파동의 세기가 이만큼 줄어듦
    this.maxGen = 2;        // 처음 보낸 정보가 몇 번까지 이어서 전달되는지
    this.maxRelays = 6;     // 동시에 다시 보내는(중계) 파동의 수 — 떨어진 빗방울의 파동은 제한 없음
    this.nodeLife = 400;   // 송수신기가 남아 있는 시간 (프레임)

    // 수면의 점들 (가로 6px, 세로 4px 간격 — 1과 0의 물결 간격 차이가 보이도록 촘촘하게)
    this.dots = [];
    for (let y = top + 4; y < height; y += 4) {
      for (let x = 3; x < width; x += 6) {
        this.dots.push({ x, y, wave: 0 });
      }
    }

    // 끌려가기: 파동이 된 빗방울이 중첩이 센 쪽으로 움직임
    this.driftPull = 6;     // 중첩의 기울기에 끌리는 정도
    this.driftDamp = 0.9;   // 움직임이 잦아드는 정도
    this.driftMax = 1.2;   // 가장 빠른 움직임 (px/프레임)

    // 밀어내기: 수면을 밟는 발걸음 하나하나가 고리 모양으로 퍼지며 물결의 흐름을 바깥으로 밀어냄
    this.pushes = [];       // 발걸음 { x, y, born, str }
    this.pushSpeed = 2;     // 밀어내는 고리가 퍼지는 빠르기 (땅 위 px/프레임)
    this.pushWidth = 15;    // 밀어내는 고리의 두께 (땅 위 px) — 좁게: 밀리는 영역은 작게
    this.pushLife = 35;    // 한 발걸음이 밀어내는 시간 (프레임)
    this.pushColor = [120, 220, 180]; // 밀리고 있는 물결의 색 (보통 물결은 흰색)
    this.noiseLimit = 2.5;  // 한 비트 동안 간섭의 평균 세기(제곱)가 이보다 크면 그 비트가 틀어짐 (신호 자체는 0.5 → 간섭이 신호의 5배 넘게 셀 때)
    this.hitLevel = 12;     // 송수신기가 이만큼(px) 넘게 밀리면 그동안 받던 비트가 틀어짐
  }

  // 파동이 된 빗방울(송수신기)은 둘레에서 다른 파동들의 중첩이 더 강한 쪽으로 천천히 움직임
  // 중첩의 세기 = 다른 파동을 모두 더한 값의 제곱. 양옆·앞뒤를 재서 더 센 쪽으로 기울어짐
  // 순간 값은 빠르게 출렁이므로, 움직임(vx, vy)에 조금씩 쌓아 부드럽게 함
  // 송수신기가 움직이면 그 송수신기가 보내는 파동의 중심도 함께 움직임
  drift() {
    let h = 6;
    for (let n of this.nodes) {
      let e = (x, y) => {
        let w = this.waveAt(x, y, n);
        return w * w;
      };
      let gx = (e(n.x + h, n.y) - e(n.x - h, n.y)) / (2 * h);
      let gy = (e(n.x, n.y + h * this.squash) - e(n.x, n.y - h * this.squash)) / (2 * h);
      n.vx = ((n.vx || 0) + gx * this.driftPull) * this.driftDamp;
      n.vy = ((n.vy || 0) + gy * this.driftPull) * this.driftDamp;
      let sp = Math.hypot(n.vx, n.vy);
      if (sp > this.driftMax) {
        n.vx *= this.driftMax / sp;
        n.vy *= this.driftMax / sp;
      }
      n.x = constrain(n.x + n.vx, 0, width);
      n.y = constrain(n.y + n.vy * this.squash, this.pos.y + 2, height - 2);
      // 지나온 길 (그리기에서 꼬리로 씀): 4프레임마다 한 점, 최근 40개(약 2.7초)
      if (frameCount % 4 === 0) {
        n.trail = n.trail || [];
        n.trail.push([n.x, n.y]);
        if (n.trail.length > 40) n.trail.shift();
      }
    }
    for (let s of this.sources) {
      s.x = s.node.x;
      s.y = s.node.y;
    }
  }

  // (x, y)를 밟음: 그 자리에서 밀어내는 고리가 퍼지기 시작함
  push(x, y, str) {
    this.pushes.push({ x, y, born: frameCount, str });
  }

  // (x, y)가 발걸음들에 밀려난 정도 [화면 x, 화면 y] — 고리가 지나갈 때 바깥쪽으로 가장 많이 밀림
  dispAt(x, y) {
    let ox = 0, oy = 0;
    for (let p of this.pushes) {
      let age = frameCount - p.born;
      let dx = x - p.x;
      let dy = (y - p.y) / this.squash;
      let d = Math.sqrt(dx * dx + dy * dy);
      let k = (d - age * this.pushSpeed) / this.pushWidth;
      if (k > 2 || k < -2 || d < 0.001) continue;
      let a = p.str * Math.exp(-k * k) * (1 - age / this.pushLife);
      ox += (dx / d) * a;
      oy += (dy / d) * a * this.squash;
    }
    return [ox, oy];
  }

  // 번호 → 8비트 이진수 (예: 12 → [0,0,0,0,1,1,0,0])
  toBits(n) {
    let bits = [];
    for (let i = this.bitCount - 1; i >= 0; i--) bits.push((n >> i) & 1);
    return bits;
  }

  // 송수신기 node가 bits를 실은 파동을 born 프레임부터 보냄
  emit(node, bits, gen, amp, born) {
    // 다시 보내는 파동은 너무 많이 겹치지 않게 수를 제한 (떨어진 빗방울은 항상 보냄)
    if (gen > 0 && this.sources.filter((s) => s.gen > 0).length >= this.maxRelays) return;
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
  // skip: 이 송수신기가 보내는 파동은 빼고 더함 (자기 파동은 자기 자리에서 늘 가장 세니까)
  // skipSrc: 이 파동도 빼고 더함 (RX가 받고 있는 파동을 빼면, 남는 것이 간섭)
  waveAt(x, y, skip, skipSrc) {
    let sum = 0;
    let reach2 = this.reach * this.reach;
    for (let s of this.sources) {
      if ((skip && s.node === skip) || s === skipSrc) continue;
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
        // bits: 실제로 읽은 비트 (처음엔 보낸 그대로, 밀리는 동안 받은 비트는 틀어짐)
        // hits[i]: 그 비트가 틀어진 까닭 ("밀림" 또는 "간섭")
        // noise: 매 프레임 RX 자리에 섞여 든 다른 파동 (받는 신호의 세기를 1로 본 값) / np: 비트마다 간섭의 세기를 모음
        n.rx = { src: s, start: frameCount, done: false, bits: s.bits.slice(), hits: [], noise: [], np: [] };
      }
    }
    for (let n of this.nodes) {
      if (!n.rx || n.rx.done) continue;
      let s = n.rx.src;
      let t = frameCount - n.rx.start;
      let i = Math.floor(t / this.bitLen);

      // 간섭: RX 자리에서, 받고 있는 파동과 자기 파동을 뺀 나머지 파동들의 합
      if (i < this.bitCount) {
        let sa = s.amp / (1 + this.groundDist(s, n) / this.falloff); // 받는 신호의 세기
        let q = this.waveAt(n.x, n.y, n, s) / sa;
        n.rx.noise.push(q);
        n.rx.np[i] = (n.rx.np[i] || 0) + q * q;
        // 한 비트를 다 받은 순간: 그 비트 동안 간섭이 신호보다 셌으면 반대로 읽힘
        if (t % this.bitLen === this.bitLen - 1 && !n.rx.hits[i] &&
            n.rx.np[i] / this.bitLen > this.noiseLimit) {
          n.rx.hits[i] = "간섭";
          n.rx.bits[i] = 1 - n.rx.bits[i];
        }
      }

      // 받는 중에 발걸음에 밀리면, 그때 받던 비트의 물결이 흐트러져 반대로 읽힘
      if (i < this.bitCount && !n.rx.hits[i]) {
        let [ox, oy] = this.dispAt(n.x, n.y);
        if (Math.abs(ox) + Math.abs(oy) / this.squash > this.hitLevel) {
          n.rx.hits[i] = "밀림";
          n.rx.bits[i] = 1 - n.rx.bits[i];
        }
      }
      if (frameCount - n.rx.start < this.duration) continue;
      n.rx.done = true;
      this.sent++;
      // 읽은 그대로 다시 보냄 — 틀어진 비트도 그대로 전해짐
      this.emit(n, n.rx.bits, s.gen + 1, s.amp * this.relay, frameCount + this.replyDelay);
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
    this.pushes = this.pushes.filter((p) => frameCount - p.born < this.pushLife);
    this.listen();
    this.drift();
    // 발걸음에 밀린 자리는, 밀려 오기 전 자리의 물결을 보여줌 → 물결 무늬가 바깥으로 밀려난 것처럼 보임
    let any = this.pushes.length > 0;
    for (let dot of this.dots) {
      let [ox, oy] = any ? this.dispAt(dot.x, dot.y) : [0, 0];
      dot.wave = this.waveAt(dot.x - ox, dot.y - oy);
      dot.pushed = Math.abs(ox) + Math.abs(oy); // 밀린 정도 (그리기에서 색을 바꾸는 데 씀)
      dot.ox = ox; // 점 자체도 밀린 만큼 옮겨 그림 → 발 둘레가 비고 바깥에 점이 몰림
      dot.oy = oy;
    }
  }

  // 밝기를 8단계로 나눠 단계마다 한 번에 칠함 (점 수천 개를 빠르게 그리기)
  show() {
    let ctx = drawingContext;
    let paths = [], pushed = []; // 보통 물결(흰색) / 발걸음에 밀리고 있는 물결(다른 색)
    for (let i = 0; i < 8; i++) {
      paths.push(new Path2D());
      pushed.push(new Path2D());
    }
    for (let dot of this.dots) {
      let isPushed = dot.pushed > 2;
      // 밀리는 곳은 물결이 약해도 조금 보이게 함
      let a = min(abs(dot.wave) + (isPushed ? 0.25 : 0), 1);
      let far = map(dot.y, this.pos.y, height, 0.5, 1); // 먼 쪽(위)일수록 작게
      let r = (0.4 + 1.5 * a) * far;
      let path = (isPushed ? pushed : paths)[min(floor(a * 8), 7)];
      let x = dot.x + (dot.ox || 0), y = dot.y + (dot.oy || 0);
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, TWO_PI);
    }
    for (let i = 0; i < 8; i++) {
      let v = round(map(i, 0, 7, 40, 255));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fill(paths[i]);
      let k = map(i, 0, 7, 0.35, 1);
      let [cr, cg, cb] = this.pushColor;
      ctx.fillStyle = `rgb(${round(cr * k)},${round(cg * k)},${round(cb * k)})`;
      ctx.fill(pushed[i]);
    }
  }
}
