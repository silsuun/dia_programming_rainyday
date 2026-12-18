// 비의 방향들 (옆으로 가는 속도, -: 왼쪽 / +: 오른쪽) — 방향마다 한 겹의 비가 되어 겹쳐 내림
const RAIN_DIRECTIONS = [-0.8, 0, 0.8];
const BASE_RAIN = 0.3; // 항상 내리는 비의 양 (1당 방향마다 1초에 약 4방울)

// 빗방울(Particle)들을 만들고, 움직이고, 지우는 파티클 시스템
class ParticleSystem {
  constructor(groundTop) {
    this.particles = [];
    this.flow = 3;            // 마우스로 더하는 비의 세기 (1~10)
    this.groundTop = groundTop; // 빗방울이 떨어질 수 있는 가장 먼(위쪽) 땅의 높이
  }

  setFlow(n) {
    this.flow = constrain(n, 1, 10);
  }

  // 항상 내리는 비: 하늘 전체에서 여러 방향의 비가 겹쳐 내림 (매 프레임 호출)
  // 비스듬한 비도 화면 끝까지 고르게 닿도록 화면 양옆 밖에서도 내림
  rain() {
    for (let vx of RAIN_DIRECTIONS) {
      if (random() < BASE_RAIN * 4 / 60) this.addDrop(random(-150, width + 150), -10, vx);
    }
  }

  // 마우스로 더하는 비: (x, y) 둘레에서 위에서 아래로 곧게 내림 (매 프레임 호출, 양 1당 1초에 약 4방울)
  drip(x, y) {
    if (random() < this.flow * 4 / 60) this.addDrop(x, y, 0);
  }

  // 가는 방향의 반대쪽에서 출발 → 떨어지는 도중에 다른 방향의 비와 엇갈림
  // 땅 위를 누르면 바로 그 자리에 떨어짐
  addDrop(x, y, vx) {
    if (y >= this.groundTop) {
      this.particles.push(new Particle(x + random(-3, 3), y, 0, random(1, 2), y + 2));
      return;
    }
    let startX = x - vx * 25 + random(-40, 40);
    let ground = random(this.groundTop, height - 5);
    this.particles.push(new Particle(startX, y, vx + random(-0.1, 0.1), random(1, 2), ground));
  }

  // 이동 → 물체들과 상호작용 → 수명이 다하면 삭제 → 그리기
  run(interactors) {
    stroke(180, 200, 235, 150);
    strokeWeight(1.2);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      let p = this.particles[i];
      p.update();
      for (let it of interactors) it.interact(p);
      if (p.isDead()) this.particles.splice(i, 1);
      else p.show();
    }
    noStroke();
  }
}
