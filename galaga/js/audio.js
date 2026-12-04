/**
 * ============================================================================
 * GALAGA - Web Audio API 8-Bit 音效合成器模块
 * ============================================================================
 */

export class RetroAudio {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.beamOsc = null;
        this.beamGain = null;
        this.beamLfo = null;
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.muted) this.stopTractorBeam();
        return !this.muted;
    }

    playTone(freq, type, duration, startTime = 0, vol = 0.15, slideTo = null) {
        if (this.muted) return;
        this.init();
        const now = this.ctx.currentTime + startTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) {
            osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
        }

        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + duration);
    }

    playNoise(duration, vol = 0.25) {
        if (this.muted) return;
        this.init();
        const now = this.ctx.currentTime;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(900, now);
        filter.frequency.exponentialRampToValueAtTime(120, now + duration);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start(now);
        noise.stop(now + duration);
    }

    shoot() {
        this.playTone(1150, 'square', 0.11, 0, 0.12, 240);
    }

    dive() {
        this.playTone(620, 'triangle', 0.35, 0, 0.1, 190);
    }

    bossHit() {
        this.playTone(300, 'square', 0.08, 0, 0.15, 520);
        this.playTone(520, 'square', 0.08, 0.08, 0.15, 260);
    }

    enemyExplode() {
        this.playNoise(0.22, 0.22);
        this.playTone(160, 'sawtooth', 0.2, 0, 0.14, 45);
    }

    playerExplode() {
        this.playNoise(0.65, 0.35);
        this.playTone(140, 'sawtooth', 0.6, 0, 0.22, 32);
    }

    startTractorBeam() {
        if (this.muted || this.beamOsc) return;
        this.init();
        const now = this.ctx.currentTime;
        this.beamOsc = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        this.beamGain = this.ctx.createGain();

        this.beamOsc.type = 'triangle';
        this.beamOsc.frequency.setValueAtTime(340, now);

        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(14, now);
        lfoGain.gain.setValueAtTime(95, now);

        lfo.connect(lfoGain);
        lfoGain.connect(this.beamOsc.frequency);

        this.beamGain.gain.setValueAtTime(0.14, now);

        this.beamOsc.connect(this.beamGain);
        this.beamGain.connect(this.ctx.destination);

        this.beamOsc.start(now);
        lfo.start(now);
        this.beamLfo = lfo;
    }

    stopTractorBeam() {
        if (this.beamOsc) {
            try {
                this.beamOsc.stop();
                this.beamLfo.stop();
            } catch (e) {}
            this.beamOsc = null;
            this.beamLfo = null;
        }
    }

    captured() {
        this.stopTractorBeam();
        const notes = [523, 493, 466, 440, 392, 349, 311, 261];
        notes.forEach((f, i) => {
            this.playTone(f, 'square', 0.08, i * 0.075, 0.15);
        });
    }

    rescueMerge() {
        const melody = [
            { f: 523.25, t: 0.00, d: 0.10 },
            { f: 659.25, t: 0.10, d: 0.10 },
            { f: 783.99, t: 0.20, d: 0.10 },
            { f: 1046.5, t: 0.30, d: 0.22 },
            { f: 783.99, t: 0.54, d: 0.10 },
            { f: 1046.5, t: 0.66, d: 0.32 }
        ];
        melody.forEach(n => this.playTone(n.f, 'square', n.d, n.t, 0.16));
    }

    playStartTheme() {
        const notes = [
            { f: 523.25, t: 0.00, d: 0.11 },
            { f: 493.88, t: 0.13, d: 0.11 },
            { f: 523.25, t: 0.26, d: 0.11 },
            { f: 659.25, t: 0.39, d: 0.11 },
            { f: 587.33, t: 0.52, d: 0.11 },
            { f: 523.25, t: 0.65, d: 0.11 },
            { f: 493.88, t: 0.78, d: 0.11 },
            { f: 523.25, t: 0.91, d: 0.11 },
            { f: 783.99, t: 1.04, d: 0.22 },
            { f: 659.25, t: 1.30, d: 0.11 },
            { f: 587.33, t: 1.43, d: 0.11 },
            { f: 523.25, t: 1.56, d: 0.28 }
        ];
        notes.forEach(n => this.playTone(n.f, 'square', n.d, n.t, 0.14));
    }

    stageClear() {
        const notes = [440, 554, 659, 880, 659, 880];
        notes.forEach((f, i) => {
            this.playTone(f, 'triangle', i === 5 ? 0.3 : 0.1, i * 0.11, 0.16);
        });
    }

    extraLife() {
        const notes = [659, 784, 1318, 1046, 1174, 1568];
        notes.forEach((f, i) => {
            this.playTone(f, 'square', 0.09, i * 0.09, 0.15);
        });
    }
}