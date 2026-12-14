// 비 오는 밤, 물 웅덩이에 비친 가로등
// - 웅덩이 면적이 일정하게 늘 때마다, 그 순간의 가장자리 임의 위치에 가로등이 하나씩 비침
// - 웅덩이는 빗방울을 끌어들이는 attractor: 처음엔 작고, 방울을 받을수록 면적과 끌어당기는 힘이 커짐
// - 비는 여러 방향으로 겹쳐 내리고, 방울이 많이 떨어진 쪽으로 웅덩이가 더 넓어짐
// - 처음부터 비가 계속 내리고 있음
// - 마우스 누르기: 그 둘레에 비를 더하기 / 마우스 휠: 떨어지는 양
// - 슬라이더: 웅덩이가 빗방울을 끌어들이는 힘 (0이면 끌어들이지 않음)

const LAMP_AREA = 3600;  // 면적이 이만큼 늘 때마다 가로등 하나 (rx² 기준, 빗방울 90개)
const LAMP_EDGE = 0.85;  // 가로등이 생기는 자리 (0: 웅덩이 중심, 1: 맨 가장자리)

let ps;          // 빗방울 파티클 시스템
let puddle;      // 물 웅덩이
let lamps = [];  // 물에 비친 가로등들
let light;       // 방울이 웅덩이에 떨어진 순간의 작은 반짝임
let pullSlider;  // 웅덩이가 끌어들이는 힘을 조절하는 슬라이더

function setup() {
  createCanvas(600, 500);
  light = new Light();
  puddle = new Puddle(width / 2, 420, 40, 8, 240, light); // 가로 반지름 40 → 최대 240
  ps = new ParticleSystem(360);
  setFlow(3);

  pullSlider = createSlider(0, 3, puddle.strength, 0.1); // 최소, 최대, 처음 값, 간격
  pullSlider.position(110, 28);
  pullSlider.size(140);

  // 시작할 때 이미 비가 내리고 있도록 1.5초쯤 미리 내려둠
  for (let i = 0; i < 90; i++) {
    ps.rain();
    ps.run([puddle]);
  }
}

function draw() {
  drawNight();

  // 비는 항상 내리고, 누르고 있는 동안 마우스 둘레에 비가 더해짐
  ps.rain();
  let usingSlider = pullSlider.elt.matches(":active"); // 슬라이더를 잡고 있을 때는 비를 더하지 않음
  if (mouseIsPressed && !usingSlider) ps.drip(mouseX, mouseY);

  puddle.strength = pullSlider.value();
  puddle.update();
  addLamp();
  puddle.show();
  puddle.clip(() => {
    for (let l of lamps) l.show();
    puddle.showRipples();
    light.show();
  });
  ps.run([puddle, ...lamps]);

  noStroke();
  fill(255, 120);
  text("누르기: 비 더하기 | 휠: 더하는 양 " + ps.flow + " | 가로등 " + lamps.length, 10, 20);
  text("끌어들이는 힘", 10, 42);
  text(nf(puddle.strength, 1, 1), 260, 42);
}

// 밤하늘 → 젖은 아스팔트
function drawNight() {
  let ctx = drawingContext;
  let g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, "#05060d");
  g.addColorStop(0.68, "#121626");
  g.addColorStop(0.7, "#1a1c24");
  g.addColorStop(1, "#22242c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

// 웅덩이가 LAMP_AREA만큼 더 넓어졌으면, 지금 가장자리의 임의 위치에 가로등을 하나 추가
function addLamp() {
  let grown = puddle.rx * puddle.rx - puddle.startRx * puddle.startRx;
  if (grown < (lamps.length + 1) * LAMP_AREA) return;
  let a = random(TWO_PI);
  let x = puddle.pos.x + cos(a) * puddle.rx * LAMP_EDGE;
  let y = puddle.pos.y + sin(a) * puddle.ry * LAMP_EDGE;
  lamps.push(new Lamp(x, y, light));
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
