// 짧은 소리를 내는 클래스 (Web Audio)
class Sound {
  constructor() {
    this.ctx = null;
    this.last = {};   // 소리 종류별 마지막 재생 시간
    this.volume = 1;  // 0~1, 물의 양에 따라 World가 정해줌
  }

  // 브라우저 정책상 클릭이 있어야 소리를 켤 수 있음
  start() {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  // name: 소리 종류 (종류별로 30ms에 한 번만)
  play(name, freq, type, maxVol) {
    if (!this.ctx) return;
    let now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -1) < 0.03) return;
    this.last[name] = now;

    let osc = this.ctx.createOscillator();
    let gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(maxVol * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }
}
