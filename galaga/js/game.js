/**
 * ============================================================================
 * GALAGA - 游戏核心状态、敌机 AI、碰撞判定与主循环模块
 * ============================================================================
 */

import { RetroAudio } from './audio.js';
import {
    W,
    H,
    FPS_INTERVAL,
    GAME_STATE,
    GAME_CONFIG,
    isChallengeStage,
    buildNormalWaveQueue,
    buildChallengeWaveQueue
} from './config.js';
import { GameRenderer } from './renderer.js';
import { setupInput } from './input.js';
import { ShareResultModal } from './share.js';

const canvas = document.getElementById('gameCanvas');
const audio = new RetroAudio();
const renderer = new GameRenderer(canvas, W, H);

const keys = {
    left: false,
    right: false,
    fire: false
};

const touchState = {
    enabled: true,
    active: false,
    pointerId: null,
    lastCanvasX: 0,
    fireCooldown: 0
};

let state = GAME_STATE.TITLE;
let score = 0;
let highScore = parseInt(
    localStorage.getItem(GAME_CONFIG.highScoreStorageKey) || String(GAME_CONFIG.defaultHighScore),
    10
);
let extraLifeAwarded = false;
let stage = 1;
let lives = GAME_CONFIG.initialLives;
let paused = false;
let globalTick = 0;
let stateTimer = 0;

// 萌系星空与爱心装饰粒子
const stars = Array.from({ length: 65 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    speed: 0.55 + Math.random() * 1.9,
    size: 5 + Math.random() * 7,
    isHeart: Math.random() < 0.28,
    color: ['#FF9EC4', '#9CEBFF', '#FFE28A', '#FFFFFF', '#D4A5FF'][Math.floor(Math.random() * 5)],
    blinkOffset: Math.random() * 60
}));

const player = {
    x: W / 2,
    y: GAME_CONFIG.player.y,
    speed: GAME_CONFIG.player.speed,
    isDual: false,
    alive: true,
    invulnTimer: 0,
    respawnTimer: 0,
    capturedLocked: false
};

let playerBullets = [];
let enemyBullets = [];
let enemies = [];
let particles = [];
let floatingTexts = [];
let capturedShip = null;

let formationSway = 0;
let formationBreath = 0;
let waveSpawnQueue = [];
let waveTimer = 0;
let attackTimer = 140;
let challengeHits = 0;
let challengeTotal = GAME_CONFIG.challenge.totalEnemies;

let totalEnemiesKilled = 0;
let reachedNewRecord = false;

const resultModal = new ShareResultModal(() => {
    startNewGame();
});

// ==================== 辅助函数与路径数学 ====================
function addScore(pts, x = null, y = null, color = '#FFFFFF') {
    score += pts;
    if (score > highScore) {
        reachedNewRecord = true;
        highScore = score;
        localStorage.setItem(GAME_CONFIG.highScoreStorageKey, highScore.toString());
    }
    if (!extraLifeAwarded && score >= GAME_CONFIG.extraLifeScore) {
        extraLifeAwarded = true;
        lives++;
        audio.extraLife();
        spawnFloatingText('1UP!', player.x, player.y - 30, '#8CEEFF');
    }
    if (x !== null && y !== null) {
        spawnFloatingText(pts.toString(), x, y, color);
    }
}

function spawnFloatingText(text, x, y, color = '#FFF') {
    floatingTexts.push({
        text,
        x,
        y,
        color,
        life: 55
    });
}

function spawnExplosion(x, y, isBig = false) {
    const colors = ['#FF85B3', '#FFE27A', '#FFFFFF', '#FFB38A', '#8CEEFF', '#D6A8FF'];
    const count = isBig ? 30 : 16;
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = (isBig ? 1.4 : 0.9) + Math.random() * (isBig ? 4.2 : 3.0);
        particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: (isBig ? 9 : 7) + Math.random() * 4,
            isHeart: i % 2 === 0,
            color: colors[Math.floor(Math.random() * colors.length)],
            life: (isBig ? 36 : 24) + Math.random() * 14
        });
    }
}

function cubicBezier(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    return {
        x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
        y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
    };
}

// ==================== 关卡初始化 ====================
function initStage(stg) {
    stage = stg;
    enemies = [];
    enemyBullets = [];
    playerBullets = [];
    waveTimer = 0;
    attackTimer = 140;
    challengeHits = 0;
    challengeTotal = GAME_CONFIG.challenge.totalEnemies;

    waveSpawnQueue = isChallengeStage(stage)
        ? buildChallengeWaveQueue(stage)
        : buildNormalWaveQueue(stage);
}

// ==================== 玩家动作与状态控制 ====================
function firePlayerWeapon() {
    if (!player.alive || player.capturedLocked) return;
    if (state !== GAME_STATE.PLAYING && state !== GAME_STATE.STAGE_INTRO) return;

    const { singleMaxBullets, dualMaxBullets, bulletSpeed, dualOffsetX } = GAME_CONFIG.player;
    const maxBullets = player.isDual ? dualMaxBullets : singleMaxBullets;
    if (playerBullets.length >= maxBullets) return;

    audio.shoot();
    if (player.isDual) {
        playerBullets.push({ x: player.x - dualOffsetX, y: player.y - 18, vy: bulletSpeed });
        playerBullets.push({ x: player.x + dualOffsetX, y: player.y - 18, vy: bulletSpeed });
    } else {
        playerBullets.push({ x: player.x, y: player.y - 18, vy: bulletSpeed });
    }
}

function movePlayerByDelta(deltaX) {
    if (!player.alive || player.capturedLocked) return;
    const halfW = player.isDual ? 34 : 18;
    player.x = Math.max(halfW + 8, Math.min(W - halfW - 8, player.x + deltaX));
}

function startNewGame() {
    audio.init();
    score = 0;
    extraLifeAwarded = false;
    lives = GAME_CONFIG.initialLives;
    stage = 1;
    paused = false;
    const btnPause = document.getElementById('btn-pause');
    if (btnPause) {
        btnPause.classList.remove('active');
        btnPause.textContent = 'PAUSE';
    }
    player.x = W / 2;
    player.y = GAME_CONFIG.player.y;
    player.isDual = false;
    player.alive = true;
    player.capturedLocked = false;
    player.invulnTimer = GAME_CONFIG.player.initialInvulnFrames;
    capturedShip = null;
    particles = [];
    floatingTexts = [];

    state = GAME_STATE.STAGE_INTRO;
    stateTimer = 135;
    audio.playStartTheme();
    initStage(1);
    totalEnemiesKilled = 0;
    reachedNewRecord = false;
    resultModal.hide();
}

function togglePause() {
    if (state === GAME_STATE.TITLE || state === GAME_STATE.GAME_OVER) return;
    paused = !paused;
    const btnPause = document.getElementById('btn-pause');
    if (btnPause) {
        btnPause.classList.toggle('active', paused);
        btnPause.textContent = paused ? 'RESUME' : 'PAUSE';
    }
    if (paused) audio.stopTractorBeam();
}

// ==================== 敌机俯冲与牵引光束 AI ====================
function triggerEnemyDive() {
    const candidates = enemies.filter(e => e.mode === 'FORMATION');
    if (candidates.length === 0) return;

    const bosses = candidates.filter(e => e.type === 'boss');
    const canTractor =
        bosses.length > 0 &&
        !player.isDual &&
        !capturedShip &&
        player.alive &&
        Math.random() < GAME_CONFIG.tractorBeam.triggerChance;

    if (canTractor) {
        const boss = bosses[Math.floor(Math.random() * bosses.length)];
        startTractorDive(boss);
        return;
    }

    const leader = candidates[Math.floor(Math.random() * candidates.length)];
    startAttackDive(leader);

    if (leader.type === 'boss') {
        const wingmen = candidates.filter(e => e.type === 'butterfly' && Math.abs(e.homeX - leader.homeX) < 90);
        wingmen.slice(0, 2).forEach((w, idx) => {
            startAttackDive(w, (idx === 0 ? -28 : 28));
        });
    }
}

function startAttackDive(enemy, offsetX = 0) {
    enemy.mode = 'DIVING';
    enemy.t = 0;
    enemy.speed = 0.0115 + Math.min(stage * 0.0012, 0.008);
    audio.dive();

    const targetX = Math.max(40, Math.min(W - 40, player.x + offsetX));
    const dir = enemy.x < W / 2 ? 1 : -1;

    enemy.path = [
        { x: enemy.x, y: enemy.y },
        { x: enemy.x + dir * 130, y: enemy.y + 160 },
        { x: targetX - dir * 90, y: H - 170 },
        { x: targetX, y: H + 35 }
    ];
    enemy.firedCount = 0;
}

function startTractorDive(boss) {
    boss.mode = 'TRACTOR_BEAM';
    boss.beamPhase = 0;
    boss.beamTimer = 0;
    boss.t = 0;
    boss.speed = 0.013;
    audio.dive();

    const targetX = Math.max(75, Math.min(W - 75, player.x));
    boss.path = [
        { x: boss.x, y: boss.y },
        { x: boss.x + (boss.x < targetX ? 70 : -70), y: boss.y + 120 },
        { x: targetX, y: H - 220 },
        { x: targetX, y: H - 195 }
    ];
}

// ==================== 核心主循环逻辑更新 ====================
function update() {
    globalTick++;

    stars.forEach(s => {
        s.y += s.speed;
        if (s.y > H) {
            s.y = 0;
            s.x = Math.random() * W;
        }
    });

    particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
    });
    particles = particles.filter(p => p.life > 0);

    floatingTexts.forEach(ft => {
        ft.y -= 0.7;
        ft.life--;
    });
    floatingTexts = floatingTexts.filter(ft => ft.life > 0);

    if (paused) return;

    if (state === GAME_STATE.TITLE || state === GAME_STATE.GAME_OVER) {
        return;
    }

    if (state === GAME_STATE.STAGE_INTRO) {
        stateTimer--;
        updatePlayerMovement();
        if (stateTimer <= 0) {
            state = GAME_STATE.PLAYING;
        }
        return;
    }

    if (state === GAME_STATE.CAPTURED_SEQ) {
        updateCapturedSequence();
        return;
    }

    if (state === GAME_STATE.RESCUE_SEQ) {
        updateRescueSequence();
        return;
    }

    if (state === GAME_STATE.STAGE_CLEAR) {
        stateTimer--;
        if (stateTimer <= 0) {
            state = GAME_STATE.STAGE_INTRO;
            stateTimer = 95;
            initStage(stage + 1);
        }
        return;
    }

    updatePlayerMovement();
    updateBullets();
    updateWaveSpawning();
    updateEnemies();
    updateCapturedShip();
    checkStageCompletion();
}

function updatePlayerMovement() {
    if (!player.alive) {
        player.respawnTimer--;
        if (player.respawnTimer <= 0) {
            if (lives > 0) {
                player.alive = true;
                player.isDual = false;
                player.x = W / 2;
                player.invulnTimer = GAME_CONFIG.player.respawnInvulnFrames;
            } else {
                state = GAME_STATE.GAME_OVER;
                audio.stopTractorBeam();
                // 先渲染一帧干净的战场画面（不含默认 GAME OVER 黑框）再截图
                renderer.render({
                    state: GAME_STATE.PLAYING,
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
                    lives: 0,
                    stage,
                    paused: false,
                    challengeHits,
                    challengeTotal,
                    isChallengeStage
                });
                resultModal.show({
                    gameCanvas: canvas,
                    score,
                    highScore,
                    stage,
                    kills: totalEnemiesKilled,
                    isNewRecord: reachedNewRecord
                });
            }
        }
        return;
    }

    if (player.invulnTimer > 0) player.invulnTimer--;

    if (!player.capturedLocked) {
        const halfW = player.isDual ? 34 : 18;
        if (keys.left) player.x = Math.max(halfW + 8, player.x - player.speed);
        if (keys.right) player.x = Math.min(W - halfW - 8, player.x + player.speed);

        if (touchState.enabled && touchState.active) {
            if (touchState.fireCooldown > 0) {
                touchState.fireCooldown--;
            } else {
                firePlayerWeapon();
                touchState.fireCooldown = 10;
            }
        }
    }
}

function updateBullets() {
    for (let i = playerBullets.length - 1; i >= 0; i--) {
        const b = playerBullets[i];
        b.y += b.vy;
        if (b.y < -10) {
            playerBullets.splice(i, 1);
            continue;
        }

        let hit = false;

        if (capturedShip && capturedShip.state === 'CAPTURED') {
            if (Math.abs(b.x - capturedShip.x) < 16 && Math.abs(b.y - capturedShip.y) < 16) {
                spawnExplosion(capturedShip.x, capturedShip.y, true);
                audio.enemyExplode();
                capturedShip = null;
                hit = true;
            }
        }

        if (!hit) {
            for (let j = enemies.length - 1; j >= 0; j--) {
                const e = enemies[j];
                const hitRadius = e.type === 'boss' ? 18 : 15;
                if (Math.abs(b.x - e.x) < hitRadius && Math.abs(b.y - e.y) < hitRadius) {
                    hit = true;
                    e.hp--;
                    if (e.hp <= 0) {
                        handleEnemyDestroyed(e, j);
                    } else {
                        audio.bossHit();
                    }
                    break;
                }
            }
        }

        if (hit) {
            playerBullets.splice(i, 1);
        }
    }

    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const eb = enemyBullets[i];
        eb.x += eb.vx;
        eb.y += eb.vy;
        if (eb.y > H + 15 || eb.x < -15 || eb.x > W + 15) {
            enemyBullets.splice(i, 1);
            continue;
        }

        if (player.alive && player.invulnTimer <= 0 && !player.capturedLocked) {
            if (checkPlayerHit(eb.x, eb.y, 6)) {
                enemyBullets.splice(i, 1);
                killPlayer(eb.x);
            }
        }
    }
}

function checkPlayerHit(hx, hy, radius) {
    const offset = GAME_CONFIG.player.dualOffsetX;
    if (player.isDual) {
        const hitLeft = Math.abs(hx - (player.x - offset)) < (12 + radius) && Math.abs(hy - player.y) < (14 + radius);
        const hitRight = Math.abs(hx - (player.x + offset)) < (12 + radius) && Math.abs(hy - player.y) < (14 + radius);
        return hitLeft || hitRight;
    } else {
        return Math.abs(hx - player.x) < (12 + radius) && Math.abs(hy - player.y) < (14 + radius);
    }
}

function killPlayer(hitX = player.x) {
    audio.stopTractorBeam();
    audio.playerExplode();

    if (player.isDual) {
        spawnExplosion(hitX < player.x ? player.x - GAME_CONFIG.player.dualOffsetX : player.x + GAME_CONFIG.player.dualOffsetX, player.y, true);
        player.isDual = false;
        player.invulnTimer = GAME_CONFIG.player.dualHitInvulnFrames;
    } else {
        spawnExplosion(player.x, player.y, true);
        player.alive = false;
        lives--;
        player.respawnTimer = GAME_CONFIG.player.respawnFrames;
    }
}

function handleEnemyDestroyed(enemy, index) {
    audio.enemyExplode();
    spawnExplosion(enemy.x, enemy.y, enemy.type === 'boss');

    if (enemy.mode === 'TRACTOR_BEAM') {
        audio.stopTractorBeam();
    }

    const isDiving = enemy.mode !== 'FORMATION';
    const typeCfg = GAME_CONFIG.enemyTypes[enemy.type];
    const pts = enemy.isChallenge
        ? GAME_CONFIG.challenge.hitScore
        : (isDiving ? typeCfg.divingScore : typeCfg.formationScore);

    if (enemy.isChallenge) {
        challengeHits++;
    }

    totalEnemiesKilled++;
    addScore(pts, enemy.x, enemy.y, typeCfg.color);

    if (capturedShip && capturedShip.boss === enemy) {
        capturedShip.state = 'RESCUING';
        state = GAME_STATE.RESCUE_SEQ;
        audio.rescueMerge();
    }

    enemies.splice(index, 1);
}

function updateWaveSpawning() {
    if (waveSpawnQueue.length === 0) return;
    waveTimer++;
    for (let i = waveSpawnQueue.length - 1; i >= 0; i--) {
        if (waveTimer >= waveSpawnQueue[i].delay) {
            enemies.push(waveSpawnQueue[i].enemy);
            waveSpawnQueue.splice(i, 1);
        }
    }
}

function updateEnemies() {
    const { swayAmp, swayFreq, breathAmp, breathFreq } = GAME_CONFIG.formation;
    formationSway = Math.sin(globalTick * swayFreq) * swayAmp;
    formationBreath = Math.sin(globalTick * breathFreq) * breathAmp;

    if (waveSpawnQueue.length === 0 && !isChallengeStage(stage) && enemies.length > 0) {
        attackTimer--;
        if (attackTimer <= 0) {
            triggerEnemyDive();
            attackTimer = Math.max(75, 165 - stage * 12);
        }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];

        if (e.mode === 'ENTERING') {
            e.t += e.speed;
            if (e.t >= 1) {
                if (e.isChallenge) {
                    enemies.splice(i, 1);
                    continue;
                }
                e.mode = 'FORMATION';
                e.angle = 0;
            } else {
                const pos = cubicBezier(e.path[0], e.path[1], e.path[2], e.path[3], e.t);
                e.angle = Math.atan2(pos.y - e.y, pos.x - e.x) + Math.PI / 2;
                e.x = pos.x;
                e.y = pos.y;
            }
        } else if (e.mode === 'FORMATION') {
            const offsetFactor = (e.homeX - W / 2) / 150;
            const targetX = e.homeX + formationSway + offsetFactor * formationBreath;
            const targetY = e.homeY + Math.abs(offsetFactor) * (formationBreath * 0.5);
            e.x += (targetX - e.x) * 0.15;
            e.y += (targetY - e.y) * 0.15;
            e.angle = 0;
        } else if (e.mode === 'DIVING') {
            e.t += e.speed;
            if (e.firedCount === 0 && e.t > 0.35 && player.alive) {
                e.firedCount++;
                const ang = Math.atan2(player.y - e.y, player.x - e.x);
                const bSpd = 4.2 + Math.min(stage * 0.25, 2.0);
                enemyBullets.push({
                    x: e.x,
                    y: e.y + 10,
                    vx: Math.cos(ang) * bSpd,
                    vy: Math.sin(ang) * bSpd
                });
            }

            if (e.t >= 1) {
                e.y = -20;
                e.mode = 'RETURNING';
            } else {
                const pos = cubicBezier(e.path[0], e.path[1], e.path[2], e.path[3], e.t);
                e.angle = Math.atan2(pos.y - e.y, pos.x - e.x) + Math.PI / 2;
                e.x = pos.x;
                e.y = pos.y;
            }
        } else if (e.mode === 'TRACTOR_BEAM') {
            if (e.beamPhase === 0) {
                e.t += e.speed;
                if (e.t >= 1) {
                    e.beamPhase = 1;
                    e.beamTimer = GAME_CONFIG.tractorBeam.durationFrames;
                    e.angle = 0;
                    audio.startTractorBeam();
                } else {
                    const pos = cubicBezier(e.path[0], e.path[1], e.path[2], e.path[3], e.t);
                    e.angle = Math.atan2(pos.y - e.y, pos.x - e.x) + Math.PI / 2;
                    e.x = pos.x;
                    e.y = pos.y;
                }
            } else if (e.beamPhase === 1) {
                e.beamTimer--;
                if (player.alive && !player.isDual && player.invulnTimer <= 0 && !capturedShip) {
                    if (Math.abs(player.x - e.x) < GAME_CONFIG.tractorBeam.captureHalfWidth && player.y > e.y) {
                        audio.captured();
                        player.capturedLocked = true;
                        e.hasCaptured = true;
                        capturedShip = {
                            boss: e,
                            x: player.x,
                            y: player.y,
                            state: 'PULLING_UP',
                            spinAngle: 0
                        };
                        state = GAME_STATE.CAPTURED_SEQ;
                        return;
                    }
                }
                if (e.beamTimer <= 0) {
                    audio.stopTractorBeam();
                    e.beamPhase = 2;
                }
            } else if (e.beamPhase === 2) {
                e.mode = 'RETURNING';
            }
        } else if (e.mode === 'RETURNING') {
            const targetX = e.homeX + formationSway;
            const targetY = e.homeY;
            const dx = targetX - e.x;
            const dy = targetY - e.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 6) {
                e.mode = 'FORMATION';
                e.angle = 0;
            } else {
                e.x += (dx / dist) * 4.2;
                e.y += (dy / dist) * 4.2;
                e.angle = Math.atan2(dy, dx) + Math.PI / 2;
            }
        }

        if (player.alive && player.invulnTimer <= 0 && !player.capturedLocked) {
            if (checkPlayerHit(e.x, e.y, 12)) {
                killPlayer(e.x);
                if (e.mode === 'TRACTOR_BEAM') audio.stopTractorBeam();
                spawnExplosion(e.x, e.y);
                enemies.splice(i, 1);
            }
        }
    }
}

function updateCapturedSequence() {
    if (!capturedShip) {
        state = GAME_STATE.PLAYING;
        return;
    }
    const boss = capturedShip.boss;
    const targetY = boss.y + GAME_CONFIG.tractorBeam.dockOffsetY;

    capturedShip.x += (boss.x - capturedShip.x) * 0.1;
    capturedShip.y -= 2.4;
    capturedShip.spinAngle += 0.28;

    if (capturedShip.y <= targetY) {
        capturedShip.y = targetY;
        capturedShip.spinAngle = 0;
        capturedShip.state = 'CAPTURED';

        boss.mode = 'RETURNING';
        player.capturedLocked = false;
        player.alive = false;
        lives--;
        player.respawnTimer = GAME_CONFIG.player.capturedRespawnFrames;
        state = GAME_STATE.PLAYING;
    }
}

function updateRescueSequence() {
    if (!capturedShip) {
        state = GAME_STATE.PLAYING;
        return;
    }

    const targetPlayerX = Math.max(55, Math.min(W - 55, player.x));
    player.x += (targetPlayerX - player.x) * 0.15;

    const dockX = player.x + GAME_CONFIG.player.dualOffsetX;
    const dockY = player.y;

    const dx = dockX - capturedShip.x;
    const dy = dockY - capturedShip.y;
    const dist = Math.hypot(dx, dy);

    capturedShip.spinAngle += 0.25;

    if (dist < 6) {
        player.x = (player.x + capturedShip.x) / 2;
        player.isDual = true;
        player.invulnTimer = GAME_CONFIG.player.mergeInvulnFrames;
        capturedShip = null;
        addScore(GAME_CONFIG.rescue.mergeScore, player.x, player.y - 35, '#8CEEFF');
        state = GAME_STATE.PLAYING;
    } else {
        capturedShip.x += (dx / dist) * 4.5;
        capturedShip.y += (dy / dist) * 4.5;
    }
}

function updateCapturedShip() {
    if (!capturedShip) return;

    if (capturedShip.state === 'CAPTURED') {
        const boss = capturedShip.boss;
        capturedShip.x = boss.x;
        capturedShip.y = boss.y + GAME_CONFIG.tractorBeam.dockOffsetY;
        capturedShip.spinAngle = boss.angle;
    } else if (capturedShip.state === 'ROGUE_DIVE') {
        capturedShip.y += capturedShip.vy;
        capturedShip.spinAngle = Math.PI;
        if (player.alive && player.invulnTimer <= 0 && checkPlayerHit(capturedShip.x, capturedShip.y, 12)) {
            killPlayer(capturedShip.x);
            spawnExplosion(capturedShip.x, capturedShip.y);
            capturedShip = null;
            return;
        }
        if (capturedShip.y > H + 30) {
            capturedShip = null;
        }
    }
}

function checkStageCompletion() {
    if (waveSpawnQueue.length === 0 && enemies.length === 0 && !capturedShip) {
        if (isChallengeStage(stage)) {
            const bonus = challengeHits === challengeTotal
                ? GAME_CONFIG.challenge.perfectBonus
                : challengeHits * GAME_CONFIG.challenge.hitScore;
            addScore(bonus);
            audio.stageClear();
            state = GAME_STATE.STAGE_CLEAR;
            stateTimer = 170;
        } else {
            audio.stageClear();
            state = GAME_STATE.STAGE_CLEAR;
            stateTimer = 90;
        }
    }
}

// ==================== 启动输入绑定与 60FPS 主循环 ====================
setupInput({
    canvas,
    W,
    keys,
    touchState,
    audio,
    game: {
        isTitleOrGameOver: () =>
            (state === GAME_STATE.TITLE || state === GAME_STATE.GAME_OVER) && !resultModal.isVisible(),
        isPaused: () => paused,
        startNewGame,
        firePlayerWeapon,
        movePlayerByDelta,
        togglePause
    }
});

let lastTime = 0;

function gameLoop(timestamp) {
    requestAnimationFrame(gameLoop);
    if (!lastTime) lastTime = timestamp;
    const elapsed = timestamp - lastTime;

    if (elapsed >= FPS_INTERVAL) {
        lastTime = timestamp - (elapsed % FPS_INTERVAL);
        update();
        renderer.render({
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
        });
    }
}

requestAnimationFrame(gameLoop);