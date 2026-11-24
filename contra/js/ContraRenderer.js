// 独立绘制模块：只负责 Canvas 渲染，不处理游戏逻辑
import { W, H, TILE, ROWS, WEAPONS } from "./Config.js";
export class ContraRenderer {
    constructor(game) {
        this.game = game;
    }

    drawBoss(ctx, bs) {
        const game = this.game;
        const bx = bs.x - game.cameraX;
        if (bx < -260 || bx > W + 160) return;

        // 随等级进化的装甲配色方案
        const armorColors = ['#334155', '#3b4252', '#312e81', '#4c1d95', '#7f1d1d'];
        const trimColors  = ['#94a3b8', '#38bdf8', '#a855f7', '#f59e0b', '#ef4444'];
        const baseArmor = armorColors[(bs.tier - 1) % armorColors.length];
        const trimColor = trimColors[(bs.tier - 1) % trimColors.length];

        const bodyX = bx + 24;
        const bodyW = bs.width - 24;

        // 1. 主装甲墙体
        ctx.fillStyle = bs.flashTimer > 0 ? '#ffffff' : baseArmor;
        ctx.fillRect(bodyX, bs.y, bodyW, bs.height);
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 4;
        ctx.strokeRect(bodyX, bs.y, bodyW, bs.height);

        // 2. 内部结构细节（随 Boss 等级逐级丰富）
        // 基础分舱隔板与铆钉
        const bays = bs.tier + 2;
        const bayH = bs.height / bays;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        for (let i = 1; i < bays; i++) {
            const ly = bs.y + i * bayH;
            ctx.beginPath();
            ctx.moveTo(bodyX + 4, ly);
            ctx.lineTo(bodyX + bodyW - 4, ly);
            ctx.stroke();

            // 铆钉阵列
            ctx.fillStyle = '#cbd5e1';
            for (let rx = bodyX + 10; rx < bodyX + bodyW - 8; rx += 18) {
                ctx.fillRect(rx, ly - 5, 3, 3);
                ctx.fillRect(rx, ly + 3, 3, 3);
            }
        }

        // 等级 >= 2: 散热格栅百叶窗
        if (bs.tier >= 2) {
            ctx.fillStyle = '#0f172a';
            const ventX = bodyX + bodyW - 38;
            for (let vy = bs.y + 24; vy < bs.y + bs.height - 30; vy += 46) {
                ctx.fillRect(ventX, vy, 26, 28);
                ctx.fillStyle = trimColor;
                for (let sl = 0; sl < 4; sl++) {
                    ctx.fillRect(ventX + 3, vy + 4 + sl * 6, 20, 2);
                }
                ctx.fillStyle = '#0f172a';
            }
        }

        // 等级 >= 3: 垂直能量导管与脉冲流光
        if (bs.tier >= 3) {
            const pipeX = bodyX + 36;
            ctx.fillStyle = '#090d16';
            ctx.fillRect(pipeX, bs.y + 12, 12, bs.height - 24);
            const flowY = bs.y + 16 + ((performance.now() * 0.14) % (bs.height - 44));
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(pipeX + 2, flowY, 8, 16);
        }

        // 等级 >= 4: 顶部重型雷达与警示信标
        if (bs.tier >= 4) {
            ctx.fillStyle = '#475569';
            ctx.fillRect(bodyX + 18, bs.y - 22, 16, 22);
            const blink = Math.floor(performance.now() / 180) % 2 === 0;
            ctx.fillStyle = blink ? '#ef4444' : '#7f1d1d';
            ctx.beginPath();
            ctx.arc(bodyX + 26, bs.y - 26, 7, 0, Math.PI * 2);
            ctx.fill();
        }

        // 等级 >= 5: 中央反应炉视窗与高压电弧
        if (bs.tier >= 5) {
            const reactX = bodyX + bodyW * 0.52;
            const reactY = bs.y + bs.height * 0.45;
            ctx.fillStyle = '#020617';
            ctx.beginPath();
            ctx.arc(reactX, reactY, 26, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(reactX, reactY, 13 + Math.sin(performance.now() * 0.02) * 3, 0, Math.PI * 2);
            ctx.fill();
        }

        // 3. 渲染多座外挂自动炮台
        for (const tur of bs.turrets) {
            const tx = bx + tur.relX;
            const ty = bs.y + tur.relY;
            if (tur.hp > 0) {
                ctx.fillStyle = '#475569';
                ctx.fillRect(tx - 16, ty - 11, 44, 22);
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 2;
                ctx.strokeRect(tx - 16, ty - 11, 44, 22);

                ctx.fillStyle = tur.spread ? '#f97316' : '#ef4444';
                ctx.fillRect(tx - 18, ty - 7, 8, 14);
            } else {
                // 炮台损毁焦黑残骸
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(tx + 4, ty - 8, 22, 16);
            }
        }

        // 4. 渲染多个前沿脉冲核心弱点
        for (const core of bs.cores) {
            const cx = bx + core.relX;
            const cy = bs.y + core.relY;
            if (core.hp > 0) {
                const pulse = core.radius + Math.sin(performance.now() * 0.016 + cy) * 4;
                ctx.beginPath();
                ctx.arc(cx, cy, pulse, 0, Math.PI * 2);
                ctx.fillStyle = '#ef4444';
                ctx.fill();
                ctx.strokeStyle = '#fef08a';
                ctx.lineWidth = 4;
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(cx - 5, cy - 5, pulse * 0.32, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
            } else {
                // 已击毁的弱点凹坑
                ctx.beginPath();
                ctx.arc(cx + 8, cy, core.radius * 0.75, 0, Math.PI * 2);
                ctx.fillStyle = '#090d16';
                ctx.fill();
            }
        }

        // 5. Boss 型号铭牌与总血条
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx + 10, bs.y - 46, 130, 12);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(bx + 10, bs.y - 46, 130 * Math.max(0, bs.coreHp / bs.maxCoreHp), 12);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx + 10, bs.y - 46, 130, 12);

        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`LV.${bs.tier} ${bs.title}`, bx + 10, bs.y - 52);
    }

    render() {
        const game = this.game;
        const ctx = game.ctx;
        ctx.save();

        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#04091a');
        sky.addColorStop(0.65, '#0b1d3a');
        sky.addColorStop(1, '#092426');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = '#07142b';
        for (let i = 0; i < 12; i++) {
            const mx = ((i * 260 - game.cameraX * 0.25) % (W + 300)) - 150;
            ctx.beginPath();
            ctx.moveTo(mx, H);
            ctx.lineTo(mx + 140, 340 + (i % 3) * 55);
            ctx.lineTo(mx + 290, H);
            ctx.closePath();
            ctx.fill();
        }

        const startCol = Math.max(0, Math.floor(game.cameraX / TILE));
        const endCol = Math.min(game.level.cols - 1, Math.ceil((game.cameraX + W) / TILE));

        for (let r = 0; r < ROWS; r++) {
            for (let c = startCol; c <= endCol; c++) {
                const t = game.level.grid[r][c];
                if (t === 0) continue;
                const sx = Math.floor(c * TILE - game.cameraX);
                const sy = r * TILE;

                if (t === 1) {
                    ctx.fillStyle = '#3f6212';
                    ctx.fillRect(sx, sy, TILE, TILE);
                    ctx.fillStyle = '#65a30d';
                    ctx.fillRect(sx, sy, TILE, 7);
                    ctx.strokeStyle = '#1a2e05';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
                } else if (t === 2) {
                    ctx.fillStyle = '#b45309';
                    ctx.fillRect(sx, sy, TILE, 14);
                    ctx.fillStyle = '#facc15';
                    ctx.fillRect(sx, sy, TILE, 4);
                } else if (t === 3) {
                    const wave = Math.sin(performance.now() * 0.006 + c) * 3;
                    ctx.fillStyle = 'rgba(2, 132, 199, 0.75)';
                    ctx.fillRect(sx, sy + 6 + wave, TILE, TILE - 6 - wave);
                    ctx.fillStyle = '#7dd3fc';
                    ctx.fillRect(sx, sy + 6 + wave, TILE, 3);
                }
            }
        }

        // 1. 渲染 5 座渐进强化防御墙 Boss
        for (const bs of game.bosses) {
            if (bs.alive) {
                this.drawBoss(ctx, bs);
            }
        }

        // 2. 武器胶囊
        for (const cap of game.capsules) {
            if (!cap.active) continue;
            const cx = cap.x - game.cameraX;
            if (cx < -50 || cx > W + 50) continue;

            ctx.save();
            ctx.translate(cx, cap.y);
            ctx.fillStyle = cap.weapon === 'F' ? '#ea580c' : '#dc2626';
            ctx.beginPath();
            ctx.ellipse(0, 0, 22, 14, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2.5;
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 15px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(cap.weapon, 0, 6);
            ctx.restore();
        }

        // 3. 敌兵、狙击手与旋转炮台
        for (const en of game.enemies) {
            if (!en.alive) continue;
            const ex = en.x - game.cameraX;
            if (ex < -60 || ex > W + 60) continue;
            this.drawEnemySprite(ctx, en, ex);
        }

        // 4. 主角动画与枪口火光
        const p = game.player;
        const blink = p.invulnTimer > 0 && Math.floor(performance.now() / 70) % 2 === 0;
        if (!blink) {
            const px = p.x - game.cameraX;
            this.drawPlayerSprite(ctx, p, px);
        }

        if (p.muzzleFlashTimer > 0) {
            this.drawMuzzleFlash(ctx, p.muzzleX - game.cameraX, p.muzzleY, p.muzzleAngle);
        }

        // 5. 玩家子弹渲染（含激光 L 与螺旋火球 F）
        for (const b of game.playerBullets) {
            const bx = b.x - game.cameraX;
            if (b.type === 'L') {
                ctx.save();
                ctx.translate(bx, b.y);
                ctx.rotate(b.angle);

                ctx.shadowColor = '#f43f5e';
                ctx.shadowBlur = 16;
                ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
                ctx.fillRect(-52, -8, 104, 16);

                ctx.fillStyle = '#fb7185';
                ctx.fillRect(-46, -4, 92, 8);

                ctx.fillStyle = '#ffffff';
                ctx.fillRect(-42, -1.8, 84, 3.6);
                ctx.restore();
            } else if (b.type === 'F') {
                ctx.save();
                ctx.translate(bx, b.y);
                ctx.rotate(b.spiralPhase * 0.5);

                // 外层烈焰光晕
                ctx.fillStyle = 'rgba(234, 88, 12, 0.45)';
                ctx.beginPath();
                ctx.arc(0, 0, b.radius + 5, 0, Math.PI * 2);
                ctx.fill();

                // 中层橙红火球
                ctx.fillStyle = '#f97316';
                ctx.beginPath();
                ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
                ctx.fill();

                // 内部炽热旋转核心
                ctx.fillStyle = '#fef08a';
                ctx.fillRect(-5, -5, 10, 10);
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            } else {
                ctx.fillStyle = b.color;
                ctx.beginPath();
                ctx.arc(bx, b.y, b.radius, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 6. 敌方子弹
        for (const b of game.enemyBullets) {
            ctx.fillStyle = '#ff4d6d';
            ctx.beginPath();
            ctx.arc(b.x - game.cameraX, b.y, b.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(b.x - game.cameraX, b.y, b.radius * 0.45, 0, Math.PI * 2);
            ctx.fill();
        }

        // 7. 爆炸粒子
        for (const pt of game.particles) {
            ctx.fillStyle = pt.color;
            ctx.fillRect(pt.x - game.cameraX - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        }

        // 8. 通关 / 阵亡提示
        if (game.stageClear || game.gameOver) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
            ctx.fillRect(260, 290, 680, 210);
            ctx.strokeStyle = game.stageClear ? '#4ade80' : '#ef4444';
            ctx.lineWidth = 4;
            ctx.strokeRect(260, 290, 680, 210);

            ctx.textAlign = 'center';
            ctx.fillStyle = game.stageClear ? '#4ade80' : '#ef4444';
            ctx.font = '32px "Press Start 2P", monospace';
            ctx.fillText(game.stageClear ? 'STAGE CLEAR!' : 'GAME OVER', W / 2, 370);

            ctx.fillStyle = '#ffffff';
            ctx.font = '15px "Press Start 2P", monospace';
            ctx.fillText(`FINAL SCORE: ${game.score}`, W / 2, 420);
            ctx.fillStyle = '#fbbf24';
            ctx.fillText('PRESS [R] OR [SPACE] TO PLAY AGAIN', W / 2, 465);
        }

        // 9. 顶部 HUD（增加当前推进列数与 Boss 击破进度）
        ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
        ctx.fillRect(0, 0, W, 46);

        ctx.font = '13px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ef4444';
        ctx.fillText(`1UP:${String(game.score).padStart(6, '0')}`, 20, 30);

        ctx.fillStyle = '#38bdf8';
        ctx.fillText(`LIVES:${Math.max(0, game.player.lives)}`, 255, 30);

        const curCol = Math.min(game.level.cols, Math.floor(game.player.x / TILE));
        const killedBosses = game.bosses.filter(b => !b.alive).length;
        ctx.fillStyle = '#4ade80';
        ctx.fillText(`COL:${curCol}/${game.level.cols} BOSS:${killedBosses}/${game.bosses.length}`, 735, 30);
        
        // HUD 武器栏显示等级（例如 WPN:[F] LV.3）
        ctx.fillStyle = game.player.weaponLevel >= 3 ? '#f43f5e' : '#fbbf24';
        const wInfo = WEAPONS[game.player.weapon];
        ctx.fillText(`WPN:[${wInfo.code}] LV.${game.player.weaponLevel}`, 415, 30);

        // 暂停遮罩（放在 render() 最后、ctx.restore() 之前）
        if (game.paused && !game.stageClear && !game.gameOver) {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.68)';
            ctx.fillRect(0, 46, W, H - 46);

            ctx.fillStyle = '#0f172a';
            ctx.fillRect(340, 310, 520, 170);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 4;
            ctx.strokeRect(340, 310, 520, 170);

            ctx.textAlign = 'center';
            ctx.fillStyle = '#38bdf8';
            ctx.font = '32px "Press Start 2P", monospace';
            ctx.fillText('PAUSED', W / 2, 385);

            ctx.fillStyle = '#fbbf24';
            ctx.font = '14px "Press Start 2P", monospace';
            ctx.fillText('PRESS [P] OR [ESC] TO RESUME', W / 2, 435);
        }

        

        ctx.restore();
    }

    drawMuzzleFlash(ctx, x, y, angle) {
        const game = this.game;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(18, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(6, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(4, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    drawPlayerSprite(ctx, p, px) {
        const game = this.game;
        ctx.save();

        if (p.submerged) {
            ctx.strokeStyle = '#bae6fd';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(px, p.y - 10, 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(px - 5, p.y - 4, 10, 3);
            ctx.restore();
            return;
        }

        if (p.prone) {
            const f = p.facing;
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(px - f * 30, p.y - 10, f * 10, 10);
            ctx.fillStyle = '#2563eb';
            ctx.fillRect(px - f * 24, p.y - 14, f * 26, 14);
            ctx.fillStyle = '#fdba74';
            ctx.fillRect(px + f * 2, p.y - 16, f * 16, 13);
            ctx.fillRect(px + f * 12, p.y - 25, f * 14, 12);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(px + f * 12, p.y - 25, f * 14, 4);
            ctx.fillRect(px + f * 8, p.y - 24, f * 5, 3);
            ctx.fillStyle = '#475569';
            ctx.fillRect(px + f * 16, p.y - 15, f * 26, 5);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(px + f * 34, p.y - 14, f * 10, 3);
            ctx.restore();
            return;
        }

        if (!p.onGround && !p.inWater) {
            ctx.translate(px, p.y - 32);
            ctx.rotate(p.somersaultAngle);

            ctx.fillStyle = '#2563eb';
            ctx.fillRect(-14, -6, 28, 16);
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(-14, 6, 12, 8);
            ctx.fillRect(2, 6, 12, 8);

            ctx.fillStyle = '#fdba74';
            ctx.fillRect(-12, -16, 24, 14);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(-12, -16, 24, 4);
            ctx.restore();
            return;
        }

        const f = p.facing;
        const isRunning = Math.abs(p.vx) > 0;
        const stride = isRunning ? Math.sin(p.animTimer) * 11 : 0;

        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(px - 5 - stride, p.y - 28, 9, 22);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(px - 6 - stride, p.y - 6, 11, 6);

        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(px - 4 + stride, p.y - 28, 9, 22);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(px - 5 + stride, p.y - 6, 11, 6);

        ctx.fillStyle = '#78350f';
        ctx.fillRect(px - 11, p.y - 31, 22, 4);

        ctx.fillStyle = '#fdba74';
        ctx.fillRect(px - 11, p.y - 51, 22, 20);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(px - 7, p.y - 46, 14, 2);

        ctx.fillStyle = '#fdba74';
        ctx.fillRect(px - 8, p.y - 64, 16, 13);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(px - 8, p.y - 65, 16, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(px - 9, p.y - 61, 18, 4);
        const tailWave = isRunning ? Math.sin(p.animTimer * 1.5) * 3 : 0;
        ctx.fillRect(px - f * 15, p.y - 60 + tailWave, 7, 3);

        ctx.save();
        ctx.translate(px, p.y - 42);
        const gunAngle = Math.atan2(p.aimY, p.aimX);
        ctx.rotate(gunAngle);

        ctx.fillStyle = '#fdba74';
        ctx.fillRect(0, -4, 14, 7);
        ctx.fillStyle = '#334155';
        ctx.fillRect(8, -5, 22, 7);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(22, -3, 12, 3);
        ctx.restore();

        ctx.restore();
    }

    drawEnemySprite(ctx, en, ex) {
        const game = this.game;
        ctx.save();
        if (en.type === 'turret') {
            ctx.fillStyle = '#334155';
            ctx.fillRect(ex - 25, en.y - 16, 50, 16);
            ctx.fillStyle = '#6b21a8';
            ctx.beginPath();
            ctx.arc(ex, en.y - 30, 23, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#e879f9';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.translate(ex, en.y - 30);
            ctx.rotate(en.aimAngle);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(8, -5, 24, 10);
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(0, 0, 7, 0, Math.PI * 2);
            ctx.fill();
        } else if (en.type === 'sniper') {
            ctx.fillStyle = '#15803d';
            ctx.fillRect(ex - 12, en.y - 16, 24, 16);
            ctx.fillStyle = '#ea580c';
            ctx.fillRect(ex - 10, en.y - 30, 20, 14);
            ctx.fillStyle = '#fed7aa';
            ctx.fillRect(ex - 7, en.y - 40, 14, 10);
            ctx.fillStyle = '#166534';
            ctx.fillRect(ex - 8, en.y - 42, 16, 4);

            ctx.translate(ex, en.y - 24);
            ctx.rotate(en.aimAngle);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(4, -3, 24, 5);
        } else {
            const f = en.facing;
            const stride = Math.sin(en.animTimer) * 9;
            ctx.fillStyle = '#166534';
            ctx.fillRect(ex - 4 - stride, en.y - 26, 8, 26);
            ctx.fillStyle = '#15803d';
            ctx.fillRect(ex - 4 + stride, en.y - 26, 8, 26);

            ctx.fillStyle = '#dc2626';
            ctx.fillRect(ex - 10, en.y - 48, 20, 22);
            ctx.fillStyle = '#fed7aa';
            ctx.fillRect(ex - 7, en.y - 60, 14, 12);
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(ex - 8, en.y - 61, 16, 4);

            ctx.fillStyle = '#334155';
            ctx.fillRect(ex + f * 4, en.y - 40, f * 18, 5);
        }
        ctx.restore();
    }
}
