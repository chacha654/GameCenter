import { RetroAudioEngine } from './audio.js';
import { WORLD_WIDTH, UNIT_TYPES, STAGES } from './config.js';
import { createRenderSystem } from './render.js';

const MAX_CAPTURE_TYPES = 6;
const MAX_CAPTURE_PER_TYPE = 9;

const audio = new RetroAudioEngine();

// ----------------------------------------------------------------------------
// 3. 全局游戏状态与实体列表
// ----------------------------------------------------------------------------
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const radarCanvas = document.getElementById('radarCanvas');
const radarCtx = radarCanvas.getContext('2d');

const gameState = {
    status: 'MENU', // MENU, PLAYING, VICTORY, GAMEOVER
    paused: false,
    stageIndex: 0,
    stageElapsed: 0,
    score: 0,
    order: 'ASSAULT', // ASSAULT(全军突击), ESCORT(掩护母舰), HOLD(原地驻守)
    cameraY: 0,
    shakeTime: 0,
    shakeIntensity: 0,
    totalCaptured: 0,
    totalDeployed: 0
};

// 玩家飞碟对象（地面逻辑坐标 x, y 与地面单位完全统一，visualZ 仅用于高空视觉渲染）
const ufo = {
    x: WORLD_WIDTH / 2,
    y: 0,
    vx: 0,
    vy: 0,
    visualZ: 46, // 视觉飞行高度（不影响地面碰撞与吸附判定）
    speed: 160,
    radius: 24,
    hp: 100,
    maxHp: 100,
    energy: 100,
    maxEnergy: 100,
    fireCooldown: 0,
    beamActive: false,
    tiltAngle: 0,
    rotorPhase: 0,
    aimX: WORLD_WIDTH / 2, // 地面落点准星 X
    aimY: 0,               // 地面落点准星 Y
    lockedTarget: null,    // 自动辅助锁定的地面目标
    capturedUnits: []      // 存储捕获的兵种对象 { type, hp, maxHp }
};

let enemyCore = null;
let units = [];
let projectiles = [];
let particles = [];
let props = []; // 地形装饰物（树木、岩石、弹坑）
let floatingTexts = [];
let suckingAnimations = []; // 吸入飞碟过程中的缩小飞升动画实体
// 全军分批空投状态
let autoDeployActive = false;
let autoDeployTimer = 0;
let autoDeployDropIndex = 0;
const AUTO_DEPLOY_INTERVAL = 0.25;

// 输入状态
const keys = {};
const mouse = { x: 0, y: 0, leftDown: false, rightDown: false, active: false };
const touchState = { active: false, lastX: 0, lastY: 0, firing: false, beaming: false };

// 渲染模块通过快照读取当前游戏状态，避免模块之间直接共享内部变量。
const renderer = createRenderSystem({
    getGameData: () => ({
        canvas, ctx, radarCanvas, radarCtx, WORLD_WIDTH, UNIT_TYPES, STAGES,
        gameState, ufo, enemyCore, units, projectiles, particles, props,
        floatingTexts, suckingAnimations, getRenderScale
    })
});

// ----------------------------------------------------------------------------
// 4. UI 槽位与指令初始化
// ----------------------------------------------------------------------------
const captureSlotsContainer = document.getElementById('captureSlotsContainer');

function renderCaptureSlots() {
    captureSlotsContainer.innerHTML = '';

    for (let i = 0; i < MAX_CAPTURE_TYPES; i++) {
        const stack = ufo.capturedUnits[i];
        const slot = document.createElement('button');

        slot.className = `relative w-11 h-12 sm:w-12 sm:h-14 rounded-xl border flex flex-col items-center justify-center transition transform active:scale-90 ${stack ? 'slot-active cursor-pointer' : 'border-slate-700/70 bg-slate-900/60 cursor-default'
            }`;

        const keyBadge = `<span class="absolute top-0.5 left-1.5 text-[9px] font-bold text-slate-400">${i + 1}</span>`;

        if (stack) {
            const cfg = UNIT_TYPES[stack.type];
            const count = stack.units.length;

            slot.innerHTML = `
                ${keyBadge}
                <span class="text-lg sm:text-xl leading-none mt-1">${cfg.icon}</span>
                <span class="text-[9px] font-bold text-cyan-300 mt-0.5 truncate max-w-[90%]">${cfg.name.slice(0, 2)}</span>
                <span class="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-cyan-500 text-white text-[10px] font-bold flex items-center justify-center">${count}</span>
            `;

            slot.title = `${cfg.name}：${count}/${MAX_CAPTURE_PER_TYPE}（点击空投1个）`;
            slot.onclick = () => deployUnitAtSlot(i);
        } else {
            slot.innerHTML = `${keyBadge}<span class="text-slate-600 text-xs">--</span>`;
        }

        captureSlotsContainer.appendChild(slot);
    }
}

// 检查指定兵种是否还有捕获容量
function canCaptureUnitType(type) {
    const stack = ufo.capturedUnits.find(item => item.type === type);

    // 已有该兵种：检查是否达到9个
    if (stack) {
        return stack.units.length < MAX_CAPTURE_PER_TYPE;
    }

    // 新兵种：检查是否超过6种
    return ufo.capturedUnits.length < MAX_CAPTURE_TYPES;
}

// 添加一个捕获单位
function addCapturedUnit(type, hp, maxHp) {
    let stack = ufo.capturedUnits.find(item => item.type === type);

    if (!stack) {
        if (ufo.capturedUnits.length >= MAX_CAPTURE_TYPES) return false;

        stack = {
            type,
            units: []
        };

        ufo.capturedUnits.push(stack);
    }

    if (stack.units.length >= MAX_CAPTURE_PER_TYPE) return false;

    stack.units.push({ hp, maxHp });
    return true;
}

function updateOrderButtonsUI() {
    document.querySelectorAll('.order-btn').forEach(btn => {
        const ord = btn.getAttribute('data-order');
        if (ord === gameState.order) {
            btn.classList.remove('border-slate-700', 'bg-slate-800/80', 'text-slate-300');
            btn.classList.add('border-cyan-400', 'bg-cyan-500/25', 'text-cyan-200', 'shadow-md');
        } else {
            btn.classList.add('border-slate-700', 'bg-slate-800/80', 'text-slate-300');
            btn.classList.remove('border-cyan-400', 'bg-cyan-500/25', 'text-cyan-200', 'shadow-md');
        }
    });
}

function setTacticalOrder(newOrder) {
    if (gameState.order === newOrder) return;
    gameState.order = newOrder;
    updateOrderButtonsUI();
    const labelMap = {
        ASSAULT: '⚔️ 全军突击！向敌军核心推进！',
        ESCORT: '🛡️ 掩护母舰！集结护卫飞碟！',
        HOLD: '⚓ 原地驻守！构建防线火力网！'
    };
    addFloatingText(ufo.x, ufo.y - ufo.visualZ - 35, labelMap[newOrder], '#38bdf8');
}

function cycleTacticalOrder(dir = 1) {
    const orders = ['ASSAULT', 'ESCORT', 'HOLD'];
    const idx = (orders.indexOf(gameState.order) + dir + orders.length) % orders.length;
    setTacticalOrder(orders[idx]);
}

// ----------------------------------------------------------------------------
// 5. 关卡初始化与单位生成
// ----------------------------------------------------------------------------
function loadStage(stageIdx) {
    gameState.stageIndex = stageIdx;
    gameState.stageElapsed = 0;
    const stage = STAGES[stageIdx];
    const mapLen = stage.mapLength;

    units = [];
    projectiles = [];
    particles = [];
    props = [];
    floatingTexts = [];
    suckingAnimations = [];

    // 重置飞碟位置至战场南端（底部）
    ufo.x = WORLD_WIDTH / 2;
    ufo.y = mapLen - 260;
    ufo.vx = 0;
    ufo.vy = 0;
    ufo.hp = ufo.maxHp;
    ufo.energy = ufo.maxEnergy;
    ufo.beamActive = false;
    ufo.aimX = ufo.x;
    ufo.aimY = ufo.y - 175;
    ufo.lockedTarget = null;

    // 保留上一关未部署的捕获单位（首关赠送 2 名步兵 + 1 辆吉普开局体验 RTS）
    if (stageIdx === 0 && ufo.capturedUnits.length === 0) {
        ufo.capturedUnits = [
            {
                type: 'INFANTRY',
                units: [
                    { hp: 30, maxHp: 30 },
                    { hp: 30, maxHp: 30 }
                ]
            },
            {
                type: 'JEEP',
                units: [
                    { hp: 65, maxHp: 65 }
                ]
            }
        ];
    }
    renderCaptureSlots();

    // 生成敌军指挥核心（位于地图北端中心）
    enemyCore = {
        x: WORLD_WIDTH / 2,
        y: 200,
        radius: 54,
        hp: stage.coreHp,
        maxHp: stage.coreHp,
        fireCooldown: 0,
        spawnCooldown: 4,
        hitFlash: 0
    };

    // 生成地形装饰物（树木/沙丘/弹坑/金属板）
    for (let i = 0; i < 95; i++) {
        const px = 60 + Math.random() * (WORLD_WIDTH - 120);
        const py = 120 + Math.random() * (mapLen - 240);
        if (Math.abs(px - WORLD_WIDTH / 2) < 95) continue;
        props.push({
            x: px,
            y: py,
            size: 10 + Math.random() * 18,
            kind: Math.random() > 0.35 ? 'TREE' : 'CRATER'
        });
    }

    // 生成各防线波次敌军
    stage.waves.forEach(wave => {
        const delay = wave.attackDelay ?? 0;
        Object.entries(wave.counts).forEach(([type, count]) => {
            for (let i = 0; i < count; i++) {
                const spreadX = WORLD_WIDTH * 0.72;
                const x = (WORLD_WIDTH - spreadX) / 2 + Math.random() * spreadX;
                const y = wave.y + (Math.random() - 0.5) * 140;
                spawnUnit(type, 'ENEMY', x, y, null, delay);
            }
        });
    });

    // 更新顶部 HUD
    document.getElementById('stageBadge').textContent = `STAGE ${stage.num}`;
    document.getElementById('stageName').textContent = stage.name;
    gameState.cameraY = Math.max(0, ufo.y - canvas.height * 0.65);
}

function spawnUnit(type, faction, x, y, customHp = null, attackDelay = 0) {
    const cfg = UNIT_TYPES[type];
    units.push({
        id: Math.random().toString(36).slice(2),
        type,
        faction, // 'ALLY' 或 'ENEMY'
        attackDelay,
        x,
        y,
        vx: 0,
        vy: 0,
        angle: faction === 'ALLY' ? -Math.PI / 2 : Math.PI / 2,
        hp: customHp !== null ? customHp : cfg.maxHp,
        maxHp: cfg.maxHp,
        fireCooldown: Math.random() * 1.2,
        captureProgress: 0, // 0 ~ 1 牵引吸入进度
        beingCaptured: false,
        hitFlash: 0,
        aiTimer: Math.random() * 2,
        wanderOffset: (Math.random() - 0.5) * 160
    });
}

// 空投指定兵种中的一个单位
function deployUnitAtSlot(slotIndex = 0) {
    if (gameState.status !== 'PLAYING' || gameState.paused) return;

    if (slotIndex < 0 || slotIndex >= ufo.capturedUnits.length) return;

    const stack = ufo.capturedUnits[slotIndex];
    if (!stack || stack.units.length === 0) return;

    // 从该兵种堆栈中取出一个单位
    const captured = stack.units.shift();
    const cfg = UNIT_TYPES[stack.type];

    // 该兵种已经空了，就移除整个栏位
    if (stack.units.length === 0) {
        ufo.capturedUnits.splice(slotIndex, 1);
    }

    const healedHp = Math.min(
        cfg.maxHp,
        Math.max(captured.hp + cfg.maxHp * 0.4, cfg.maxHp * 0.8)
    );

    const dropX = Math.max(
        50,
        Math.min(WORLD_WIDTH - 50, ufo.x + (Math.random() - 0.5) * 44)
    );

    const dropY = ufo.y + 18;

    spawnUnit(stack.type, 'ALLY', dropX, dropY, healedHp);

    gameState.totalDeployed++;
    gameState.score += 50;

    audio.playDeploy();
    spawnRingEffect(dropX, dropY, '#38bdf8');
    addFloatingText(dropX, dropY - 22, `空投 ${cfg.name}!`, '#38bdf8');

    renderCaptureSlots();
}

// 一键空投全部已捕获单位

// 执行一批空投：每种兵种最多部署一个单位
function deployCapturedBatch() {
    let deployedThisBatch = 0;

    for (const stack of ufo.capturedUnits) {
        if (stack.units.length === 0) continue;

        // 每种兵种只取出一个
        const unitData = stack.units.shift();
        const cfg = UNIT_TYPES[stack.type];

        const healedHp = Math.min(
            cfg.maxHp,
            Math.max(unitData.hp + cfg.maxHp * 0.4, cfg.maxHp * 0.8)
        );

        // 不同单位采用环形散布位置
        const angle = (autoDeployDropIndex * 1.1) % (Math.PI * 2);
        const dropX = Math.max(
            50,
            Math.min(WORLD_WIDTH - 50, ufo.x + Math.cos(angle) * 38)
        );
        const dropY = ufo.y + 16 + Math.sin(angle) * 24;

        spawnUnit(stack.type, 'ALLY', dropX, dropY, healedHp);
        spawnRingEffect(dropX, dropY, '#38bdf8');

        gameState.totalDeployed++;

        autoDeployDropIndex++;
        deployedThisBatch++;
    }

    // 移除已经空了的兵种栏位
    ufo.capturedUnits = ufo.capturedUnits.filter(
        stack => stack.units.length > 0
    );

    if (deployedThisBatch > 0) {
        audio.playDeploy();
    }

    renderCaptureSlots();

    // 全部部署完毕
    if (ufo.capturedUnits.length === 0) {
        autoDeployActive = false;
        autoDeployTimer = 0;
    }
}

// 一键启动全军分批空投
function deployAllCaptured() {
    if (autoDeployActive) return;
    if (ufo.capturedUnits.length === 0) return;

    autoDeployDropIndex = 0;

    addFloatingText(
        ufo.x,
        ufo.y - ufo.visualZ - 20,
        '⚡ 全军洗脑空投！',
        '#38bdf8'
    );

    // 立即执行第一批
    deployCapturedBatch();

    // 如果还有剩余单位，启动后续批次计时
    if (ufo.capturedUnits.length > 0) {
        autoDeployActive = true;
        autoDeployTimer = AUTO_DEPLOY_INTERVAL;
    }
}


// ----------------------------------------------------------------------------
// 6. 粒子特效与浮动文字系统
// ----------------------------------------------------------------------------
function spawnExplosion(x, y, color = '#fb923c', count = 5, heavy = false) {
    audio.playExplosion(heavy);
    for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (heavy ? 20 : 10) + Math.random() * (heavy ? 60 : 40);
        particles.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.28 + Math.random() * 0.35,
            maxLife: 0.63,
            size: (heavy ? 3 : 2) + Math.random() * 3,
            color
        });
    }
}

function spawnRingEffect(x, y, color) {
    particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        life: 0.38,
        maxLife: 0.38,
        size: 10,
        isRing: true,
        color
    });
}

function addFloatingText(x, y, text, color = '#ffffff') {
    floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 1.05
    });
}

// ----------------------------------------------------------------------------
// 7. 坐标转换与视口适配
// ----------------------------------------------------------------------------
function getRenderScale() {
    return Math.min(canvas.width / WORLD_WIDTH, 1.15);
}

function worldToScreen(wx, wy) {
    const scale = getRenderScale();
    const offsetX = (canvas.width - WORLD_WIDTH * scale) / 2;
    return {
        x: offsetX + wx * scale,
        y: (wy - gameState.cameraY) * scale
    };
}

function screenToWorld(sx, sy) {
    const scale = getRenderScale();
    const offsetX = (canvas.width - WORLD_WIDTH * scale) / 2;
    return {
        x: (sx - offsetX) / scale,
        y: sy / scale + gameState.cameraY
    };
}

// ----------------------------------------------------------------------------
// 8. 核心游戏逻辑更新 (Update Loop)
// ----------------------------------------------------------------------------
function update(dt) {
    if (gameState.status !== 'PLAYING' || gameState.paused) return;
    gameState.stageElapsed += dt;

        // --- 全军分批空投计时 ---
    if (autoDeployActive) {
        autoDeployTimer -= dt;

        if (autoDeployTimer <= 0) {
            deployCapturedBatch();
            autoDeployTimer = AUTO_DEPLOY_INTERVAL;
        }
    }

    const stage = STAGES[gameState.stageIndex];
    const mapLen = stage.mapLength;

    if (gameState.shakeTime > 0) {
        gameState.shakeTime = Math.max(0, gameState.shakeTime - dt);
    }

    // --- 8.1 玩家飞碟移动控制 ---
    let moveX = 0;
    let moveY = 0;
    if (keys['KeyW'] || keys['ArrowUp']) moveY -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveY += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

    if (moveX !== 0 || moveY !== 0) {
        const len = Math.hypot(moveX, moveY);
        moveX /= len;
        moveY /= len;
    }

    ufo.vx = moveX * ufo.speed;
    ufo.vy = moveY * ufo.speed;
    ufo.x = Math.max(45, Math.min(WORLD_WIDTH - 45, ufo.x + ufo.vx * dt));
    ufo.y = Math.max(90, Math.min(mapLen - 90, ufo.y + ufo.vy * dt));
    ufo.tiltAngle += (moveX * 0.18 - ufo.tiltAngle) * Math.min(1, dt * 10);
    ufo.rotorPhase += dt * 10;

    // 摄像机平滑纵向跟随飞碟
    const viewHeight = canvas.height / getRenderScale();
    const targetCamY = Math.max(0, Math.min(mapLen - viewHeight, ufo.y - viewHeight * 0.62));
    gameState.cameraY += (targetCamY - gameState.cameraY) * Math.min(1, dt * 8);

    // --- 8.15 计算地面主炮落点准星与智能辅助锁定 ---
    let baseAimX = ufo.x;
    let baseAimY = ufo.y - 175;
    if (mouse.active) {
        const wm = screenToWorld(mouse.x, mouse.y);
        const dx = wm.x - ufo.x;
        const dy = wm.y - ufo.y;
        const dist = Math.hypot(dx, dy);
        const maxRange = 300;
        if (dist > maxRange) {
            baseAimX = ufo.x + (dx / dist) * maxRange;
            baseAimY = ufo.y + (dy / dist) * maxRange;
        } else {
            baseAimX = wm.x;
            baseAimY = wm.y;
        }
    }

    ufo.aimX = baseAimX;
    ufo.aimY = baseAimY;

    // --- 8.2 飞碟主炮发射（双联装弹道向地面准星精准汇聚） ---
    ufo.fireCooldown = Math.max(0, ufo.fireCooldown - dt);
    const wantFire = keys['KeyJ'] || keys['KeyZ'] || mouse.leftDown || touchState.firing;
    if (wantFire && ufo.fireCooldown <= 0) {
        ufo.fireCooldown = 0.80;
        audio.playLaser();

        // 视觉发射起点位于空中的飞碟，落地碰撞点严格落在地面坐标系 (x, y)
        const muzzleStartY = ufo.y - ufo.visualZ * 0.5;
        const aimAngle = Math.atan2(ufo.aimY - muzzleStartY, ufo.aimX - ufo.x);
        const distToAim = Math.max(40, Math.hypot(ufo.aimX - ufo.x, ufo.aimY - muzzleStartY));
        const bulletSpeed = 360;
        const travelTime = distToAim / bulletSpeed;

        const spread = 14;
        const perpX = -Math.sin(aimAngle) * spread;
        const perpY = Math.cos(aimAngle) * spread;

        [-1, 1].forEach(side => {
            const sx = ufo.x + perpX * side;
            const sy = muzzleStartY + perpY * side;
            const convAngle = Math.atan2(ufo.aimY - sy, ufo.aimX - sx);
            projectiles.push({
                x: sx,
                y: sy,
                z: ufo.visualZ * 0.5,
                vz: -(ufo.visualZ * 0.5) / travelTime,
                vx: Math.cos(convAngle) * bulletSpeed,
                vy: Math.sin(convAngle) * bulletSpeed,
                faction: 'ALLY',
                fromAir: true,
                damage: 26,
                radius: 8,
                color: '#38bdf8',

                // 新增：飞行距离和爆炸范围
                maxDistance: Math.hypot(ufo.aimX - sx, ufo.aimY - sy),
                distanceTraveled: 0,
                blastRadius: 20,

                life: 2.5
            });
        });
    }

    // --- 8.3 牵引光束（Tractor Beam）吸收逻辑 ---
    const wantBeam = keys['KeyK'] || keys['KeyX'] || mouse.rightDown || touchState.beaming;
    const hasCaptureSpace = ufo.capturedUnits.length < MAX_CAPTURE_TYPES ||
        ufo.capturedUnits.some(stack => stack.units.length < MAX_CAPTURE_PER_TYPE);

    if (wantBeam && ufo.energy > 3 && hasCaptureSpace) {
        ufo.beamActive = true;
        ufo.energy = Math.max(0, ufo.energy - 16 * dt);
        audio.startBeam();
    } else {
        ufo.beamActive = false;
        ufo.energy = Math.min(ufo.maxEnergy, ufo.energy + 22 * dt);
        audio.stopBeam();
    }

    // 扩大地面磁力吸附圈范围：覆盖飞碟正下方及前方宽阔扇区（以地面坐标为准，无高度错位）
    const beamCenterX = ufo.x;
    const beamCenterY = ufo.y - 45;
    const beamRadius = 155;

    // --- 8.4 更新地面单位（AI 移动、索敌射击、被牵引光束吸入） ---
    for (let i = units.length - 1; i >= 0; i--) {
        const u = units[i];
        const cfg = UNIT_TYPES[u.type];
        u.fireCooldown = Math.max(0, u.fireCooldown - dt);
        u.hitFlash = Math.max(0, u.hitFlash - dt);
        u.beingCaptured = false;

        // 检查是否进入地面磁力吸附圈（包含单位自身半径，坦克边缘触碰即锁定）
        if (ufo.beamActive && u.faction === 'ENEMY' &&
            cfg.captureTime < 100 && canCaptureUnitType(u.type)) {
            const distToBeam = Math.hypot(u.x - beamCenterX, u.y - beamCenterY);
            if (distToBeam <= beamRadius + cfg.radius * 0.8) {
                u.beingCaptured = true;

                // 任何血量坦克均可被稳定磁力锁定并拉扯！残血吸得更快（最短约0.4秒），满血坦克约1.35秒
                const hpRatio = Math.max(0.1, u.hp / u.maxHp);
                const speedFactor = 0.72 + (1 - hpRatio) * 1.65;
                u.captureProgress += (dt / cfg.captureTime) * speedFactor;

                // 强制磁力牵引向地面光束中心拉拢，坦克无法挣脱也无法移动开火
                const pullStrength = Math.min(1, dt * 5.2);
                u.x += (beamCenterX - u.x) * pullStrength;
                u.y += (beamCenterY - u.y) * pullStrength;

                // 金色/青色上升磁力粒子
                if (Math.random() < 0.65) {
                    particles.push({
                        x: u.x + (Math.random() - 0.5) * cfg.radius * 1.6,
                        y: u.y + (Math.random() - 0.5) * cfg.radius * 1.6,
                        vx: (ufo.x - u.x) * 4.5,
                        vy: ((ufo.y - ufo.visualZ) - u.y) * 4.5,
                        life: 0.24,
                        maxLife: 0.24,
                        size: 3.5,
                        color: '#fde047',
                    });
                }

                // 吸入完成！触发快速缩小飞入飞碟舱门的动画并存入捕获舱
                if (u.captureProgress >= 1 && canCaptureUnitType(u.type)) {
                    addCapturedUnit(u.type, u.hp, u.maxHp);
                    suckingAnimations.push({
                        type: u.type,
                        startX: u.x,
                        startY: u.y,
                        progress: 0
                    });
                    gameState.totalCaptured++;
                    gameState.score += Math.round(cfg.score * 1.5);
                    audio.playCapture();
                    spawnRingEffect(ufo.x, ufo.y - ufo.visualZ, '#fde047');
                    addFloatingText(ufo.x, ufo.y - ufo.visualZ - 28, `捕获 ${cfg.name}! +${Math.round(cfg.score * 1.5)}`, '#fde047');
                    units.splice(i, 1);
                    renderCaptureSlots();
                    continue;
                }
                continue; // 被磁力定身期间完全丧失移动与射击能力
            }
        }

        // 离开光束后进度缓慢衰减（给玩家充足的微调走位容错）
        u.captureProgress = Math.max(0, u.captureProgress - dt * 0.35);

        // 敌军未到达设定的发起攻击时间前：保持待命，不索敌、不移动、不开火
        if (u.faction === 'ENEMY' && gameState.stageElapsed < (u.attackDelay ?? 0)) {
            continue;
        }

        // 索敌逻辑
        let target = null;
        let minDist = cfg.range * 1.65;

        for (const other of units) {
            if (other.faction === u.faction) continue;
            const d = Math.hypot(other.x - u.x, other.y - u.y);
            if (d < minDist) {
                minDist = d;
                target = other;
            }
        }

        // 友军可攻击敌军指挥核心
        if (u.faction === 'ALLY' && enemyCore && enemyCore.hp > 0) {
            const dCore = Math.hypot(enemyCore.x - u.x, enemyCore.y - u.y);
            if (dCore < minDist + 80) {
                target = enemyCore;
                minDist = dCore;
            }
        }

        // 敌方具备防空能力的单位（吉普、防空导弹车、防御炮塔）可攻击玩家飞碟
        if (u.faction === 'ENEMY') {
            const dUfo = Math.hypot(ufo.x - u.x, ufo.y - u.y);
            if (dUfo < cfg.range * 1.15 && (!target || u.type === 'AA_TRUCK')) {
                target = { x: ufo.x + Math.random()*20 - 10, y: ufo.y + Math.random()*20 -10, isUfo: true };
                minDist = dUfo;
            }
        }

        // 移动 AI
        if (cfg.speed > 0) {
            let destX = u.x;
            let destY = u.y;

            if (u.faction === 'ALLY') {
                if (gameState.order === 'ASSAULT') {
                    if (target) {
                        destX = target.x;
                        destY = target.y;
                    } else if (enemyCore && enemyCore.hp > 0) {
                        destX = enemyCore.x + u.wanderOffset * 0.6;
                        destY = enemyCore.y + 85;
                    }
                } else if (gameState.order === 'ESCORT') {
                    destX = ufo.x + u.wanderOffset * 0.85;
                    destY = ufo.y + 55;
                } else if (gameState.order === 'HOLD') {
                    if (target && minDist <= cfg.range) {
                        destX = u.x;
                        destY = u.y;
                    }
                }
            } else {
                // 敌军主动迎战
                if (target && minDist < cfg.range * 1.5) {
                    destX = target.x;
                    destY = target.y;
                } else {
                    u.aiTimer -= dt;
                    if (u.aiTimer <= 0) {
                        u.aiTimer = 2 + Math.random() * 2;
                        u.wanderOffset = (Math.random() - 0.5) * 140;
                    }
                    destX = u.x + u.wanderOffset * 0.3;
                    destY = u.y + 40;
                }
            }

            const dx = destX - u.x;
            const dy = destY - u.y;
            const distToDest = Math.hypot(dx, dy);

            const stopDist = target ? cfg.range * 0.72 : 18;
            if (distToDest > stopDist) {
                const moveAng = Math.atan2(dy, dx);
                u.angle = moveAng;
                u.x = Math.max(40, Math.min(WORLD_WIDTH - 40, u.x + Math.cos(moveAng) * cfg.speed * dt));
                u.y = Math.max(80, Math.min(mapLen - 80, u.y + Math.sin(moveAng) * cfg.speed * dt));
            } else if (target) {
                u.angle = Math.atan2(target.y - u.y, target.x - u.x);
            }
        } else if (target) {
            u.angle = Math.atan2(target.y - u.y, target.x - u.x);
        }

        // 开火射击
        if (target && minDist <= cfg.range && u.fireCooldown <= 0) {
            u.fireCooldown = cfg.fireRate;
            const aimAng = Math.atan2(target.y - u.y, target.x - u.x);
            const isHeavy = u.type === 'TANK' || u.type === 'TURRET' || u.type === 'AA_TRUCK';
            projectiles.push({
                x: u.x + Math.cos(aimAng) * cfg.radius,
                y: u.y + Math.sin(aimAng) * cfg.radius,
                z: 0,
                vz: target.isUfo ? (ufo.visualZ / (Math.max(40, minDist) / 150)) : 0,
                vx: Math.cos(aimAng) * (u.type === 'AA_TRUCK' ? 220 : 150),
                vy: Math.sin(aimAng) * (u.type === 'AA_TRUCK' ? 220 : 150),
                faction: u.faction,
                targetAirOnly: target.isUfo === true,
                damage: cfg.damage,
                radius: isHeavy ? 5 : 3.5,
                color: u.faction === 'ALLY' ? '#22d3ee' : (u.type === 'AA_TRUCK' ? '#f43f5e' : '#fb923c'),
                life: 1.05,
                maxDistance: Math.max(30, minDist - cfg.radius),
                distanceTraveled: 0,
                blastRadius: isHeavy ? 10 : 5,
            });
        }
    }

    // --- 8.5 敌军指挥核心（BOSS建筑）行为 ---
    if (enemyCore && enemyCore.hp > 0) {
        enemyCore.fireCooldown -= dt;
        enemyCore.spawnCooldown -= dt;
        enemyCore.hitFlash = Math.max(0, (enemyCore.hitFlash || 0) - dt);

        if (enemyCore.spawnCooldown <= 0 && units.filter(u => u.faction === 'ENEMY').length < 28) {
            enemyCore.spawnCooldown = 7.5;
            const spawnType = Math.random() > 0.4 ? 'INFANTRY' : 'JEEP';
            spawnUnit(spawnType, 'ENEMY', enemyCore.x + (Math.random() - 0.5) * 120, enemyCore.y + 65);
        }

        const distToUfo = Math.hypot(ufo.x - enemyCore.x, ufo.y - enemyCore.y);
        if (distToUfo < 380 && enemyCore.fireCooldown <= 0) {
            enemyCore.fireCooldown = 1.4;
            const baseAng = Math.atan2(ufo.y - enemyCore.y, ufo.x - enemyCore.x);
            [-0.18, 0, 0.18].forEach(offset => {
                projectiles.push({
                    x: enemyCore.x,
                    y: enemyCore.y + 20,
                    z: 10,
                    vz: (ufo.visualZ - 10) / (Math.max(40, distToUfo) / 330),
                    vx: Math.cos(baseAng + offset) * 330,
                    vy: Math.sin(baseAng + offset) * 330,
                    faction: 'ENEMY',
                    targetAirOnly: true,
                    damage: 12,
                    radius: 5.5,
                    color: '#f43f5e',
                    life: 1.35,
                    maxDistance: Math.max(40, distToUfo - ufo.radius),
                    distanceTraveled: 0,
                    blastRadius: 10,
                });
            });
        }
    }

    // --- 8.6 子弹飞行、定距离爆炸与范围伤害 ---
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];

        // 计算本帧实际飞行距离
        const speed = Math.hypot(p.vx, p.vy);
        const remaining = Math.max(0, p.maxDistance - p.distanceTraveled);
        const moveDistance = Math.min(speed * dt, remaining);

        // 子弹只负责飞行，不检测沿途单位
        if (speed > 0) {
            const ratio = moveDistance / speed;
            p.x += p.vx * ratio;
            p.y += p.vy * ratio;
        }

        p.distanceTraveled += moveDistance;

        if (p.vz) {
            p.z = Math.max(0, (p.z || 0) + p.vz * dt);
        }

        p.life -= dt;

        // 达到指定距离、超时或飞出地图时引爆
        const shouldExplode =
            p.distanceTraveled >= p.maxDistance ||
            p.life <= 0 ||
            p.x < 0 || p.x > WORLD_WIDTH ||
            p.y < 0 || p.y > mapLen;

        if (!shouldExplode) continue;

        // 爆炸视觉效果
        spawnExplosion(
            p.x,
            p.y,
            p.color,
            8,
            p.blastRadius >= 8
        );

        spawnRingEffect(p.x, p.y, p.color);

        const blastRadius = p.blastRadius || 10;

        // ------------------------------------------------
        // 友军炮弹：伤害敌军和敌军指挥核心
        // ------------------------------------------------
        if (p.faction === 'ALLY') {

            for (let j = units.length - 1; j >= 0; j--) {
                const u = units[j];

                if (u.faction !== 'ENEMY') continue;

                const cfg = UNIT_TYPES[u.type];
                const dist = Math.hypot(u.x - p.x, u.y - p.y);

                // 爆炸范围检测，考虑单位自身半径
                if (dist <= blastRadius + cfg.radius) {
                    u.hp -= p.damage;
                    u.hitFlash = 0.15;

                    addFloatingText(
                        u.x,
                        u.y - 15,
                        `-${p.damage}`,
                        '#fca5a5'
                    );

                    if (u.hp <= 0) {
                        gameState.score += cfg.score;

                        spawnExplosion(
                            u.x,
                            u.y,
                            '#fb923c',
                            u.type === 'TANK' ? 12 : 7,
                            u.type === 'TANK'
                        );

                        addFloatingText(
                            u.x,
                            u.y - 25,
                            `+${cfg.score}`,
                            '#fb923c'
                        );

                        units.splice(j, 1);
                    }
                }
            }

            // 爆炸也可以伤害敌军指挥核心
            if (enemyCore && enemyCore.hp > 0) {
                const dist = Math.hypot(
                    enemyCore.x - p.x,
                    enemyCore.y - p.y
                );

                if (dist <= blastRadius + enemyCore.radius) {
                    enemyCore.hp -= p.damage;
                    enemyCore.hitFlash = 0.15;

                    if (enemyCore.hp <= 0) {
                        enemyCore.hp = 0;
                        gameState.score += 2000;

                        spawnExplosion(
                            enemyCore.x,
                            enemyCore.y,
                            '#f43f5e',
                            30,
                            true
                        );

                        handleStageVictory();
                    }
                }
            }

        } else {

            // ------------------------------------------------
            // 敌军防空炮弹：爆炸范围内伤害玩家飞碟
            // ------------------------------------------------
            if (p.targetAirOnly) {
                const dist = Math.hypot(
                    p.x - ufo.x,
                    p.y - ufo.y
                );

                if (dist <= blastRadius + ufo.radius) {
                    ufo.hp = Math.max(0, ufo.hp - p.damage);

                    gameState.shakeTime = 0.15;
                    gameState.shakeIntensity = 5;

                    spawnExplosion(
                        ufo.x,
                        ufo.y - ufo.visualZ,
                        '#38bdf8',
                        7,
                        false
                    );

                    if (ufo.hp <= 0) {
                        spawnExplosion(
                            ufo.x,
                            ufo.y - ufo.visualZ,
                            '#38bdf8',
                            30,
                            true
                        );

                        handleGameOver();
                    }
                }

            } else {

                // ------------------------------------------------
                // 敌军地面炮弹：爆炸范围内伤害友军
                // ------------------------------------------------
                for (let j = units.length - 1; j >= 0; j--) {
                    const u = units[j];

                    if (u.faction !== 'ALLY') continue;

                    const cfg = UNIT_TYPES[u.type];
                    const dist = Math.hypot(u.x - p.x, u.y - p.y);

                    if (dist <= blastRadius + cfg.radius) {
                        u.hp -= p.damage;
                        u.hitFlash = 0.15;

                        addFloatingText(
                            u.x,
                            u.y - 15,
                            `-${p.damage}`,
                            '#fca5a5'
                        );

                        if (u.hp <= 0) {
                            spawnExplosion(
                                u.x,
                                u.y,
                                '#38bdf8',
                                10,
                                false
                            );

                            units.splice(j, 1);
                        }
                    }
                }
            }
        }

        // 爆炸后移除子弹
        projectiles.splice(i, 1);
    }


    // --- 8.7 更新吸入缩小飞升动画 ---
    for (let i = suckingAnimations.length - 1; i >= 0; i--) {
        const sa = suckingAnimations[i];
        sa.progress += dt * 4.5;
        if (sa.progress >= 1) {
            suckingAnimations.splice(i, 1);
        }
    }

    // --- 8.8 更新粒子与浮动文字 ---
    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
            particles.splice(i, 1);
            continue;
        }
        if (pt.isRing) {
            pt.size += dt * 20;
        } else {
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
        }
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.life -= dt;
        ft.y -= 28 * dt;
        if (ft.life <= 0) {
            floatingTexts.splice(i, 1);
        }
    }

    // --- 8.9 刷新 HUD 与小地图雷达 ---
    renderer.updateHUD();
    renderer.renderRadar();
}

// ----------------------------------------------------------------------------
// 11. 胜负结算与模态框控制
// ----------------------------------------------------------------------------
const overlayModal = document.getElementById('overlayModal');
const modalTitle = document.getElementById('modalTitle');
const modalSubtitle = document.getElementById('modalSubtitle');
const btnStartGame = document.getElementById('btnStartGame');
const btnRestartStage = document.getElementById('btnRestartStage');

function handleStageVictory() {
    audio.stopBeam();
    if (gameState.stageIndex < STAGES.length - 1) {
        gameState.status = 'VICTORY';
        modalTitle.textContent = `STAGE ${STAGES[gameState.stageIndex].num} 攻克！`;
        modalSubtitle.innerHTML = `敌军指挥核心已摧毁！当前总得分：<span class="text-amber-300 font-bold">${gameState.score}</span><br>已洗脑捕获 <span class="text-cyan-300 font-bold">${gameState.totalCaptured}</span> 个敌方单位，准备进军下一战区！`;
        btnStartGame.textContent = `进军 STAGE ${STAGES[gameState.stageIndex + 1].num}`;
        btnRestartStage.classList.add('hidden');
        overlayModal.classList.remove('hidden');
    } else {
        gameState.status = 'VICTORY';
        modalTitle.textContent = '全战役胜利通关！';
        modalSubtitle.innerHTML = `你驾驶武装飞碟平推了所有敌军防线！<br>最终荣耀得分：<span class="text-amber-300 font-black text-xl">${gameState.score}</span>`;
        btnStartGame.textContent = '开启新一轮征战';
        btnRestartStage.classList.add('hidden');
        overlayModal.classList.remove('hidden');
    }
}

function handleGameOver() {
    audio.stopBeam();
    gameState.status = 'GAMEOVER';
    modalTitle.textContent = '武装飞碟坠毁';
    modalSubtitle.innerHTML = `敌军防空火力击穿了护盾装甲！当前得分：<span class="text-amber-300 font-bold">${gameState.score}</span><br>提示：优先用牵引光束吸收防空导弹车或掩护友军推进！`;
    btnStartGame.textContent = '从第一关重新开始';
    btnRestartStage.classList.remove('hidden');
    overlayModal.classList.remove('hidden');
}

function togglePause() {
    if (gameState.status !== 'PLAYING') return;
    gameState.paused = !gameState.paused;
    if (gameState.paused) {
        audio.stopBeam();
        modalTitle.textContent = '战术暂停中';
        modalSubtitle.textContent = '随时调整部署策略，点击下方按钮返回战场。';
        btnStartGame.textContent = '继续战斗';
        btnRestartStage.classList.remove('hidden');
        overlayModal.classList.remove('hidden');
    } else {
        overlayModal.classList.add('hidden');
    }
}

// ----------------------------------------------------------------------------
// 12. 事件监听绑定
// ----------------------------------------------------------------------------
window.addEventListener('keydown', e => {
    keys[e.code] = true;

    if (gameState.status === 'PLAYING' && !gameState.paused) {
        if (e.code === 'Space' || e.code === 'KeyL' || e.code === 'KeyC') {
            e.preventDefault();
            deployUnitAtSlot(0);
        } else if (e.code.startsWith('Digit')) {
            const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
            if (idx >= 0 && idx < MAX_CAPTURE_TYPES) {
                deployUnitAtSlot(idx);
            }
        } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
            deployAllCaptured();
        } else if (e.code === 'KeyQ') {
            cycleTacticalOrder(-1);
        } else if (e.code === 'KeyE') {
            cycleTacticalOrder(1);
        } else if (e.code === 'Escape' || e.code === 'KeyP') {
            togglePause();
        }
    } else if (gameState.paused && (e.code === 'Escape' || e.code === 'KeyP')) {
        togglePause();
    }
});

window.addEventListener('keyup', e => {
    keys[e.code] = false;
});

canvas.addEventListener('mousemove', e => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
});

canvas.addEventListener('mousedown', e => {
    if (gameState.status !== 'PLAYING' || gameState.paused) return;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
    if (e.button === 0) mouse.leftDown = true;
    if (e.button === 2) mouse.rightDown = true;
});

window.addEventListener('mouseup', e => {
    if (e.button === 0) mouse.leftDown = false;
    if (e.button === 2) mouse.rightDown = false;
});

canvas.addEventListener('contextmenu', e => e.preventDefault());

// 移动端触控拖动飞碟
canvas.addEventListener('touchstart', e => {
    if (gameState.status !== 'PLAYING' || gameState.paused) return;
    const t = e.touches[0];
    touchState.active = true;
    touchState.lastX = t.clientX;
    touchState.lastY = t.clientY;
}, { passive: true });

canvas.addEventListener('touchmove', e => {
    if (!touchState.active || gameState.status !== 'PLAYING' || gameState.paused) return;
    const t = e.touches[0];
    const scale = getRenderScale();
    const dx = (t.clientX - touchState.lastX) / scale;
    const dy = (t.clientY - touchState.lastY) / scale;
    ufo.x = Math.max(45, Math.min(WORLD_WIDTH - 45, ufo.x + dx));
    ufo.y = Math.max(90, Math.min(STAGES[gameState.stageIndex].mapLength - 90, ufo.y + dy));
    touchState.lastX = t.clientX;
    touchState.lastY = t.clientY;
}, { passive: true });

canvas.addEventListener('touchend', () => {
    touchState.active = false;
});

const touchFireBtn = document.getElementById('touchFireBtn');
const touchBeamBtn = document.getElementById('touchBeamBtn');
touchFireBtn.addEventListener('touchstart', e => { e.preventDefault(); touchState.firing = true; });
touchFireBtn.addEventListener('touchend', e => { e.preventDefault(); touchState.firing = false; });
touchBeamBtn.addEventListener('touchstart', e => { e.preventDefault(); touchState.beaming = true; });
touchBeamBtn.addEventListener('touchend', e => { e.preventDefault(); touchState.beaming = false; });

// HUD 按钮事件
document.querySelectorAll('.order-btn').forEach(btn => {
    btn.addEventListener('click', () => setTacticalOrder(btn.getAttribute('data-order')));
});

document.getElementById('btnDeployAll').addEventListener('click', deployAllCaptured);

document.getElementById('btnAudio').addEventListener('click', () => {
    const isOn = audio.toggle();
    document.getElementById('audioIcon').textContent = isOn ? '🔊' : '🔇';
});

document.getElementById('btnPause').addEventListener('click', togglePause);

btnStartGame.addEventListener('click', () => {
    audio.init();
    audio.startBGM(() => gameState);
    if (gameState.paused) {
        togglePause();
        return;
    }
    if (gameState.status === 'VICTORY' && gameState.stageIndex < STAGES.length - 1) {
        loadStage(gameState.stageIndex + 1);
    } else {
        gameState.score = 0;
        gameState.totalCaptured = 0;
        gameState.totalDeployed = 0;
        ufo.capturedUnits = [];
        loadStage(0);
    }
    gameState.status = 'PLAYING';
    gameState.paused = false;
    overlayModal.classList.add('hidden');
});

btnRestartStage.addEventListener('click', () => {
    audio.init();
    audio.startBGM(() => gameState);
    loadStage(gameState.stageIndex);
    gameState.status = 'PLAYING';
    gameState.paused = false;
    overlayModal.classList.add('hidden');
});

// 画布自适应尺寸
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);

// ----------------------------------------------------------------------------
// 13. 主循环启动
// ----------------------------------------------------------------------------
let lastTimestamp = 0;
function gameLoop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000 || 0.016);
    lastTimestamp = timestamp;

    update(dt);
    renderer.render();

    requestAnimationFrame(gameLoop);
}

window.onload = function () {
    resizeCanvas();
    updateOrderButtonsUI();
    loadStage(0);
    requestAnimationFrame(gameLoop);
};
