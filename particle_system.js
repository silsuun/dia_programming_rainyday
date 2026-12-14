// 빗방울(Particle)들을 만들고, 움직이고, 지우는 파티클 시스템
class ParticleSystem {
  constructor(groundTop) {
    this.particles = [];
    this.flow = 3;            // 빗줄기 세기 (1~10)
    this.groundTop = groundTop; // 빗방울이 떨어질 수 있는 가장 먼(위쪽) 땅의 높이
  }

  setFlow(n) {
    this.flow = constrain(n, 1, 10);
  }

  // (x, y)에서 물방울 떨어뜨리기 (매 프레임 호출, 양 1당 1초에 약 4방울)
  // 땅 위를 누르면 바로 그 자리에 떨어짐
  drip(x, y) {
    if (random() >= this.flow * 4 / 60) return;
    let ground = y >= this.groundTop ? y + 2 : random(this.groundTop, height - 5);
    this.particles.push(new Particle(x + random(-3, 3), y, 0, random(1, 2), ground));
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
