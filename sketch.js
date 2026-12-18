// 비 오는 밤, 빗방울이 만드는 파동
// - 빗방울은 모여서 웅덩이가 되는 대신, 부딪힌 자리마다 파동을 일으킴
// - 충돌 지점들은 서로 송수신기: 블루투스처럼 이진수를 파동의 주파수에 실어 주고받음
//   (0은 비트마다 1번, 1은 2번 출렁임) — 다 받으면(RX) 같은 비트를 다시 보냄(TX)
// - 보내는 정보: 처음 보낸 빗방울의 번호 (8비트)
// - 하늘의 패널: 지금 한 송수신기가 받고 있는 파형과, 그 파형에서 읽어낸 비트
// - 비는 여러 방향으로 겹쳐 내리고, 처음부터 계속 내리고 있음
// - 하늘 누르기: 그 둘레에 비를 더하기 / 마우스 휠: 더하는 양
// - 수면 클릭: 발이 생겨 화면을 한 번 가로질러 걸어가며, 디딜 때마다 빗방울이 만든 물결을 밀어내 흐트러뜨림

let ps;     // 빗방울 파티클 시스템
let water;  // 파동이 퍼지는 젖은 땅
let light;  // 방울이 땅에 닿은 순간의 작은 반짝임
const TX_COLOR = [214, 190, 160]; // 보내는 곳: 옅은 모래빛
const RX_COLOR = [160, 185, 205]; // 받는 곳: 옅은 잿빛 파랑

function setup() {
  createCanvas(600, 500);
  light = new Light();
  water = new Water(350, light);
  ps = new ParticleSystem(360);
  setFlow(3);

  // 시작할 때 이미 비가 내리고 있도록 1.5초쯤 미리 내려둠
  // (이때 땅에 닿는 방울은 파동을 만들지 않음 — 첫 화면에 파동이 한꺼번에 터지지 않게)
  for (let i = 0; i < 90; i++) {
    ps.rain();
    ps.run([]);
  }
}

function draw() {
  drawNight();

  // 비는 항상 내리고, 누르고 있는 동안 마우스 둘레에 비가 더해짐
  ps.rain();
  // 하늘(수면보다 위)을 누를 때만 비가 더해짐 — 수면을 누르면 발걸음만
  if (mouseIsPressed && mouseY <= water.pos.y) ps.drip(mouseX, mouseY);

  walk();

  water.update();
  water.show();
  pickWatch();
  drawBox();
  drawWalker();
  drawWatched();
  light.show();
  ps.run([water]);

  drawScope();

  noStroke();
  fill(255, 120);
  textSize(12);
  textAlign(LEFT, BASELINE);
  text("누르기: 비 더하기 | 휠: 더하는 양 " + ps.flow + " | 전달 " + water.sent, 10, 20);
}

// 밤하늘 → 젖은 땅
function drawNight() {
  let ctx = drawingContext;
  let g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, "#05060d");
  g.addColorStop(0.68, "#121626");
  g.addColorStop(0.7, "#0c0e16");
  g.addColorStop(1, "#10121a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

// 걷는 발(repeller): 수면을 클릭하면 그 자리에서 생겨, 먼 쪽 가장자리를 향해 가로로 걸어감
// 발이 땅을 디딜 때마다 둘레의 물결을 밀어냄 — 웅덩이를 밟고 지나가는 것처럼
// 화면을 한 번 가로질러 나가면 사라짐
let walker = null;
const STEP_LEN = 16;    // 한 발짝의 길이 (px)
const STEP_TIME = 16;   // 한 발짝에 걸리는 시간 (프레임)
const STEP_PUSH = 28;   // 한 발짝이 물결을 밀어내는 거리 (px)

function mousePressed() {
  if (mouseY <= water.pos.y) return;
  let dir = mouseX < width / 2 ? 1 : -1; // 왼쪽을 누르면 오른쪽으로, 오른쪽을 누르면 왼쪽으로
  walker = { x: mouseX, y: mouseY, dir, foot: 1, next: frameCount, prints: [] };
}

function walk() {
  if (!walker) return;
  let w = walker;
  w.prints = w.prints.filter((p) => frameCount - p.born < 40);
  // 화면 밖으로 나가고 발자국도 다 사라지면 발도 사라짐
  if (w.x < -10 || w.x > width + 10) {
    if (w.prints.length === 0) walker = null;
    return;
  }
  if (frameCount < w.next) return;
  w.x += w.dir * STEP_LEN;
  // 왼발·오른발: 걷는 방향의 옆(앞뒤)으로 번갈아 조금 비켜 디딤
  let fx = w.x, fy = w.y + 2 * w.foot;
  water.push(fx, fy, STEP_PUSH);
  w.prints.push({ x: fx, y: fy, born: frameCount });
  w.foot *= -1;
  w.next = frameCount + STEP_TIME;
}

// 발자국: 디딘 자리가 잠깐 보였다 사라짐
function drawWalker() {
  if (!walker) return;
  noStroke();
  for (let p of walker.prints) {
    fill(255, 160 * (1 - (frameCount - p.born) / 40));
    ellipse(p.x, p.y, 6, 3);
  }
}

// 마우스 둘레의 네모 칸: 이 안에 떨어진 빗방울들의 통신만 패널에 보여줌
const BOX_W = 150, BOX_H = 150;

function inBox(p) {
  return abs(p.x - mouseX) <= BOX_W / 2 && abs(p.y - mouseY) <= BOX_H / 2;
}

// 아직 보여줄 만한 수신인지: 두 자리 모두 남아 있고, 다 받은 지 1초가 안 지남
function watchable(n) {
  return n.rx && water.nodes.includes(n) && water.nodes.includes(n.rx.src.node) &&
    frameCount - n.rx.start < water.duration + 60;
}

// 패널에 보여줄 쌍 고르기: 네모 칸 안에서 RX가 마우스와 가장 가까운 쌍
// 보던 쌍이 아직 칸 안에서 진행 중이면 그대로 둠 (화면이 자꾸 바뀌지 않게)
function pickWatch() {
  let w = water.watch;
  if (w && watchable(w) && inBox(w) && inBox(w.rx.src.node)) return;
  let best = null, bestD = Infinity;
  for (let n of water.nodes) {
    if (!watchable(n) || !inBox(n) || !inBox(n.rx.src.node)) continue;
    let d = dist(n.x, n.y, mouseX, mouseY);
    if (d < bestD) { best = n; bestD = d; }
  }
  water.watch = best;
}

function drawBox() {
  noFill();
  stroke(255, 70);
  strokeWeight(3);
  rect(mouseX - BOX_W / 2, mouseY - BOX_H / 2, BOX_W, BOX_H); // 마우스가 가운데
}

// 패널에서 보고 있는 수신: 땅 위에서 보낸 곳(TX)과 받는 곳(RX)을 표시
function drawWatched() {
  // 빗방울이 떨어진 자리(송수신기)마다 남아 있는 동안 흐린 점 — 점점 옅어짐
  // + 중첩에 끌려 움직인 길을 꼬리로 (최근 것일수록 진하게)
  for (let m of water.nodes) {
    let a = 1 - (frameCount - m.born) / water.nodeLife;
    let tr = m.trail || [];
    strokeWeight(2);
    for (let i = 1; i < tr.length; i++) {
      stroke(210, 230, 255, 230 * a * (i / tr.length));
      line(tr[i - 1][0], tr[i - 1][1], tr[i][0], tr[i][1]);
    }
    if (tr.length) line(tr[tr.length - 1][0], tr[tr.length - 1][1], m.x, m.y);
    noStroke();
    fill(230, 240, 255, 255 * a);
    ellipse(m.x, m.y, 8, 4);
  }
  strokeWeight(1);

  let n = water.watch;
  if (!n) return;
  let from = n.rx.src.node;
  // 두 자리 중 하나라도 이미 사라졌으면 표시하지 않음
  if (!water.nodes.includes(n) || !water.nodes.includes(from)) return;
  stroke(255, 60);
  strokeWeight(1);
  drawingContext.setLineDash([3, 3]);
  line(from.x, from.y, n.x, n.y);
  drawingContext.setLineDash([]);
  noFill();
  stroke(TX_COLOR);
  circle(from.x, from.y, 12);
  stroke(RX_COLOR);
  circle(n.x, n.y, 12);
  noStroke();
  textSize(11);
  textAlign(CENTER, BOTTOM);
  fill(TX_COLOR);
  text("TX", from.x, from.y - 8);
  fill(RX_COLOR);
  text("RX", n.x, n.y - 8);
}

// 하늘의 패널: RX가 받고 있는 파형을 시간 순서대로 그림
// 비트 칸마다 출렁이는 횟수(1이면 2번, 0이면 1번)로 비트를 읽어냄
// 칸마다 출렁이는 횟수(1이면 2번, 0이면 1번)로 비트를 읽어냄 — 파형 아래에 읽은 비트, 끝에 그 뜻
function drawScope() {
  let n = water.watch;
  if (!n) {
    noStroke();
    fill(255, 90);
    textSize(12);
    textAlign(LEFT, BASELINE);
    text("네모 칸 안에서 주고받는 빗방울이 없음", 20, 40);
    return;
  }
  let x0 = 20, y0 = 40, w = 400, mid = y0 + 34;
  let s = n.rx.src;
  let t = min(frameCount - n.rx.start, water.duration); // 지금까지 받은 시간
  let got = floor(t / water.bitLen);                      // 다 받은 비트 수
  let bw = w / water.bitCount;                            // 비트 한 칸의 너비

  // TX → RX
  noStroke();
  textSize(12);
  textAlign(LEFT, BASELINE);
  fill(TX_COLOR);
  text("TX", x0, y0);
  fill(255, 120);
  text("→", x0 + 22, y0);
  fill(RX_COLOR);
  text("RX", x0 + 40, y0);

  // 받은 만큼의 파형 — RX가 실제로 받은 물결 (발걸음에 밀린 칸은 반대 비트의 물결로 바뀜)
  let rxb = n.rx.bits;
  noFill();
  stroke(RX_COLOR);
  strokeWeight(1.5);
  beginShape();
  let phase = 0;
  let step = water.duration / w;
  for (let px = 0; px <= (t / water.duration) * w; px++) {
    let i = min(floor((px * step) / water.bitLen), water.bitCount - 1);
    // 다른 파동이 섞여 든 간섭까지 더한 실제로 받은 물결 (너무 튀지 않게 자름)
    let q = n.rx.noise[floor(px * step)] || 0;
    vertex(x0 + px, mid - constrain(Math.sin(phase) + q * 0.5, -1.6, 1.6) * 20);
    phase += (rxb[i] ? water.freq1 : water.freq0) * step;
  }
  endShape();
  strokeWeight(1);

  // 칸마다 읽은 비트 — 틀어진 비트는 그 칸 위에 선, 아래에 까닭("밀림" 또는 "간섭")
  textAlign(CENTER, BASELINE);
  for (let i = 0; i < got; i++) {
    let cx = x0 + i * bw + bw / 2;
    noStroke();
    textSize(14);
    fill(255);
    text(rxb[i], cx, mid + 42);
    if (n.rx.hits[i]) {
      textSize(10);
      fill(255, 110);
      text(n.rx.hits[i], cx, mid + 56); // "밀림" 또는 "간섭"
      stroke(255, 120);
      line(x0 + i * bw + 4, mid + 28, x0 + (i + 1) * bw - 4, mid + 28);
    }
  }
  noStroke();
  if (n.rx.done) {
    textAlign(LEFT, BASELINE);
    textSize(14);
    fill(255, 160);
    let got_ = parseInt(rxb.join(""), 2), sent = parseInt(s.bits.join(""), 2);
    text("= " + got_ + (got_ !== sent ? "  (보낸 건 " + sent + ")" : ""), x0 + w + 10, mid + 42);
  }
}

// 빗줄기 세기 → 반짝이는 빛의 밝기
function setFlow(n) {
  ps.setFlow(n);
  light.brightness = map(ps.flow, 1, 10, 0.4, 1);
}

function mouseWheel(e) {
  setFlow(ps.flow + (e.delta > 0 ? -1 : 1));
  return false;
}
