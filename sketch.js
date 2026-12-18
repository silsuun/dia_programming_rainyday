// 비 오는 밤, 빗방울이 만드는 파동
// - 빗방울은 모여서 웅덩이가 되는 대신, 부딪힌 자리마다 파동을 일으킴
// - 충돌 지점들은 서로 송수신기: 블루투스처럼 이진수를 파동의 주파수에 실어 주고받음
//   (0은 비트마다 1번, 1은 2번 출렁임) — 다 받으면(RX) 같은 비트를 다시 보냄(TX)
// - 보내는 정보: 처음 보낸 빗방울의 번호 (8비트)
// - 하늘의 패널: 지금 한 송수신기가 받고 있는 파형과, 그 파형에서 읽어낸 비트
// - 비는 여러 방향으로 겹쳐 내리고, 처음부터 계속 내리고 있음
// - 마우스 누르기: 그 둘레에 비를 더하기 (땅을 누르면 바로 그 자리에 파동) / 마우스 휠: 더하는 양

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
  if (mouseIsPressed) ps.drip(mouseX, mouseY);

  water.update();
  water.show();
  pickWatch();
  drawBox();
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
  noStroke();
  for (let m of water.nodes) {
    let a = 1 - (frameCount - m.born) / water.nodeLife;
    fill(200, 220, 255, 140 * a);
    ellipse(m.x, m.y, 4, 2);
  }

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

  // 받은 만큼의 파형
  noFill();
  stroke(RX_COLOR);
  strokeWeight(1.5);
  beginShape();
  for (let px = 0; px <= (t / water.duration) * w; px++) {
    vertex(x0 + px, mid - water.signal(s, (px / w) * water.duration) * 20);
  }
  endShape();
  strokeWeight(1);

  // 칸마다 읽은 비트
  noStroke();
  textAlign(CENTER, BASELINE);
  textSize(14);
  for (let i = 0; i < got; i++) {
    fill(255);
    text(s.bits[i], x0 + i * bw + bw / 2, mid + 42);
  }
  if (n.rx.done) {
    textAlign(LEFT, BASELINE);
    fill(255, 160);
    text("= " + parseInt(s.bits.join(""), 2), x0 + w + 10, mid + 42);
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
