// 물이 닿은 곳에서 잠깐 빛이 번지는 클래스 (Sound 대신 쓰는 매체)
class Light {
  constructor() {
    this.flashes = [];   // 지금 빛나고 있는 빛들
    this.last = {};      // 빛 종류별 마지막으로 켠 시간
    this.brightness = 1; // 0~1, 물의 양에 따라 sketch가 정해줌
  }

  // name: 빛 종류 (종류별로 30ms에 한 번만)
  // (x, y)에서 col 색, size 크기의 빛을 0.3초 동안 냄
  flash(name, x, y, col, size) {
    let now = millis();
    if (now - (this.last[name] ?? -1000) < 30) return;
    this.last[name] = now;
    this.flashes.push({ x, y, col: color(col), size, born: now });
  }

  // 겹칠수록 밝아지도록 ADD 블렌드로 그리기
  show() {
    let now = millis();
    blendMode(ADD);
    noStroke();
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      let f = this.flashes[i];
      let t = (now - f.born) / 300; // 0 → 1 (0.3초)
      if (t >= 1) {
        this.flashes.splice(i, 1);
        continue;
      }
      let a = (1 - t) * this.brightness * 255;
      // 바깥은 크고 흐리게, 안쪽은 작고 진하게 → 번지는 빛
      for (let k = 3; k >= 1; k--) {
        fill(red(f.col), green(f.col), blue(f.col), a / (k * 1.5));
        circle(f.x, f.y, f.size * k * (0.6 + 0.4 * t));
      }
    }
    blendMode(BLEND);
  }
}
