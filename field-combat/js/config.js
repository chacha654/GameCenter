// ----------------------------------------------------------------------------
    // 2. 游戏常量与兵种配置表
    // ----------------------------------------------------------------------------
    export const WORLD_WIDTH = 1200; // 战场横向逻辑宽度
    export const MAX_CAPTURE_SLOTS = 6;

    export const UNIT_TYPES = {
        INFANTRY: {
            id: 'INFANTRY',
            name: '突击步兵',
            icon: '🪖',
            maxHp: 30,
            speed: 58,
            range: 175,
            fireRate: 0.75,
            damage: 7,
            radius: 13,
            captureTime: 0.35, // 瞬吸
            canTargetAir: false,
            score: 100
        },
        JEEP: {
            id: 'JEEP',
            name: '侦察吉普',
            icon: '🚙',
            maxHp: 65,
            speed: 98,
            range: 210,
            fireRate: 0.42,
            damage: 9,
            radius: 17,
            captureTime: 0.65, // 快吸
            canTargetAir: true,
            score: 250
        },
        TANK: {
            id: 'TANK',
            name: '主战坦克',
            icon: '🛡️',
            maxHp: 170,
            speed: 44,
            range: 255,
            fireRate: 1.35,
            damage: 28,
            radius: 22,
            captureTime: 1.35, // 满血约1.35秒稳定吸入，打残仅需0.4秒
            canTargetAir: false,
            score: 500
        },
        AA_TRUCK: {
            id: 'AA_TRUCK',
            name: '防空导弹车',
            icon: '🚀',
            maxHp: 95,
            speed: 55,
            range: 310,
            fireRate: 1.15,
            damage: 16,
            radius: 19,
            captureTime: 0.95, // 优先防空单位
            canTargetAir: true,
            score: 400
        },
        TURRET: {
            id: 'TURRET',
            name: '重型防御炮塔',
            icon: '🏰',
            maxHp: 220,
            speed: 0,
            range: 290,
            fireRate: 1.1,
            damage: 22,
            radius: 24,
            captureTime: 999, // 固定建筑不可吸收
            canTargetAir: true,
            score: 600
        }
    };

    export const STAGES = [
        {
            num: 1,
            name: '草原前线',
            mapLength: 2600,
            theme: 'GRASS',
            bgColor: '#1a2e22',
            gridColor: '#233d2d',
            roadColor: '#3f3b36',
            coreHp: 600,
            waves: [
                { y: 2100, counts: { INFANTRY: 5, JEEP: 2 } },
                { y: 1650, counts: { INFANTRY: 5, JEEP: 2, TANK: 1 } },
                { y: 1200, counts: { INFANTRY: 6, TANK: 2, AA_TRUCK: 1 } },
                { y: 750,  counts: { TANK: 2, AA_TRUCK: 2, TURRET: 2 } },
                { y: 400,  counts: { INFANTRY: 6, TANK: 2, AA_TRUCK: 2 } }
            ]
        },
        {
            num: 2,
            name: '沙漠要塞',
            mapLength: 3000,
            theme: 'DESERT',
            bgColor: '#3b2d1f',
            gridColor: '#4a3827',
            roadColor: '#5c4938',
            coreHp: 900,
            waves: [
                { y: 2500, counts: { JEEP: 4, INFANTRY: 5 } },
                { y: 2050, counts: { TANK: 2, JEEP: 3, AA_TRUCK: 1 } },
                { y: 1550, counts: { TANK: 3, AA_TRUCK: 2, TURRET: 2 } },
                { y: 1050, counts: { INFANTRY: 8, TANK: 3, AA_TRUCK: 2 } },
                { y: 550,  counts: { TANK: 4, AA_TRUCK: 3, TURRET: 3 } }
            ]
        },
        {
            num: 3,
            name: '钢铁基地',
            mapLength: 3400,
            theme: 'STEEL',
            bgColor: '#181e29',
            gridColor: '#222b3a',
            roadColor: '#334155',
            coreHp: 1300,
            waves: [
                { y: 2900, counts: { TANK: 2, JEEP: 4, AA_TRUCK: 2 } },
                { y: 2350, counts: { TANK: 3, AA_TRUCK: 3, TURRET: 2 } },
                { y: 1800, counts: { INFANTRY: 8, TANK: 4, AA_TRUCK: 3 } },
                { y: 1200, counts: { TANK: 5, AA_TRUCK: 3, TURRET: 4 } },
                { y: 600,  counts: { TANK: 5, AA_TRUCK: 4, TURRET: 4 } }
            ]
        }
    ];
