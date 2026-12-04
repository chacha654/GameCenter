/**
 * ============================================================================
 * GALAGA - 街机 Q 版劲爽绘图与画面渲染模块 (ES Module)
 * 提示：在 VS Code 中打开本文件，下方的 PALETTE 色号左侧会直接显示色块，
 * 点击色块即可使用调色盘“所见即所得”修改颜色。
 * ============================================================================
 */

export const BOSS_ARM_CONFIG = {
    length: 10.2,       // 手臂长度（从肩部起点 -1.6 到末端 10.6 的总跨度，默认约 12.2）
    thickness: 5.5,     // 手臂肥瘦/粗细（默认 8.0，调大变肥，调小变瘦）
    inwardAngle: -0.25, // 朝内摆动角度
    inwardShiftX: -0.2,  // 摆动时水平内收偏移
    inwardShiftY: 1     // 摆动时垂直微调偏移
};

export const PALETTE = {
    // 浅蓝色宇宙背景渐变
    skyTop: '#00026c',
    skyMid: '#121374',
    skyBottom: '#2e307d',

    // 背景与子弹爆炸多色粒子（圆球 + 五角星混合，无爱心）
    particleColors: ['#FFFFFF', '#FFD12E', '#FF6B8B', '#54B4F8', '#26DE81', '#C084FC', '#FFB36B'],

    // 玩家战机与被俘战机
    playerBody: '#FFFFFF',
    playerWing: '#54B4F8',
    playerAccent: '#FF6B8B',
    playerCanopy: '#1E3A5F',
    playerCanopyGlow: '#9CEBFF',

    capturedBody: '#FF9BB8',
    capturedWing: '#FF5C8A',
    capturedAccent: '#FFD12E',
    capturedCanopy: '#3A1C4A',
    capturedCanopyGlow: '#FFC2D6',

    // Boss 满血(绿) / 半血(蓝)
    bossGreenBody: '#26DE81',
    bossGreenTrim: '#FED330',
    bossGreenArm: '#FFE66D',
    bossBlueBody: '#4B7BEC',
    bossBlueTrim: '#FF5E7E',
    bossBlueArm: '#9CEBFF',

    // 蝴蝶与小黄蜂
    butterflyWingOuter: '#FF4D79',
    butterflyWingInner: '#FF8FA3',
    butterflySpot: '#FFE66D',
    butterflyBody: '#FFFFFF',
    beeBody: '#FFD12E',
    beeStripe: '#4A2511',

    // 子弹（敌人子弹内部米黄色）
    playerBulletFill: '#1D9BF0',
    playerBulletStroke: '#FFFFFF',
    enemyBulletFill: '#F5E6C8',
    enemyBulletStroke: '#D93848',

    // HUD 与文字描边
    hudLabel: '#E63950',
    hudValue: '#FFFFFF',
    hudStroke: '#1E293B'
};

export function drawHeart(ctx, cx, cy, size, fillStyle, strokeStyle = null, lineWidth = 1.5) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(size / 10, size / 10);
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.bezierCurveTo(-6, -3, -10, 2, 0, 9);
    ctx.bezierCurveTo(10, 2, 6, -3, 0, 3);
    ctx.closePath();
    if (fillStyle) {
        ctx.fillStyle = fillStyle;
        ctx.fill();
    }
    if (strokeStyle) {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
    }
    ctx.restore();
}

export function drawStarShape(ctx, cx, cy, outerR, innerR, fillStyle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
}

function drawSmallBall(ctx, cx, cy, radius, fillStyle, strokeStyle = null, lineWidth = 1.4) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    if (fillStyle) {
        ctx.fillStyle = fillStyle;
        ctx.fill();
    }
    if (strokeStyle) {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
    }
    ctx.restore();
}

/**
 * 角色统一绘制入口
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} kind 'player' | 'captured' | 'bossGreen' | 'bossBlue' | 'butterfly' | 'bee'
 * @param {number} cx
 * @param {number} cy
 * @param {number} scale
 * @param {number} angle
 * @param {number} animFrame 0 或 1
 */
export function drawCuteCharacter(ctx, kind, cx, cy, scale = 1, angle = 0, animFrame = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    if (angle !== 0) ctx.rotate(angle);
    ctx.scale(scale, scale);

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (kind === 'player' || kind === 'captured') {
        const isCaptured = kind === 'captured';
        const bodyFill = isCaptured ? PALETTE.capturedBody : PALETTE.playerBody;
        const wingFill = isCaptured ? PALETTE.capturedWing : PALETTE.playerWing;
        const accentFill = isCaptured ? PALETTE.capturedAccent : PALETTE.playerAccent;
        const canopyFill = isCaptured ? PALETTE.capturedCanopy : PALETTE.playerCanopy;
        const canopyGlow = isCaptured ? PALETTE.capturedCanopyGlow : PALETTE.playerCanopyGlow;
        const outline = '#2A1D38';

        ctx.fillStyle = wingFill;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.2;

        // 左翼（固定不扇动）
        ctx.beginPath();
        ctx.ellipse(-12.5, 2, 7.5, 4.5, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 右翼（固定不扇动）
        ctx.beginPath();
        ctx.ellipse(12.5, 2, 7.5, 4.5, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 尾翼
        ctx.fillStyle = accentFill;
        ctx.beginPath();
        ctx.moveTo(-6, 10);
        ctx.lineTo(0, 14);
        ctx.lineTo(6, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 圆润机身
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        ctx.arc(0, 1, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 驾驶舱罩 + 高光
        ctx.fillStyle = canopyFill;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 1.2, 4.2, 5.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = canopyGlow;
        ctx.beginPath();
        ctx.ellipse(-1.3, -0.5, 1.4, 2.2, -0.25, 0, Math.PI * 2);
        ctx.fill();

        // 头顶徽章
        ctx.fillStyle = accentFill;
        ctx.beginPath();
        ctx.arc(0, -10.5, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else if (kind === 'bossGreen' || kind === 'bossBlue') {
        // Galaga Boss：脸部/头身改小，双手改肥并对称摆动（由 BOSS_ARM_CONFIG 控制长短肥瘦）
        const isBlue = kind === 'bossBlue';
        const bodyColor = isBlue ? PALETTE.bossBlueBody : PALETTE.bossGreenBody;
        const trimColor = isBlue ? PALETTE.bossBlueTrim : PALETTE.bossGreenTrim;
        const armColor = isBlue ? PALETTE.bossBlueArm : PALETTE.bossGreenArm;
        const outline = '#1B1128';

        const topY = -1.6;
        const bottomY = topY + BOSS_ARM_CONFIG.length;
        const halfW = BOSS_ARM_CONFIG.thickness * 0.5;
        const tipFlare = BOSS_ARM_CONFIG.thickness * 0.08;

        const inwardAngle = animFrame === 0 ? 0 : BOSS_ARM_CONFIG.inwardAngle;
        const inwardShiftX = animFrame === 0 ? 0 : BOSS_ARM_CONFIG.inwardShiftX;
        const inwardShiftY = animFrame === 0 ? 0 : BOSS_ARM_CONFIG.inwardShiftY;

        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.0;

        // 1. 左手（垂在身体左侧）
        ctx.save();
        ctx.translate(-8.0 + inwardShiftX, 2.8 + inwardShiftY);
        ctx.rotate(inwardAngle);
        ctx.fillStyle = armColor;
        ctx.beginPath();
        ctx.moveTo(-halfW * 0.85, topY);
        ctx.lineTo(-halfW - tipFlare, bottomY);
        ctx.lineTo(halfW * 0.9, bottomY);
        ctx.lineTo(halfW * 0.8, topY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 2. 右手（与左手严格对称）
        ctx.save();
        ctx.translate(8.0 - inwardShiftX, 2.8 + inwardShiftY);
        ctx.rotate(-inwardAngle);
        ctx.fillStyle = armColor;
        ctx.beginPath();
        ctx.moveTo(-halfW * 0.8, topY);
        ctx.lineTo(-halfW * 0.9, bottomY);
        ctx.lineTo(halfW + tipFlare, bottomY);
        ctx.lineTo(halfW * 0.85, topY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 3. 顶部双角（按缩小后的脸部比例微调）
        ctx.fillStyle = trimColor;
        ctx.beginPath();
        ctx.moveTo(-4.8, -4.6);
        ctx.lineTo(-8.4, -11.0);
        ctx.lineTo(-1.8, -6.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(4.8, -4.6);
        ctx.lineTo(8.4, -11.0);
        ctx.lineTo(1.8, -6.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 4. 缩小的脸部/躯干（rx: 7.6, ry: 7.6）
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.ellipse(0, 0.6, 7.6, 7.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 胸腹花纹带
        ctx.fillStyle = trimColor;
        ctx.beginPath();
        ctx.ellipse(0, 3.6, 4.8, 2.0, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 5. 缩小后的一对小圆眼睛
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.arc(-2.5, -1.6, 1.4, 0, Math.PI * 2);
        ctx.arc(2.5, -1.6, 1.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-2.9, -2.0, 0.5, 0, Math.PI * 2);
        ctx.arc(2.1, -2.0, 0.5, 0, Math.PI * 2);
        ctx.fill();
    } else if (kind === 'butterfly') {
        const wingAngle = animFrame === 0 ? 0 : 0.25;
        const outline = '#241430';

        [-1, 1].forEach(dir => {
            ctx.save();
            ctx.scale(dir, 1);
            ctx.rotate(wingAngle);

            ctx.fillStyle = PALETTE.butterflyWingOuter;
            ctx.strokeStyle = outline;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(8.5, -3.5, 7.8, 5.2, -0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = PALETTE.butterflyWingInner;
            ctx.beginPath();
            ctx.ellipse(7.2, 4.2, 5.8, 3.8, 0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = PALETTE.butterflySpot;
            ctx.beginPath();
            ctx.arc(9.5, -4.2, 1.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        ctx.fillStyle = PALETTE.butterflyBody;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0.5, 5.8, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.arc(-2.2, -1.5, 1.5, 0, Math.PI * 2);
        ctx.arc(2.2, -1.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
    } else if (kind === 'bee') {
        const wingFlap = animFrame === 0 ? -1.5 : 2.0;
        const outline = '#261810';

        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(-6.5, -6.5 + wingFlap * 0.4, 5.2, 3.0, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(6.5, -6.5 + wingFlap * 0.4, 5.2, 3.0, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = PALETTE.beeBody;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 1, 9.5, 8.0, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 1, 9.2, 7.7, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = PALETTE.beeStripe;
        ctx.fillRect(2.8, -8, 3.4, 18);
        ctx.fillRect(7.4, -8, 2.8, 18);
        ctx.restore();

        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.arc(-4.2, -0.8, 1.7, 0, Math.PI * 2);
        ctx.arc(0.4, -0.8, 1.7, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

/**
 * 渲染器类：封装完整的画布场景绘制流程
 */
export class GameRenderer {
    constructor(canvas, width = 480, height = 640) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.W = width;
        this.H = height;
    }

    drawOutlinedText(text, x, y, fillColor, strokeColor = PALETTE.hudStroke, lineWidth = 3) {
        const { ctx } = this;
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = strokeColor;
        ctx.strokeText(text, x, y);
        ctx.fillStyle = fillColor;
        ctx.fillText(text, x, y);
    }

    render(scene) {
        const { W, H, ctx } = this;
        const {
            state,
            GAME_STATE,
            globalTick,
            stars,
            enemies,
            capturedShip,
            player,
            playerBullets,
            enemyBullets,
            particles,
            floatingTexts,
            score,
            highScore,
            lives,
            stage,
            paused,
            challengeHits,
            challengeTotal,
            isChallengeStage
        } = scene;

        // 1. 宇宙渐变背景
        const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, PALETTE.skyTop);
        bgGrad.addColorStop(0.55, PALETTE.skyMid);
        bgGrad.addColorStop(1, PALETTE.skyBottom);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // 2. 背景闪烁粒子：部分小圆球 + 部分五角星，多色混合（无爱心）
        stars.forEach((s, idx) => {
            if (Math.sin((globalTick + s.blinkOffset) * 0.12) > -0.3) {
                ctx.save();
                ctx.globalAlpha = 0.78 + 0.22 * Math.sin((globalTick + s.blinkOffset) * 0.15);
                const color = PALETTE.particleColors[idx % PALETTE.particleColors.length];
                if (idx % 2 === 0) {
                    const outerR = Math.max(4.2, s.size * 0.65);
                    drawStarShape(ctx, s.x, s.y, outerR, outerR * 0.44, color);
                } else {
                    const r = Math.max(2.2, s.size * 0.36);
                    drawSmallBall(ctx, s.x, s.y, r, color);
                }
                ctx.restore();
            }
        });

        // 3. 标题界面
        if (state === GAME_STATE.TITLE) {
            this.renderTitleScreen(scene);
            return;
        }

        // 4. 绘制牵引光束
        enemies.forEach(e => {
            if (e.mode === 'TRACTOR_BEAM' && e.beamPhase === 1) {
                this.renderTractorBeam(e.x, e.y + 14, globalTick);
            }
        });

        // 5. 绘制敌方舰队
        const animFrame = Math.floor(globalTick / 16) % 2;
        enemies.forEach(e => {
            let kind;
            if (e.type === 'boss') {
                kind = e.hp >= 2 ? 'bossGreen' : 'bossBlue';
            } else if (e.type === 'butterfly') {
                kind = 'butterfly';
            } else {
                kind = 'bee';
            }
            const charScale = e.type === 'boss' ? 1.24 : 1.12;
            drawCuteCharacter(ctx, kind, e.x, e.y, charScale, e.angle, animFrame);
        });

        // 6. 绘制被俘虏的战机
        if (capturedShip) {
            drawCuteCharacter(ctx, 'captured', capturedShip.x, capturedShip.y, 1.05, capturedShip.spinAngle, animFrame);
        }

        // 7. 绘制玩家战机
        if (player.alive && !player.capturedLocked) {
            const blinkHide = player.invulnTimer > 0 && Math.floor(globalTick / 4) % 2 === 0;
            if (!blinkHide) {
                if (player.isDual) {
                    drawCuteCharacter(ctx, 'player', player.x - 17, player.y, 1.05, 0, animFrame);
                    drawCuteCharacter(ctx, 'player', player.x + 17, player.y, 1.05, 0, animFrame);
                } else {
                    drawCuteCharacter(ctx, 'player', player.x, player.y, 1.08, 0, animFrame);
                }
            }
        }

        // 8. 玩家圆形小球子弹
        playerBullets.forEach(b => {
            ctx.save();
            ctx.fillStyle = 'rgba(29, 155, 240, 0.25)';
            ctx.beginPath();
            ctx.arc(b.x, b.y, 7.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = PALETTE.playerBulletFill;
            ctx.strokeStyle = PALETTE.playerBulletStroke;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(b.x, b.y, 4.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(b.x - 1.4, b.y - 1.4, 1.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // 9. 敌机圆形小球子弹（米黄色内部填充）
        enemyBullets.forEach(eb => {
            ctx.save();
            ctx.fillStyle = PALETTE.enemyBulletFill;
            ctx.strokeStyle = PALETTE.enemyBulletStroke;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(eb.x, eb.y, 5.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(eb.x - 1.5, eb.y - 1.5, 1.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // 10. 爆炸粒子：部分五角星 + 部分小圆球，多色混合（无爱心）
        particles.forEach((p, idx) => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 20));
            const color = PALETTE.particleColors[idx % PALETTE.particleColors.length] || p.color;
            if (idx % 2 === 0) {
                const outerR = Math.max(4.8, p.size * 0.72);
                drawStarShape(ctx, p.x, p.y, outerR, outerR * 0.44, color);
            } else {
                const r = Math.max(2.6, p.size * 0.42);
                drawSmallBall(ctx, p.x, p.y, r, color, '#1E293B', 1.1);
            }
            ctx.restore();
        });

        floatingTexts.forEach(ft => {
            ctx.save();
            ctx.font = '10px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            this.drawOutlinedText(ft.text, Math.floor(ft.x), Math.floor(ft.y), ft.color, '#1E293B', 3);
            ctx.restore();
        });

        // 11. 绘制顶部 HUD 与底部生命/关卡徽章
        this.renderHUD({ globalTick, score, highScore, lives, stage });

        // 12. 绘制特殊状态横幅提示
        this.renderOverlays({
            paused,
            state,
            GAME_STATE,
            stage,
            isChallengeStage,
            challengeHits,
            challengeTotal,
            score,
            globalTick
        });
    }

    renderTractorBeam(bx, by, globalTick) {
        const { ctx, H } = this;
        const beamH = H - by - 48;
        const waveCount = 12;

        ctx.save();
        const beamGrad = ctx.createLinearGradient(bx, by, bx, by + beamH);
        beamGrad.addColorStop(0, 'rgba(30, 136, 229, 0.34)');
        beamGrad.addColorStop(0.55, 'rgba(232, 74, 95, 0.24)');
        beamGrad.addColorStop(1, 'rgba(30, 136, 229, 0.08)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(bx - 12, by);
        ctx.lineTo(bx + 12, by);
        ctx.lineTo(bx + 46, by + beamH);
        ctx.lineTo(bx - 46, by + beamH);
        ctx.closePath();
        ctx.fill();

        for (let i = 0; i < waveCount; i++) {
            const progress = ((i + (globalTick * 0.22)) % waveCount) / waveCount;
            const y = by + progress * beamH;
            const halfWidth = 11 + progress * 33;

            ctx.strokeStyle = i % 2 === 0 ? 'rgba(21, 101, 192, 0.85)' : 'rgba(232, 74, 95, 0.85)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(bx, y, halfWidth, 4.5, 0, 0, Math.PI * 2);
            ctx.stroke();

            const sideX = bx + Math.sin(globalTick * 0.15 + i * 1.7) * (halfWidth * 0.65);
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(sideX, y, 2.8, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    renderHUD({ globalTick, score, highScore, lives, stage }) {
        const { ctx, W, H } = this;
        ctx.textAlign = 'center';
        ctx.font = '12px "Press Start 2P", monospace';

        if (Math.floor(globalTick / 20) % 2 === 0) {
            this.drawOutlinedText('1UP', 76, 22, PALETTE.hudLabel, '#1E293B', 3);
        }
        this.drawOutlinedText(score.toString().padStart(2, '0'), 76, 40, PALETTE.hudValue, '#1E293B', 3);

        this.drawOutlinedText('HIGH SCORE', W / 2, 22, PALETTE.hudLabel, '#1E293B', 3);
        this.drawOutlinedText(highScore.toString(), W / 2, 40, PALETTE.hudValue, '#1E293B', 3);

        const reserveLives = Math.max(0, lives - 1);
        for (let i = 0; i < Math.min(reserveLives, 5); i++) {
            drawCuteCharacter(ctx, 'player', 26 + i * 28, H - 20, 0.68, 0, 0);
        }

        this.renderStageBadges(stage);
    }

    renderStageBadges(stage) {
        const { ctx, W, H } = this;
        let rem = stage;
        const badges = [];
        while (rem >= 10) { badges.push(10); rem -= 10; }
        while (rem >= 5) { badges.push(5); rem -= 5; }
        while (rem >= 1) { badges.push(1); rem -= 1; }

        let xCursor = W - 20;
        badges.forEach(val => {
            if (val === 10) {
                drawStarShape(ctx, xCursor - 8, H - 22, 11, 5, '#FFB703');
                xCursor -= 22;
            } else if (val === 5) {
                drawHeart(ctx, xCursor - 6, H - 27, 13, '#E84A5F', '#1E293B', 1.4);
                xCursor -= 17;
            } else {
                drawHeart(ctx, xCursor - 5, H - 25, 10, '#1D9BF0', '#1E293B', 1.2);
                xCursor -= 14;
            }
        });
    }

    renderTitleScreen(scene) {
        const { ctx, W } = this;
        const { globalTick, score, highScore, lives, stage } = scene;

        this.renderHUD({ globalTick, score, highScore, lives, stage });

        ctx.textAlign = 'center';
        ctx.font = '42px "Press Start 2P", monospace';
        this.drawOutlinedText('GALAGA', W / 2, 130, '#2563EB', '#FFFFFF', 6);

        drawStarShape(ctx, W / 2 - 125, 115, 11, 5, '#FFB703');
        drawStarShape(ctx, W / 2 + 128, 115, 11, 5, '#E84A5F');

        ctx.font = '10px "Press Start 2P", monospace';
        this.drawOutlinedText('ARCADE EDITION', W / 2, 158, '#FFD12E', '#1E293B', 3);

        const tableY = 205;
        ctx.font = '11px "Press Start 2P", monospace';
        this.drawOutlinedText('-- SCORE TABLE --', W / 2, tableY, '#1D4ED8', '#FFFFFF', 3);

        const anim = Math.floor(globalTick / 18) % 2;

        drawCuteCharacter(ctx, 'bee', 145, tableY + 34, 1.0, 0, anim);
        ctx.textAlign = 'left';
        this.drawOutlinedText('50  / 100 PTS', 185, tableY + 39, '#FFD12E', '#1E293B', 3);

        drawCuteCharacter(ctx, 'butterfly', 145, tableY + 72, 1.0, 0, anim);
        this.drawOutlinedText('80  / 160 PTS', 185, tableY + 77, '#FF6B8B', '#1E293B', 3);

        drawCuteCharacter(ctx, 'bossGreen', 145, tableY + 112, 1.16, 0, anim);
        this.drawOutlinedText('150 / 800 PTS', 185, tableY + 117, '#26DE81', '#1E293B', 3);

        drawCuteCharacter(ctx, 'player', 132, tableY + 156, 0.88, 0, anim);
        drawCuteCharacter(ctx, 'captured', 158, tableY + 156, 0.88, 0, anim);
        this.drawOutlinedText('DUAL FIGHTER!', 185, tableY + 161, '#38BDF8', '#1E293B', 3);

        ctx.textAlign = 'center';
        if (Math.floor(globalTick / 22) % 2 === 0) {
            ctx.font = '14px "Press Start 2P", monospace';
            this.drawOutlinedText('PRESS START / FIRE', W / 2, 445, '#FFFFFF', '#1E293B', 4);
        }

        ctx.font = '10px "Press Start 2P", monospace';
        this.drawOutlinedText('1 PLAYER', W / 2, 485, '#FFB703', '#1E293B', 3);
        this.drawOutlinedText('BONUS 1UP AT 20000 PTS', W / 2, 520, '#F8FAFC', '#1E293B', 3);
    }

    renderOverlays({ paused, state, GAME_STATE, stage, isChallengeStage, challengeHits, challengeTotal, score, globalTick }) {
        const { ctx, W, H } = this;
        ctx.textAlign = 'center';

        if (paused) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
            ctx.fillRect(0, 0, W, H);
            ctx.font = '20px "Press Start 2P", monospace';
            this.drawOutlinedText('PAUSED', W / 2, H / 2, '#7CE8FF', '#1E293B', 4);
            return;
        }

        if (state === GAME_STATE.STAGE_INTRO) {
            ctx.font = '16px "Press Start 2P", monospace';
            if (isChallengeStage(stage)) {
                this.drawOutlinedText('CHALLENGING STAGE', W / 2, H / 2 - 14, '#7CE8FF', '#1E293B', 4);
            } else {
                this.drawOutlinedText(`STAGE ${stage}`, W / 2, H / 2 - 14, '#7CE8FF', '#1E293B', 4);
            }
            this.drawOutlinedText('PLAYER 1 READY', W / 2, H / 2 + 22, '#FF5C8A', '#1E293B', 4);
        }

        if (state === GAME_STATE.CAPTURED_SEQ) {
            ctx.font = '15px "Press Start 2P", monospace';
            this.drawOutlinedText('FIGHTER CAPTURED!', W / 2, H / 2 - 30, '#FF5C8A', '#1E293B', 4);
        }

        if (state === GAME_STATE.STAGE_CLEAR && isChallengeStage(stage)) {
            ctx.font = '14px "Press Start 2P", monospace';
            this.drawOutlinedText(`NUMBER OF HITS: ${challengeHits}`, W / 2, H / 2 - 20, '#7CE8FF', '#1E293B', 4);
            const bonus = challengeHits === challengeTotal ? 10000 : challengeHits * 100;
            if (challengeHits === challengeTotal) {
                this.drawOutlinedText('PERFECT! SPECIAL BONUS', W / 2, H / 2 + 12, '#FFD12E', '#1E293B', 4);
            }
            this.drawOutlinedText(`BONUS: ${bonus} PTS`, W / 2, H / 2 + 44, '#FFD12E', '#1E293B', 4);
        }

        if (state === GAME_STATE.GAME_OVER) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
            ctx.fillRect(0, H / 2 - 90, W, 180);

            ctx.font = '24px "Press Start 2P", monospace';
            this.drawOutlinedText('GAME OVER', W / 2, H / 2 - 35, '#FF5C8A', '#1E293B', 4);

            ctx.font = '12px "Press Start 2P", monospace';
            this.drawOutlinedText(`FINAL SCORE: ${score}`, W / 2, H / 2 + 10, '#FFD12E', '#1E293B', 3);

            if (Math.floor(globalTick / 22) % 2 === 0) {
                this.drawOutlinedText('PRESS FIRE TO RESTART', W / 2, H / 2 + 55, '#7CE8FF', '#1E293B', 3);
            }
        }
    }
}