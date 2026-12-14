// 비 오는 밤, 물 웅덩이에 비친 가로등
// - 빗방울이 웅덩이에 떨어질 때마다 그 자리에 물에 비친 가로등이 하나씩 생김
// - 웅덩이는 빗방울을 끌어들이는 attractor: 처음엔 작고, 방울을 받을수록 면적과 끌어당기는 힘이 커짐
// - 처음엔 비가 오지 않음
// - 마우스 누르기: 그 자리에서 물방울 떨어뜨리기 / 마우스 휠: 떨어지는 양

const MAX_LAMPS = 24;  // 이보다 많아지면 가장 오래 방울을 못 받은 가로등부터 꺼짐
const MERGE_X = 25;    // 이 범위 안에 떨어지면 새로 만들지 않고 기존 가로등이 밝아짐
const MERGE_Y = 12;

let ps;          // 빗방울 파티클 시스템
let puddle;      // 물 웅덩이
let lamps = [];  // 물에 비친 가로등들
let light;       // 방울이 웅덩이에 떨어진 순간의 작은 반짝임

function setup() {
  createCanvas(600, 500);
  light = new Light();
  puddle = new Puddle(width / 2, 420, 40, 8, 240, light, addLamp); // 가로 반지름 40 → 최대 240
  ps = new ParticleSystem(360);
  setFlow(3);
}

function draw() {
  drawNight();

  // 처음엔 비가 오지 않음 — 누르고 있는 동안만 물방울이 떨어짐
  if (mouseIsPressed) ps.drip(mouseX, mouseY);

  // 꺼진 가로등 정리
  lamps = lamps.filter((l) => !l.isGone());

  puddle.update();
  puddle.show();
  puddle.clip(() => {
    for (let l of lamps) l.show();
    puddle.showRipples();
    light.show();
  });
  ps.run([puddle, ...lamps]);

  noStroke();
  fill(255, 120);
  text("누르기: 물방울 | 휠: 양 " + ps.flow + " | 가로등 " + lamps.length, 10, 20);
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

// 웅덩이에 방울이 떨어진 자리 → 가까운 가로등이 있으면 밝히고, 없으면 새로 만듦
function addLamp(x, y) {
  let near = lamps.find((l) => !l.fading && abs(l.pos.x - x) < MERGE_X && abs(l.pos.y - y) < MERGE_Y);
  if (near) {
    near.brighten();
    return;
  }
  lamps.push(new Lamp(x, y, light));

  let alive = lamps.filter((l) => !l.fading);
  if (alive.length > MAX_LAMPS) {
    let oldest = alive.reduce((a, b) => (a.lastHit < b.lastHit ? a : b));
    oldest.fading = true;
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
