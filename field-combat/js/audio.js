// ----------------------------------------------------------------------------
    // 1. Web Audio API 复古 8-bit 合成音效与背景音乐引擎
    // ----------------------------------------------------------------------------
    export class RetroAudioEngine {
        constructor() {
            this.ctx = null;
            this.enabled = true;
            this.bgmInterval = null;
            this.bgmStep = 0;
            this.beamOsc = null;
            this.beamGain = null;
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

        toggle() {
            this.enabled = !this.enabled;
            if (!this.enabled) {
                this.stopBeam();
                this.stopBGM();
            } else {
                this.init();
                this.startBGM();
            }
            return this.enabled;
        }

        // 双联装等离子激光音效
        playLaser() {
            if (!this.enabled || !this.ctx) return;
            try {
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(880, now);
                osc.frequency.exponentialRampToValueAtTime(190, now + 0.11);

                gain.gain.setValueAtTime(0.11, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.11);
            } catch (e) {}
        }

        // 持续牵引光束磁力嗡鸣
        startBeam() {
            if (!this.enabled || !this.ctx || this.beamOsc) return;
            try {
                const now = this.ctx.currentTime;
                this.beamOsc = this.ctx.createOscillator();
                this.beamGain = this.ctx.createGain();
                this.beamOsc.type = 'triangle';
                this.beamOsc.frequency.setValueAtTime(150, now);

                // LFO 颤音模拟磁力波动
                const lfo = this.ctx.createOscillator();
                const lfoGain = this.ctx.createGain();
                lfo.frequency.value = 16;
                lfoGain.gain.value = 42;
                lfo.connect(lfoGain);
                lfoGain.connect(this.beamOsc.frequency);
                lfo.start(now);
                this.beamOsc._lfo = lfo;

                this.beamGain.gain.setValueAtTime(0.08, now);
                this.beamOsc.connect(this.beamGain);
                this.beamGain.connect(this.ctx.destination);
                this.beamOsc.start(now);
            } catch (e) {}
        }

        stopBeam() {
            if (this.beamOsc) {
                try {
                    if (this.beamOsc._lfo) this.beamOsc._lfo.stop();
                    this.beamOsc.stop();
                    this.beamOsc.disconnect();
                } catch (e) {}
                this.beamOsc = null;
                this.beamGain = null;
            }
        }

        // 成功吸入捕获音效
        playCapture() {
            if (!this.enabled || !this.ctx) return;
            try {
                const now = this.ctx.currentTime;
                const notes = [440, 554.37, 659.25, 880];
                notes.forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'square';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.045);
                    gain.gain.setValueAtTime(0.09, now + idx * 0.045);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.08);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + idx * 0.045);
                    osc.stop(now + idx * 0.045 + 0.08);
                });
            } catch (e) {}
        }

        // 空投部署友军音效
        playDeploy() {
            if (!this.enabled || !this.ctx) return;
            try {
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(620, now);
                osc.frequency.exponentialRampToValueAtTime(210, now + 0.16);
                gain.gain.setValueAtTime(0.14, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.16);
            } catch (e) {}
        }

        // 单位爆炸音效
        playExplosion(heavy = false) {
            if (!this.enabled || !this.ctx) return;
            try {
                const now = this.ctx.currentTime;
                const duration = heavy ? 0.36 : 0.18;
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
                filter.frequency.setValueAtTime(heavy ? 480 : 760, now);
                filter.frequency.exponentialRampToValueAtTime(75, now + duration);

                const gain = this.ctx.createGain();
                gain.gain.setValueAtTime(heavy ? 0.22 : 0.11, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

                noise.connect(filter);
                filter.connect(gain);
                gain.connect(this.ctx.destination);
                noise.start(now);
            } catch (e) {}
        }

        // 致敬 FC Field Combat 的经典电子进行曲循环
        startBGM(getGameState) {
            this.stopBGM();
            if (!this.enabled || !this.ctx) return;
            const melody = [
                330, 0, 330, 392, 440, 0, 392, 330,
                293.66, 0, 293.66, 349.23, 392, 0, 349.23, 293.66,
                261.63, 0, 330, 392, 523.25, 0, 493.88, 440,
                392, 440, 392, 330, 293.66, 330, 261.63, 0
            ];
            this.bgmInterval = setInterval(() => {
                const state = getGameState();
                if (!this.enabled || !this.ctx || !state || state.paused || state.status !== 'PLAYING') return;
                const freq = melody[this.bgmStep % melody.length];
                this.bgmStep++;
                if (freq > 0) {
                    try {
                        const now = this.ctx.currentTime;
                        const osc = this.ctx.createOscillator();
                        const gain = this.ctx.createGain();
                        osc.type = 'triangle';
                        osc.frequency.setValueAtTime(freq, now);
                        gain.gain.setValueAtTime(0.035, now);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
                        osc.connect(gain);
                        gain.connect(this.ctx.destination);
                        osc.start(now);
                        osc.stop(now + 0.14);
                    } catch (e) {}
                }
            }, 175);
        }

        stopBGM() {
            if (this.bgmInterval) {
                clearInterval(this.bgmInterval);
                this.bgmInterval = null;
            }
        }
    }
