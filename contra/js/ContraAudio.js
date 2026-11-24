// 独立音效模块
export class ContraAudio {
    constructor() {
        this.ctx = null;
        this.enabled = true;
    }

    init() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    playShoot(weaponCode) {
        if (!this.enabled || !this.ctx) return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            if (weaponCode === 'S') {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(520, now);
                osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);
                gain.gain.setValueAtTime(0.16, now);
            } else if (weaponCode === 'L') {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(1650, now);
                osc.frequency.exponentialRampToValueAtTime(240, now + 0.17);
                gain.gain.setValueAtTime(0.15, now);
            } else if (weaponCode === 'F') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(340, now);
                osc.frequency.exponentialRampToValueAtTime(620, now + 0.06);
                osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
                gain.gain.setValueAtTime(0.18, now);
            } else {
                osc.type = 'square';
                osc.frequency.setValueAtTime(weaponCode === 'M' ? 880 : 720, now);
                osc.frequency.exponentialRampToValueAtTime(160, now + 0.08);
                gain.gain.setValueAtTime(0.12, now);
            }
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.19);
        } catch (e) {}
    }

    playExplosion(big = false) {
        if (!this.enabled || !this.ctx) return;
        try {
            const dur = big ? 0.55 : 0.22;
            const now = this.ctx.currentTime;
            const len = Math.floor(this.ctx.sampleRate * dur);
            const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
            }
            const src = this.ctx.createBufferSource();
            src.buffer = buf;

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(big ? 650 : 950, now);
            filter.frequency.exponentialRampToValueAtTime(70, now + dur);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(big ? 0.3 : 0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

            src.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            src.start(now);
        } catch (e) {}
    }

    playPowerup() {
        if (!this.enabled || !this.ctx) return;
        try {
            const notes = [523.25, 659.25, 783.99, 1046.5];
            const now = this.ctx.currentTime;
            notes.forEach((f, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(f, now + idx * 0.055);
                gain.gain.setValueAtTime(0.12, now + idx * 0.055);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.08);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + idx * 0.055);
                osc.stop(now + idx * 0.055 + 0.09);
            });
        } catch (e) {}
    }

    playJump() {
        if (!this.enabled || !this.ctx) return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(180, now);
            osc.frequency.exponentialRampToValueAtTime(420, now + 0.11);
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.13);
        } catch (e) {}
    }
}
