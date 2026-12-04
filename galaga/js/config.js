/**
 * ============================================================================
 * GALAGA - 游戏常量、数值配置与关卡编排模块
 * 说明：游戏固定以 60 FPS 运行，所有标注“帧数”的参数均可按【60帧 = 1秒】换算。
 * ============================================================================
 */

// ==================== 1. 基础画布与帧率常量 ====================
export const W = 480;               // 逻辑画布宽度（px），影响所有水平边界、阵型居中与触屏坐标映射
export const H = 640;               // 逻辑画布高度（px），影响玩家出生高度、俯冲终点与光束长度
export const FPS_INTERVAL = 1000 / 60; // 目标帧间隔（约 16.67ms，即 60 FPS）

// 游戏有限状态机枚举（控制主循环在不同阶段的流程切换）
export const GAME_STATE = {
    TITLE: 'TITLE',                 // 标题开始界面（展示得分表，等待按开火键开始）
    STAGE_INTRO: 'STAGE_INTRO',     // 关卡开场提示阶段（显示 STAGE X / PLAYER 1 READY）
    PLAYING: 'PLAYING',             // 正常战斗游玩阶段
    CAPTURED_SEQ: 'CAPTURED_SEQ',   // 演出过场：玩家战机被牵引光束吸入 Boss 顶部
    RESCUE_SEQ: 'RESCUE_SEQ',       // 演出过场：击毁俯冲 Boss 后，被俘战机飞向玩家合体
    STAGE_CLEAR: 'STAGE_CLEAR',     // 关卡结算阶段（奖励关会在此显示命中数与奖励分）
    GAME_OVER: 'GAME_OVER'          // 游戏结束画面
};

// ==================== 2. 核心玩法与手感数值配置 ====================
export const GAME_CONFIG = {
    // --- 全局规则 ---
    initialLives: 3,                // 开局总生命数（1架场上操控 + 底部显示2架备用）
    extraLifeScore: 20000,          // 奖命阈值：单局累计达到该分数时奖励 1UP（每局触发一次）
    defaultHighScore: 30000,        // 首次游玩（无本地存档时）显示的默认最高分
    highScoreStorageKey: 'galaga_highscore', // localStorage 最高分存档键名

    // --- 玩家战机手感与火力 ---
    player: {
        y: H - 64,                  // 玩家战机在屏幕底部的固定垂直坐标
        speed: 4.3,                 // 键盘/虚拟按键左右移动速度（px/帧），调大更灵活，调小更稳健
        bulletSpeed: -10.5,         // 玩家子弹向上飞行速度（px/帧，负数代表向上），绝对值越大弹道越快
        singleMaxBullets: 2,        // 单机状态同屏最大子弹数（经典街机限制：打空或命中前不能连发第3发）
        dualMaxBullets: 4,          // 双机合体状态同屏最大子弹数（即左右两机各最多2发，共2轮齐射）
        dualOffsetX: 17,            // 双机合体后，左右两架战机相对中心点的水平偏移距离（px）
        respawnFrames: 110,         // 被击毁后的复活等待帧数（约 1.83 秒）
        capturedRespawnFrames: 60,  // 战机被 Boss 俘虏后，下一架备用机登场的等待帧数（1 秒）
        initialInvulnFrames: 120,   // 开局第一关入场时的无敌保护帧数（2 秒，无敌期间战机会闪烁）
        respawnInvulnFrames: 150,   // 阵亡复活后的无敌保护帧数（2.5 秒）
        dualHitInvulnFrames: 140,   // 双机状态下中弹损失一侧战机后的无敌保护帧数（约 2.33 秒）
        mergeInvulnFrames: 90       // 双机合体成功瞬间的无敌保护帧数（1.5 秒）
    },

    // --- 顶部敌机编队阵型与律动 ---
    formation: {
        startX: 72,                 // 阵型最左侧（第 0 列）基准 X 坐标
        colGap: 37,                 // 阵型相邻两列的水平间距（px）
        startY: 86,                 // 阵型最顶部（第 0 行 Boss 排）基准 Y 坐标
        rowGap: 32,                 // 阵型相邻两行的垂直间距（px）
        swayAmp: 24,                // 阵型整体左右往复摆动的最大幅度（px）
        swayFreq: 0.025,            // 阵型左右摆动速度（数值越大左右晃动越快）
        breathAmp: 4,               // 阵型呼吸扩张/收缩的幅度（px）
        breathFreq: 0.05            // 阵型呼吸律动频率
    },

    // --- 敌机属性与得分表 ---
    enemyTypes: {
        bee: {                      // 小黄蜂（前排杂兵）
            hp: 1,                  // 生命值（1发子弹击毁）
            formationScore: 50,     // 停留在顶部阵型中被击毁的得分
            divingScore: 100,       // 在俯冲攻击过程中被击毁的得分（双倍）
            color: '#FFE066'        // 击毁后飘字得分的颜色
        },
        butterfly: {                // 粉红蝴蝶（中排护卫）
            hp: 1,
            formationScore: 80,
            divingScore: 160,
            color: '#FF8BB8'
        },
        boss: {                     // 萌系小怪兽 Boss（顶排首领）
            hp: 2,                  // 生命值（2血：第1发击中从绿色变成蓝色，第2发击毁）
            formationScore: 150,
            divingScore: 800,       // 俯冲时击毁高额得分（也是解救被俘战机的关键时机）
            color: '#8CEEFF'
        }
    },

    // --- 奖励关 (Challenging Stage) 规则 ---
    challenge: {
        interval: 4,                // 奖励关出现频率：每隔几关出现一次（3 表示第 3、6、9... 关）
        totalEnemies: 40,           // 奖励关总计飞过的敌机数量（5波 × 8只）
        hitScore: 100,              // 奖励关每击落一只敌机的基础得分
        perfectBonus: 10000         // 奖励关 40 只全灭（PERFECT）时的额外大奖分数
    },

    // --- Boss 牵引光束捕获机制 ---
    tractorBeam: {
        triggerChance: 0.45,        // 当满足条件（单机且无被俘机）时，俯冲挑选 Boss 释放光束的概率（0~1）
        durationFrames: 155,        // 牵引光束持续开启的帧数（约 2.58 秒），调大更容易被吸或更容易打断
        captureHalfWidth: 34,       // 光束有效捕获的水平半宽判定范围（px），调大更容易吸住玩家
        dockOffsetY: -26            // 捕获成功后，被俘战机停靠在 Boss 头顶的垂直偏移量（px）
    },

    // --- 解救合体奖励 ---
    rescue: {
        mergeScore: 1000            // 击毁俯冲 Boss 并成功完成双机合体时的额外奖励分
    }
};

// ==================== 3. 关卡判断与敌机编队生成器 ====================

/** 判断当前关卡是否为奖励关 */
export function isChallengeStage(stg) {
    return stg % GAME_CONFIG.challenge.interval === 0;
}

/**
 * 创建单个敌机实体及其入场贝塞尔飞行路径
 * @param {string} type 敌机类型 ('boss' | 'butterfly' | 'bee')
 * @param {number} hp 初始血量
 * @param {number} homeX 归队后的阵型目标 X 坐标
 * @param {number} homeY 归队后的阵型目标 Y 坐标
 * @param {boolean} fromLeft 是否从屏幕左侧入场（false 则从右侧入场）
 * @param {number} stage 当前关卡数（影响入场飞行速度）
 * @param {boolean} isChallenge 是否为奖励关敌机（奖励关不归队，飞完轨迹直接飞出屏幕）
 * @param {number} challengeWave 奖励关波次索引（0~4，用于错开各波入场高度）
 */
export function createEnemy(type, hp, homeX, homeY, fromLeft, stage = 1, isChallenge = false, challengeWave = 0) {
    const startX = fromLeft ? -25 : W + 25;
    const startY = isChallenge ? (120 + challengeWave * 35) : -25;

    // 三次贝塞尔曲线 4 个控制点：p0(起点) -> p1(俯冲弯道1) -> p2(回环弯道2) -> p3(阵型归位点或离场点)
    const p0 = { x: startX, y: startY };
    const p1 = isChallenge
        ? { x: W * 0.5, y: H * 0.65 }
        : { x: fromLeft ? W * 0.25 : W * 0.75, y: H * 0.58 };
    const p2 = isChallenge
        ? { x: fromLeft ? W * 0.85 : W * 0.15, y: H * 0.22 }
        : { x: fromLeft ? W * 0.82 : W * 0.18, y: H * 0.45 };
    const p3 = isChallenge
        ? { x: fromLeft ? W + 40 : -40, y: 90 }
        : { x: homeX, y: homeY };

    return {
        type,
        hp,
        maxHp: hp,
        x: startX,
        y: startY,
        homeX,
        homeY,
        angle: Math.PI,
        mode: 'ENTERING',
        t: 0,
        // 入场飞行进度增量（每帧推进比例，关卡越高入场速度越快，上限额外增加 0.008）
        speed: isChallenge ? 0.011 : (0.014 + Math.min(stage * 0.001, 0.008)),
        path: [p0, p1, p2, p3],
        isChallenge,
        beamTimer: 0,
        beamPhase: 0,
        hasCaptured: false,
        escortBoss: null
    };
}

/**
 * 构建常规关卡的 40 机编队与分波入场时间表
 * 布局：第0行 4只Boss + 第1~2行 16只蝴蝶 + 第3~4行 20只蜜蜂
 */
export function buildNormalWaveQueue(stage) {
    const { startX, colGap, startY, rowGap } = GAME_CONFIG.formation;
    const { boss, butterfly, bee } = GAME_CONFIG.enemyTypes;
    const specs = [];

    for (let c = 3; c <= 6; c++) {
        specs.push({ type: 'boss', row: 0, col: c, hp: boss.hp });
    }
    for (let r = 1; r <= 2; r++) {
        for (let c = 1; c <= 8; c++) {
            specs.push({ type: 'butterfly', row: r, col: c, hp: butterfly.hp });
        }
    }
    for (let r = 3; r <= 4; r++) {
        for (let c = 0; c <= 9; c++) {
            specs.push({ type: 'bee', row: r, col: c, hp: bee.hp });
        }
    }

    // 分 5 个波次依次入场
    const waves = [
        { side: 'top-dual', list: specs.filter(s => (s.row === 1 && s.col >= 3 && s.col <= 6) || (s.row === 3 && s.col >= 3 && s.col <= 6)) },
        { side: 'left-loop', list: specs.filter(s => s.row === 0 || (s.row === 1 && (s.col <= 2 || s.col >= 7))) },
        { side: 'right-loop', list: specs.filter(s => s.row === 2) },
        { side: 'top-left', list: specs.filter(s => s.row === 3 && (s.col <= 2 || s.col >= 7)) },
        { side: 'top-right', list: specs.filter(s => s.row === 4) }
    ];

    const queue = [];
    waves.forEach((w, wIdx) => {
        w.list.forEach((item, i) => {
            const homeX = startX + item.col * colGap;
            const homeY = startY + item.row * rowGap;
            const fromLeft = (wIdx % 2 === 0) ? (i % 2 === 0) : (w.side.includes('left'));
            queue.push({
                // delay 控制每波间隔（115帧 ≈ 1.9秒）以及同波内前后两架飞机的间隔（9帧）
                delay: wIdx * 115 + i * 9,
                enemy: createEnemy(item.type, item.hp, homeX, homeY, fromLeft, stage, false)
            });
        });
    });
    return queue;
}

/**
 * 构建奖励关 (Challenging Stage) 的 5 波巡游编队时间表
 */
export function buildChallengeWaveQueue(stage) {
    const queue = [];
    for (let w = 0; w < 5; w++) {
        const type = w === 1 ? 'boss' : (w % 2 === 0 ? 'bee' : 'butterfly');
        const fromLeft = w % 2 === 0;
        for (let i = 0; i < 8; i++) {
            queue.push({
                // 每波间隔 135 帧，同波内每架间隔 10 帧
                delay: w * 135 + i * 10,
                enemy: createEnemy(type, 1, -100, -100, fromLeft, stage, true, w)
            });
        }
    }
    return queue;
}