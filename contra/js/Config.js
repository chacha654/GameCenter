// 游戏与绘制共用配置
export const W = 1200;
export const H = 800;
export const TILE = 40;
export const ROWS = 20;

export const WEAPONS = {
    R: { name: 'RIFLE',    code: 'R', cooldown: 0.16, speed: 780,  color: '#fef08a', radius: 5,  damage: 1.0 },
    M: { name: 'MACHINE',  code: 'M', cooldown: 0.09, speed: 920,  color: '#38bdf8', radius: 6,  damage: 1.2 },
    S: { name: 'SPREAD',   code: 'S', cooldown: 0.22, speed: 760,  color: '#f97316', radius: 7,  damage: 1.0 },
    L: { name: 'LASER',    code: 'L', cooldown: 0.24, speed: 1220, color: '#f43f5e', radius: 7,  damage: 2.5 },
    F: { name: 'FIREBALL', code: 'F', cooldown: 0.19, speed: 700,  color: '#fb923c', radius: 10, damage: 2.2 }
};
