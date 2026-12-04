/**
 * ============================================================================
 * GALAGA - 萌系结算面板与朋友圈战报海报生成模块 (ES Module)
 * ============================================================================
 */
import { drawCuteCharacter, drawStarShape } from './renderer.js';

export class ShareResultModal {
    constructor(onRestart) {
        this.onRestart = onRestart;
        this.posterDataUrl = '';
        this.modal = document.getElementById('galaga-result-modal');
        this.imgEl = document.getElementById('galaga-poster-img');
        this.bindEvents();
    }

    bindEvents() {
        document.getElementById('btn-galaga-restart')?.addEventListener('click', () => {
            this.hide();
            if (typeof this.onRestart === 'function') this.onRestart();
        });

        document.getElementById('btn-galaga-save')?.addEventListener('click', () => {
            this.saveOrSharePoster();
        });
    }

    /**
     * 战机全部阵亡时调用
     */
    show({ gameCanvas, score, highScore, stage, kills, isNewRecord }) {
        // 填充面板数值
        document.getElementById('res-final-score').textContent = score.toLocaleString();
        document.getElementById('res-high-score').textContent = highScore.toLocaleString();
        document.getElementById('res-stage').textContent = `STAGE ${stage}`;
        document.getElementById('res-kills').textContent = `${kills} 只`;

        const badgeEl = document.getElementById('res-record-badge');
        if (badgeEl) {
            badgeEl.style.display = isNewRecord ? 'inline-block' : 'none';
        }

        // 离屏合成战报图
        this.posterDataUrl = this.buildCutePoster({
            gameCanvas,
            score,
            highScore,
            stage,
            kills,
            isNewRecord
        });
        if (this.imgEl) {
            this.imgEl.src = this.posterDataUrl;
        }

        this.modal?.classList.remove('hidden');
    }

    hide() {
        this.modal?.classList.add('hidden');
    }

    isVisible() {
        return this.modal && !this.modal.classList.contains('hidden');
    }

    /**
     * 绘制萌系街机风朋友圈战报海报 (600 x 840)
     */
    buildCutePoster({ gameCanvas, score, highScore, stage, kills, isNewRecord }) {
        const poster = document.createElement('canvas');
        const ctx = poster.getContext('2d');
        const W = 600;
        const H = 840;
        poster.width = W;
        poster.height = H;

        // 1. 深邃萌系星空背景渐变（与游戏内一致）
        const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, '#00026c');
        bgGrad.addColorStop(0.55, '#121374');
        bgGrad.addColorStop(1, '#232568');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // 装饰星星
        const decoStars = [
            { x: 55, y: 55, r: 9, c: '#FFD12E' },
            { x: 545, y: 65, r: 10, c: '#FF6B8B' },
            { x: 48, y: 530, r: 8, c: '#54B4F8' },
            { x: 552, y: 520, r: 9, c: '#26DE81' },
            { x: 80, y: 745, r: 7, c: '#C084FC' },
            { x: 520, y: 750, r: 8, c: '#FFD12E' }
        ];
        decoStars.forEach(s => drawStarShape(ctx, s.x, s.y, s.r, s.r * 0.44, s.c));

        // 2. 街机霓虹双层边框
        ctx.strokeStyle = '#54B4F8';
        ctx.lineWidth = 5;
        ctx.strokeRect(16, 16, W - 32, H - 32);

        ctx.strokeStyle = '#FF6B8B';
        ctx.lineWidth = 2;
        ctx.strokeRect(24, 24, W - 48, H - 48);

        // 3. 顶部游戏标题 + Q版角色吉祥物
        ctx.textAlign = 'center';
        ctx.font = 'bold 34px "Press Start 2P", monospace, sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#FFFFFF';
        ctx.strokeText('GALAGA', W / 2, 76);
        ctx.fillStyle = '#2563EB';
        ctx.fillText('GALAGA', W / 2, 76);

        ctx.font = 'bold 20px sans-serif';
        ctx.fillStyle = '#FFD12E';
        ctx.fillText('★ 萌系大蜜蜂 · 作战战报 ★', W / 2, 112);

        // 标题两侧画上 Q 版小蜜蜂和战机
        drawCuteCharacter(ctx, 'player', 92, 82, 1.35, -0.2, 0);
        drawCuteCharacter(ctx, 'bossGreen', 508, 82, 1.35, 0.2, 0);

        // 4. 游戏阵亡瞬间截图框
        const shotX = 48;
        const shotY = 136;
        const shotW = W - 96; // 504
        const shotH = 380;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(shotX, shotY, shotW, shotH, 16);
        ctx.clip();

        // 保持 480:640 比例居中裁剪绘制游戏画面
        const scale = Math.max(shotW / gameCanvas.width, shotH / gameCanvas.height);
        const drawW = gameCanvas.width * scale;
        const drawH = gameCanvas.height * scale;
        const offsetX = shotX + (shotW - drawW) / 2;
        const offsetY = shotY + (shotH - drawH) / 2;
        ctx.drawImage(gameCanvas, offsetX, offsetY, drawW, drawH);

        // 截图底部渐变暗角
        const shade = ctx.createLinearGradient(0, shotY + shotH - 70, 0, shotY + shotH);
        shade.addColorStop(0, 'rgba(0,0,0,0)');
        shade.addColorStop(1, 'rgba(8, 12, 42, 0.85)');
        ctx.fillStyle = shade;
        ctx.fillRect(shotX, shotY, shotW, shotH);
        ctx.restore();

        // 截图框描边
        ctx.strokeStyle = '#9CEBFF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(shotX, shotY, shotW, shotH, 16);
        ctx.stroke();

        // 如果破纪录，盖一个金色印章
        if (isNewRecord) {
            ctx.save();
            ctx.translate(W - 115, shotY + 34);
            ctx.rotate(0.14);
            ctx.fillStyle = '#FF4D79';
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(-68, -18, 136, 36, 8);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FFE66D';
            ctx.font = 'bold 16px sans-serif';
            ctx.fillText('NEW RECORD!', 0, 6);
            ctx.restore();
        }

        // 5. 战绩数据展示区
        ctx.fillStyle = '#9CEBFF';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('FINAL SCORE / 最终得分', W / 2, 560);

        // 得分大字带描边
        ctx.font = 'bold 54px "Press Start 2P", monospace, sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#1E293B';
        ctx.strokeText(score.toLocaleString(), W / 2, 622);
        ctx.fillStyle = '#FFD12E';
        ctx.fillText(score.toLocaleString(), W / 2, 622);

        // 三个小指标卡片
        const items = [
            { label: '到达关卡', val: `STAGE ${stage}`, icon: 'butterfly' },
            { label: '击毁敌虫', val: `${kills} 只`, icon: 'bee' },
            { label: '历史最高', val: highScore.toLocaleString(), icon: 'bossBlue' }
        ];

        const cardW = 160;
        const cardH = 84;
        const startX = 48;
        const gap = 12;
        const cardY = 648;

        items.forEach((item, idx) => {
            const cx = startX + idx * (cardW + gap);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
            ctx.strokeStyle = 'rgba(156, 235, 255, 0.45)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(cx, cardY, cardW, cardH, 12);
            ctx.fill();
            ctx.stroke();

            // 卡片右上角小图标
            drawCuteCharacter(ctx, item.icon, cx + cardW - 22, cardY + 22, 0.72, 0, 0);

            ctx.textAlign = 'left';
            ctx.fillStyle = '#CBD5E1';
            ctx.font = '14px sans-serif';
            ctx.fillText(item.label, cx + 14, cardY + 30);

            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 20px monospace, sans-serif';
            ctx.fillText(item.val, cx + 14, cardY + 62);
        });

        // 6. 底部朋友圈召唤栏
        ctx.fillStyle = 'rgba(255, 107, 139, 0.22)';
        ctx.beginPath();
        ctx.roundRect(48, 750, W - 96, 54, 12);
        ctx.fill();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFE66D';
        ctx.font = 'bold 19px sans-serif';
        ctx.fillText('🐝 萌系大蜜蜂出击！不服来挑战我的最高分 🚀', W / 2, 784);

        return poster.toDataURL('image/png');
    }

    async saveOrSharePoster() {
        if (!this.posterDataUrl) return;

        // 手机现代浏览器优先调用原生分享面板（可直接选微信/朋友圈）
        try {
            const res = await fetch(this.posterDataUrl);
            const blob = await res.blob();
            const file = new File([blob], `GALAGA_战报_${Date.now()}.png`, { type: 'image/png' });

            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: 'GALAGA 萌系大蜜蜂战报',
                    text: '我在《萌系大蜜蜂》打出了新战绩，快来挑战！',
                    files: [file]
                });
                return;
            }
        } catch (err) {
            // 取消分享或不支持时自动降级为下载
        }

        // 桌面端/不支持分享 API 时直接下载图片
        const a = document.createElement('a');
        a.download = `GALAGA_萌系大蜜蜂战报_${Date.now()}.png`;
        a.href = this.posterDataUrl;
        a.click();
    }
}