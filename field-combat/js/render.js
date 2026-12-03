// FIELD COMBAT: NEO - 渲染模块
// 负责 HUD、小地图和主画布的所有绘制，不处理游戏规则。
export function createRenderSystem({ getGameData }) {
    const read = getGameData;

// ----------------------------------------------------------------------------
// 9. HUD 状态刷新与雷达绘制
// ----------------------------------------------------------------------------
function updateHUD() {
    const {
        canvas, ctx, radarCanvas, radarCtx, WORLD_WIDTH, UNIT_TYPES, STAGES,
        gameState, ufo, enemyCore, units, projectiles, particles, props,
        floatingTexts, suckingAnimations, getRenderScale
    } = read();

    const hpPct = Math.max(0, Math.round((ufo.hp / ufo.maxHp) * 100));
    document.getElementById('hpBar').style.width = `${hpPct}%`;
    document.getElementById('hpText').textContent = `${Math.ceil(ufo.hp)} / ${ufo.maxHp}`;

    const enPct = Math.round((ufo.energy / ufo.maxEnergy) * 100);
    document.getElementById('energyBar').style.width = `${enPct}%`;
    document.getElementById('energyText').textContent = `${enPct}%`;

    if (enemyCore) {
        const corePct = Math.max(0, Math.round((enemyCore.hp / enemyCore.maxHp) * 100));
        document.getElementById('coreHpBar').style.width = `${corePct}%`;
        document.getElementById('coreHpText').textContent = `${corePct}%`;
    }

    document.getElementById('scoreText').textContent = String(gameState.score).padStart(6, '0');
    const allyCount = units.filter(u => u.faction === 'ALLY').length;
    document.getElementById('allyCountText').textContent = `友军: ${allyCount}`;
}

function renderRadar() {
    const {
        canvas, ctx, radarCanvas, radarCtx, WORLD_WIDTH, UNIT_TYPES, STAGES,
        gameState, ufo, enemyCore, units, projectiles, particles, props,
        floatingTexts, suckingAnimations, getRenderScale
    } = read();

    const stage = STAGES[gameState.stageIndex];
    const rw = radarCanvas.width;
    const rh = radarCanvas.height;
    radarCtx.clearRect(0, 0, rw, rh);

    radarCtx.strokeStyle = 'rgba(56, 189, 248, 0.15)';
    radarCtx.lineWidth = 1;
    radarCtx.strokeRect(1, 1, rw - 2, rh - 2);

    const scaleX = rw / WORLD_WIDTH;
    const scaleY = rh / stage.mapLength;

    if (enemyCore && enemyCore.hp > 0) {
        radarCtx.fillStyle = '#f43f5e';
        radarCtx.fillRect(enemyCore.x * scaleX - 4, enemyCore.y * scaleY - 4, 8, 8);
    }

    for (const u of units) {
        radarCtx.fillStyle = u.faction === 'ALLY' ? '#38bdf8' : '#fb923c';
        radarCtx.fillRect(u.x * scaleX - 1.5, u.y * scaleY - 1.5, 3, 3);
    }

    radarCtx.fillStyle = '#fde047';
    radarCtx.beginPath();
    radarCtx.arc(ufo.x * scaleX, ufo.y * scaleY, 3, 0, Math.PI * 2);
    radarCtx.fill();
}

// ----------------------------------------------------------------------------
// 10. 主画布渲染系统 (Render Loop)
// ----------------------------------------------------------------------------
function render() {
    const {
        canvas, ctx, radarCanvas, radarCtx, WORLD_WIDTH, UNIT_TYPES, STAGES,
        gameState, ufo, enemyCore, units, projectiles, particles, props,
        floatingTexts, suckingAnimations, getRenderScale
    } = read();

    const stage = STAGES[gameState.stageIndex];
    const scale = getRenderScale();
    const offsetX = (canvas.width - WORLD_WIDTH * scale) / 2;

    ctx.save();
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (gameState.shakeTime > 0) {
        const sx = (Math.random() - 0.5) * gameState.shakeIntensity * 2;
        const sy = (Math.random() - 0.5) * gameState.shakeIntensity * 2;
        ctx.translate(sx, sy);
    }

    ctx.translate(offsetX, -gameState.cameraY * scale);
    ctx.scale(scale, scale);

    const viewTop = gameState.cameraY;
    const viewBottom = gameState.cameraY + canvas.height / scale;

    // 1. 绘制地形底色
    ctx.fillStyle = stage.bgColor;
    ctx.fillRect(0, viewTop, WORLD_WIDTH, canvas.height / scale + 20);

    // 2. 绘制战术网格与中央补给公路
    ctx.strokeStyle = stage.gridColor;
    ctx.lineWidth = 2;
    const gridSize = 100;
    const startY = Math.floor(viewTop / gridSize) * gridSize;
    const endY = Math.ceil(viewBottom / gridSize) * gridSize;

    for (let x = 0; x <= WORLD_WIDTH; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
        ctx.stroke();
    }
    for (let y = startY; y <= endY; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WORLD_WIDTH, y);
        ctx.stroke();
    }

    // 中央战线公路
    ctx.fillStyle = stage.roadColor;
    ctx.fillRect(WORLD_WIDTH / 2 - 65, viewTop, 130, canvas.height / scale + 20);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.setLineDash([24, 24]);
    ctx.beginPath();
    ctx.moveTo(WORLD_WIDTH / 2, startY);
    ctx.lineTo(WORLD_WIDTH / 2, endY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. 绘制地形装饰物
    for (const pr of props) {
        if (pr.y < startY - 40 || pr.y > endY + 40) continue;
        if (pr.kind === 'TREE') {
            ctx.fillStyle = stage.theme === 'GRASS' ? '#14532d' : (stage.theme === 'DESERT' ? '#78350f' : '#334155');
            ctx.beginPath();
            ctx.arc(pr.x, pr.y, pr.size, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.beginPath();
            ctx.arc(pr.x, pr.y, pr.size * 0.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 4. 绘制敌军指挥核心（关卡终点目标）
    if (enemyCore) {
        drawEnemyCore(enemyCore);
    }

    // 4.5 绘制地面磁力吸附圈与主炮落点准星（位于地面图层，直观反馈命中与吸附范围）
    drawGroundAimAndCaptureZone();

    // 5. 绘制地面单位（友军蓝色/青色阵营，敌军红色/橙色阵营）
    for (const u of units) {
        if (u.y < startY - 60 || u.y > endY + 60) continue;
        drawGroundUnit(u);
    }

    // 5.5 绘制正在被吸入飞碟的缩小飞升动画单位
    for (const sa of suckingAnimations) {
        const t = sa.progress;
        const curX = sa.startX + (ufo.x - sa.startX) * t;
        const curY = sa.startY + ((ufo.y - ufo.visualZ) - sa.startY) * t;
        const scaleUnit = Math.max(0.15, 1 - t * 0.85);
        ctx.save();
        ctx.translate(curX, curY);
        ctx.scale(scaleUnit, scaleUnit);
        ctx.rotate(t * Math.PI * 4);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 6. 绘制飞碟地面投影（正位于地面逻辑坐标 ufo.x, ufo.y 处，清晰标示飞碟地面位置）
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(ufo.x, ufo.y + 8, ufo.radius * 0.95, ufo.radius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    // 7. 绘制空中牵引光束锥体（连接高空飞碟与地面吸附圈）
    if (ufo.beamActive) {
        drawTractorBeam();
    }

    // 8. 绘制炮弹与激光（包含地面投影与空中弹体，视觉层次分明）
    for (const p of projectiles) {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.arc(p.x, p.y + 4, p.radius * 0.7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 9. 绘制玩家飞碟母舰（空中渲染位置为 ufo.y - ufo.visualZ）
    drawPlayerUFO();

    // 10. 绘制爆炸与磁力粒子
    for (const pt of particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (pt.isRing) {
            ctx.strokeStyle = pt.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.stroke();
        } else {
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // 11. 绘制浮动战术提示文字
    for (const ft of floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life * 1.4);
        ctx.font = 'bold 14px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    }

    ctx.restore();
}

function drawEnemyCore(core) {
    const {
        canvas, ctx, radarCanvas, radarCtx, WORLD_WIDTH, UNIT_TYPES, STAGES,
        gameState, ufo, enemyCore, units, projectiles, particles, props,
        floatingTexts, suckingAnimations, getRenderScale
    } = read();

    ctx.save();
    ctx.translate(core.x, core.y);

    // 底座装甲平台
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, core.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 十字炮台结构
    ctx.fillStyle = '#475569';
    ctx.fillRect(-core.radius + 8, -14, (core.radius - 8) * 2, 28);
    ctx.fillRect(-14, -core.radius + 8, 28, (core.radius - 8) * 2);

    if (core.hp > 0) {
        const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.12;
        ctx.fillStyle = core.hitFlash > 0 ? '#ffffff' : '#dc2626';
        ctx.beginPath();
        ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fca5a5';
        ctx.beginPath();
        ctx.arc(0, 0, 10 * pulse, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

function drawGroundAimAndCaptureZone() {
    const {
        canvas, ctx, radarCanvas, radarCtx, WORLD_WIDTH, UNIT_TYPES, STAGES,
        gameState, ufo, enemyCore, units, projectiles, particles, props,
        floatingTexts, suckingAnimations, getRenderScale
    } = read();

    const beamCenterX = ufo.x;
    const beamCenterY = ufo.y - 45;
    const beamRadius = 155;

    ctx.save();

    // 1. 地面磁力吸附圈（激活时高亮发光青/金色大圈，平时微弱虚线提示吸附覆盖范围）
    if (ufo.beamActive) {
        const grad = ctx.createRadialGradient(beamCenterX, beamCenterY, 12, beamCenterX, beamCenterY, beamRadius);
        grad.addColorStop(0, 'rgba(34, 211, 238, 0.35)');
        grad.addColorStop(0.65, 'rgba(168, 85, 247, 0.22)');
        grad.addColorStop(1, 'rgba(34, 211, 238, 0.02)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(beamCenterX, beamCenterY, beamRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(beamCenterX, beamCenterY, beamRadius, 0, Math.PI * 2);
        ctx.stroke();

        // 向心收缩磁力波纹
        const wave = (performance.now() * 0.16) % beamRadius;
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(beamCenterX, beamCenterY, beamRadius - wave, 0, Math.PI * 2);
        ctx.stroke();
    } else {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(beamCenterX, beamCenterY, beamRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    // 2. 地面主炮落点准星（锁定目标时变为红色/琥珀色锁定框）
    const isLocked = ufo.lockedTarget !== null;
    const aimColor = isLocked ? '#f43f5e' : '#38bdf8';
    const aimR = isLocked ? 22 + Math.sin(performance.now() * 0.015) * 3 : 15;

    // 飞碟到准星的微弱激光瞄准辅助线
    ctx.strokeStyle = isLocked ? 'rgba(244, 63, 94, 0.32)' : 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(ufo.x, ufo.y - ufo.visualZ * 0.5);
    ctx.lineTo(ufo.aimX, ufo.aimY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 准星外环与十字刻度
    ctx.strokeStyle = aimColor;
    ctx.lineWidth = isLocked ? 2.5 : 1.8;
    ctx.beginPath();
    ctx.arc(ufo.aimX, ufo.aimY, aimR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ufo.aimX - aimR - 5, ufo.aimY);
    ctx.lineTo(ufo.aimX - aimR + 4, ufo.aimY);
    ctx.moveTo(ufo.aimX + aimR - 4, ufo.aimY);
    ctx.lineTo(ufo.aimX + aimR + 5, ufo.aimY);
    ctx.moveTo(ufo.aimX, ufo.aimY - aimR - 5);
    ctx.lineTo(ufo.aimX, ufo.aimY - aimR + 4);
    ctx.moveTo(ufo.aimX, ufo.aimY + aimR - 4);
    ctx.lineTo(ufo.aimX, ufo.aimY + aimR + 5);
    ctx.stroke();

    ctx.restore();
}

function drawGroundUnit(u) {
    const {
        canvas, ctx, radarCanvas, radarCtx, WORLD_WIDTH, UNIT_TYPES, STAGES,
        gameState, ufo, enemyCore, units, projectiles, particles, props,
        floatingTexts, suckingAnimations, getRenderScale
    } = read();

    const cfg = UNIT_TYPES[u.type];
    const isAlly = u.faction === 'ALLY';
    const mainColor = u.hitFlash > 0 ? '#ffffff' : (isAlly ? '#0ea5e9' : '#ef4444');
    const subColor = isAlly ? '#bae6fd' : '#fecaca';

    ctx.save();
    ctx.translate(u.x, u.y);

    // 被牵引光束锁定时，绘制连接飞碟的磁力光束连线与脚下高亮锁定环
    if (u.beingCaptured) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ufo.x - u.x, (ufo.y - ufo.visualZ) - u.y);
        ctx.stroke();

        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, cfg.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    // 阵营光圈底座
    ctx.strokeStyle = isAlly ? 'rgba(56, 189, 248, 0.7)' : 'rgba(248, 113, 113, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, cfg.radius + 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.rotate(u.angle + Math.PI / 2);

    if (u.type === 'INFANTRY') {
        ctx.fillStyle = mainColor;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = subColor;
        ctx.fillRect(-2, -12, 4, 9);
    } else if (u.type === 'JEEP') {
        ctx.fillStyle = mainColor;
        ctx.fillRect(-10, -14, 20, 28);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-7, -6, 14, 10);
        ctx.fillStyle = subColor;
        ctx.fillRect(-2, -18, 4, 12);
    } else if (u.type === 'TANK') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-16, -18, 6, 36);
        ctx.fillRect(10, -18, 6, 36);
        ctx.fillStyle = mainColor;
        ctx.fillRect(-12, -16, 24, 32);
        ctx.fillStyle = subColor;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-3, -24, 6, 20);
    } else if (u.type === 'AA_TRUCK') {
        ctx.fillStyle = mainColor;
        ctx.fillRect(-12, -16, 24, 32);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-8, -10, 5, 18);
        ctx.fillRect(3, -10, 5, 18);
    } else if (u.type === 'TURRET') {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = mainColor;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-4, -24, 8, 18);
    }

    ctx.restore();

    // 单位血条
    if (u.hp < u.maxHp) {
        const w = 28;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(-w / 2, -cfg.radius - 11, w, 4);
        ctx.fillStyle = isAlly ? '#38bdf8' : '#f87171';
        ctx.fillRect(-w / 2, -cfg.radius - 11, w * (u.hp / u.maxHp), 4);
    }

    // 牵引光束捕获进度条（黄金进度条 + 环形进度提示）
    if (u.captureProgress > 0) {
        const w = 34;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-w / 2, cfg.radius + 7, w, 6);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-w / 2, cfg.radius + 7, w * Math.min(1, u.captureProgress), 6);

        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, cfg.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, u.captureProgress));
        ctx.stroke();
    }

    ctx.restore();
}

function drawTractorBeam() {
    const {
        canvas, ctx, radarCanvas, radarCtx, WORLD_WIDTH, UNIT_TYPES, STAGES,
        gameState, ufo, enemyCore, units, projectiles, particles, props,
        floatingTexts, suckingAnimations, getRenderScale
    } = read();

    ctx.save();
    const ufoRenderY = ufo.y - ufo.visualZ;
    const beamCenterX = ufo.x;
    const beamCenterY = ufo.y - 45;
    const beamRadius = 155;

    // 从空中飞碟底部投射到地面吸附圈的立体光束锥体
    const coneGrad = ctx.createLinearGradient(ufo.x, ufoRenderY, beamCenterX, beamCenterY);
    coneGrad.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
    coneGrad.addColorStop(1, 'rgba(34, 211, 238, 0.14)');

    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(ufo.x - 14, ufoRenderY + 6);
    ctx.lineTo(ufo.x + 14, ufoRenderY + 6);
    ctx.lineTo(beamCenterX + beamRadius * 0.85, beamCenterY);
    ctx.lineTo(beamCenterX - beamRadius * 0.85, beamCenterY);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawPlayerUFO() {
    const {
        canvas, ctx, radarCanvas, radarCtx, WORLD_WIDTH, UNIT_TYPES, STAGES,
        gameState, ufo, enemyCore, units, projectiles, particles, props,
        floatingTexts, suckingAnimations, getRenderScale
    } = read();

    ctx.save();
    ctx.translate(ufo.x, ufo.y - ufo.visualZ);
    ctx.rotate(ufo.tiltAngle);

    // 飞碟外部光晕
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 38);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();

    // 碟身主金属盘
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 2, 28, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 旋转能量指示灯环
    const numLights = 6;
    for (let i = 0; i < numLights; i++) {
        const ang = ufo.rotorPhase + (i * Math.PI * 2) / numLights;
        const lx = Math.cos(ang) * 20;
        const ly = Math.sin(ang) * 8 + 2;
        ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#facc15';
        ctx.beginPath();
        ctx.arc(lx, ly, 2.5, 0, Math.PI * 2);
        ctx.fill();
    }

    // 中央水晶驾驶舱穹顶
    const domeGrad = ctx.createLinearGradient(0, -14, 0, 4);
    domeGrad.addColorStop(0, '#7dd3fc');
    domeGrad.addColorStop(1, '#0369a1');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(0, -3, 12, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}


    return {
        updateHUD,
        renderRadar,
        render
    };
}
