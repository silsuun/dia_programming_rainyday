// 비 오는 밤, 빗방울이 만드는 파동
// - 빗방울은 모여서 웅덩이가 되는 대신, 부딪힌 자리마다 파동을 일으킴
// - 빗방울의 충돌 지점이 파동의 근원이 되고, 여러 파동이 수면 위에서 겹쳐짐
// - 충돌 지점들은 서로 송수신기: 다른 충돌 지점의 파동을 받으면(RX) 다시 자기 파동으로 보냄(TX)
// - 비는 여러 방향으로 겹쳐 내리고, 처음부터 계속 내리고 있음
// - 마우스 누르기: 그 둘레에 비를 더하기 (땅을 누르면 바로 그 자리에 파동) / 마우스 휠: 더하는 양

let ps;     // 빗방울 파티클 시스템
let water;  // 파동이 퍼지는 젖은 땅
let light;  // 방울이 땅에 닿은 순간의 작은 반짝임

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
  light.show();
  ps.run([water]);

  noStroke();
  fill(255, 120);
  text("누르기: 비 더하기 | 휠: 더하는 양 " + ps.flow + " | 파동 " + water.sources.length + " | 전달 " + water.sent, 10, 20);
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

// 빗줄기 세기 → 반짝이는 빛의 밝기
function setFlow(n) {
  ps.setFlow(n);
  light.brightness = map(ps.flow, 1, 10, 0.4, 1);
}

function mouseWheel(e) {
  setFlow(ps.flow + (e.delta > 0 ? -1 : 1));
  return false;
}
