// ----------------------------------------------------------------------------
    // 2. 游戏常量与兵种配置表
    // ----------------------------------------------------------------------------
    export const WORLD_WIDTH = 1800; // 战场横向逻辑宽度
    export const MAX_CAPTURE_SLOTS = 6;

    export const UNIT_TYPES = {
        INFANTRY: {
            id: 'INFANTRY',
            name: '突击步兵',
            icon: '🪖',
            maxHp: 30,
            speed: 58,
            range: 240,
            fireRate: 2,
            damage: 7,
            radius: 13,
            captureTime: 0.35, // 瞬吸
            score: 100
        },
        JEEP: {
            id: 'JEEP',
            name: '侦察吉普',
            icon: '🚙',
            maxHp: 65,
            speed: 98,
            range: 270,
            fireRate: 1.6,
            damage: 9,
            radius: 17,
            captureTime: 0.65, // 快吸
            score: 250
        },
        TANK: {
            id: 'TANK',
            name: '主战坦克',
            icon: '🛡️',
            maxHp: 170,
            speed: 44,
            range: 270,
            fireRate: 2.7,
            damage: 28,
            radius: 22,
            captureTime: 1.35, // 满血约1.35秒稳定吸入，打残仅需0.4秒
            score: 500
        },
        AA_TRUCK: {
            id: 'AA_TRUCK',
            name: '防空导弹车',
            icon: '🚀',
            maxHp: 95,
            speed: 55,
            range: 300,
            fireRate: 2.3,
            damage: 16,
            radius: 19,
            captureTime: 0.95, // 优先防空单位
            score: 400
        },
        TURRET: {
            id: 'TURRET',
            name: '重型防御炮塔',
            icon: '🏰',
            maxHp: 220,
            speed: 0,
            range: 300,
            fireRate: 2.2,
            damage: 22,
            radius: 24,
            captureTime: 999, // 固定建筑不可吸收
            score: 600
        }
    };

    
    export const STAGES = [
        {
            num: 1,
            name: '草原前线',
            mapLength: 3800,
            theme: 'GRASS',
            bgColor: '#1a2e22',
            gridColor: '#233d2d',
            roadColor: '#3f3b36',
            coreHp: 600,
            waves: [
                { y: 2800, attackDelay: 2,  counts: { INFANTRY: 2, JEEP: 2 } },
                { y: 2350, attackDelay: 6,  counts: { INFANTRY: 3, JEEP: 2, TANK: 1 } },
                { y: 1900, attackDelay: 12, counts: { INFANTRY: 3, TANK: 2, AA_TRUCK: 1 } },
                { y: 1450, attackDelay: 18, counts: { INFANTRY: 4, TANK: 2, AA_TRUCK: 2 } },
                { y: 1000, attackDelay: 25, counts: { TANK: 3, AA_TRUCK: 2, TURRET: 2 } },
                { y: 350,  attackDelay: 35, counts: { INFANTRY: 6, TANK: 3, AA_TRUCK: 2, TURRET: 4 } }
            ]
        },
        {
            num: 2,
            name: '沙漠要塞',
            mapLength: 4500,
            theme: 'DESERT',
            bgColor: '#3b2d1f',
            gridColor: '#4a3827',
            roadColor: '#5c4938',
            coreHp: 900,
            waves: [
                { y: 3500, attackDelay: 3,  counts: { JEEP: 2, INFANTRY: 3 } },
                { y: 3050, attackDelay: 8,  counts: { TANK: 2, JEEP: 2, AA_TRUCK: 1 } },
                { y: 2600, attackDelay: 14, counts: { INFANTRY: 4, TANK: 3, AA_TRUCK: 2 } },
                { y: 2150, attackDelay: 20, counts: { TANK: 3, AA_TRUCK: 2, TURRET: 2 } },
                { y: 1700, attackDelay: 28, counts: { INFANTRY: 6, TANK: 3, AA_TRUCK: 2 } },
                { y: 1150, attackDelay: 36, counts: { TANK: 4, AA_TRUCK: 3, TURRET: 3 } },
                { y: 350,  attackDelay: 45, counts: { INFANTRY: 8, TANK: 5, AA_TRUCK: 3, TURRET: 4 } }
            ]
        },
        {
            num: 3,
            name: '钢铁基地',
            mapLength: 5200,
            theme: 'STEEL',
            bgColor: '#181e29',
            gridColor: '#222b3a',
            roadColor: '#334155',
            coreHp: 1300,
            waves: [
                { y: 4200, attackDelay: 3,  counts: { TANK: 1, JEEP: 3, AA_TRUCK: 2 } },
                { y: 3700, attackDelay: 9,  counts: { INFANTRY: 4, TANK: 3, AA_TRUCK: 2 } },
                { y: 3200, attackDelay: 16, counts: { TANK: 3, AA_TRUCK: 3, TURRET: 2 } },
                { y: 2700, attackDelay: 23, counts: { INFANTRY: 6, TANK: 4, AA_TRUCK: 3 } },
                { y: 2200, attackDelay: 30, counts: { TANK: 5, AA_TRUCK: 3, TURRET: 3 } },
                { y: 1650, attackDelay: 38, counts: { INFANTRY: 8, TANK: 5, AA_TRUCK: 4 } },
                { y: 1050, attackDelay: 46, counts: { TANK: 6, AA_TRUCK: 4, TURRET: 3 } },
                { y: 350,  attackDelay: 55, counts: { INFANTRY: 10, TANK: 6, AA_TRUCK: 5, TURRET: 4 } }
            ]
        }
    ];

