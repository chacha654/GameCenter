
"use strict";
// ==========================================
// 画布尺寸配置
// ==========================================

const CANVAS_WIDTH = 1200;
const CANVAS_HEIGHT = 800;

const CONFIG = {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,

    player: {
        width: 42,
        height: 44,
        speed: 360,
        hp: 3,
        invulnerabilityTime: 1.2,
        shootInterval: 0.3
    },

    bullet: {
        width: 5,
        height: 18,
        speed: 650
    },

    enemy: {
        width: 38,
        height: 34,
        minSpeed: 100,
        maxSpeed: 160,
        spawnInterval: 0.9,
        score: 100
    },

    background: {
        starCount: 90,
        starSpeed: 45
    }


};


const ENEMY_TYPES = {
    normal: {
        width: 38,
        height: 34,
        hp: 1,
        speed: 150,
        score: 100
    },

    fast: {
        width: 30,
        height: 28,
        hp: 1,
        speed: 240,
        score: 150
    },

    heavy: {
        width: 54,
        height: 48,
        hp: 4,
        speed: 85,
        score: 300
    }
};


// ==========================================
// 关卡配置
// ==========================================

const LEVEL_CONFIG = [
    {
        minLevel: 1,
        directions: ["top"],
        enemyTypes: ["normal"],
        movements: ["straight"]
    },

    {
        minLevel: 6,
        directions: ["top", "left"],
        enemyTypes: ["normal", "fast"],
        movements: ["straight", "sine"]
    },

    {
        minLevel: 11,
        directions: ["top", "left", "right"],
        enemyTypes: ["normal", "fast", "heavy"],
        movements: ["straight", "sine", "chase"]
    },

    {
        minLevel: 16,
        directions: ["top", "left", "right", "bottom"],
        enemyTypes: ["normal", "fast", "heavy"],
        movements: ["straight", "sine", "chase", "orbit"]
    }
];



// ==========================================
// 2. 子弹类
// ==========================================

class Bullet {
    constructor(x, y) {
        // x、y 均为子弹中心坐标
        this.x = x;
        this.y = y;

        this.width = CONFIG.bullet.width;
        this.height = CONFIG.bullet.height;
        this.speed = CONFIG.bullet.speed;

        this.active = true;
    }

    update(dt) {
        this.y -= this.speed * dt;

        if (this.y < -30) {
            this.active = false;
        }
    }

    draw(ctx) {
        ctx.fillStyle = "#65eaff";
        ctx.shadowColor = "#00cfff";
        ctx.shadowBlur = 12;

        // 根据中心坐标计算左上角
        ctx.fillRect(
            this.x - this.width / 2,
            this.y - this.height / 2,
            this.width,
            this.height
        );

        ctx.shadowBlur = 0;
    }
}


// ==========================================
// 3. 玩家类
// ==========================================

class Player {
    constructor(game) {
        this.game = game;

        this.x = CONFIG.width / 2;
        this.y = CONFIG.height - 100;

        this.width = CONFIG.player.width;
        this.height = CONFIG.player.height;

        this.speed = CONFIG.player.speed;

        this.hp = CONFIG.player.hp;
        this.maxHp = CONFIG.player.hp;

        this.invulnerabilityTime = 0;
        this.shootTimer = 0;

        this.bullets = [];
    }

    update(dt) {
        if (this.hp <= 0) return;


        // --------------------------
        // 键盘、手柄、鼠标移动
        // --------------------------

        let move = 0;

        // 键盘优先
        if (
            this.game.keys["ArrowLeft"] ||
            this.game.keys["KeyA"]
        ) {
            move -= 1;
        }

        if (
            this.game.keys["ArrowRight"] ||
            this.game.keys["KeyD"]
        ) {
            move += 1;
        }

        // 手柄
        if (move === 0 && this.game.gamepadMove !== 0) {
            move = this.game.gamepadMove;
        }

        if (move !== 0) {
            this.x += move * this.speed * dt;
        } else if (this.game.pointer.active) {
            // 鼠标 / 触屏
            const targetX = this.game.pointer.x;
            const difference = targetX - this.x;
            const maxMove = this.speed * dt;

            if (Math.abs(difference) <= maxMove) {
                this.x = targetX;
            } else {
                this.x += Math.sign(difference) * maxMove;
            }
        }

        // 限制玩家移动范围
        const halfWidth = this.width / 2;

        this.x = Math.max(
            halfWidth,
            Math.min(CONFIG.width - halfWidth, this.x)
        );


        // --------------------------
        // 自动射击
        // --------------------------

        this.shootTimer -= dt;

        if (this.shootTimer <= 0) {
            this.shoot();
            this.shootTimer = CONFIG.player.shootInterval;
        }

        // --------------------------
        // 无敌时间
        // --------------------------

        if (this.invulnerabilityTime > 0) {
            this.invulnerabilityTime -= dt;
        }

        // --------------------------
        // 更新子弹
        // --------------------------

        for (const bullet of this.bullets) {
            bullet.update(dt);
        }

        this.bullets = this.bullets.filter(
            bullet => bullet.active
        );
    }

    shoot() {
        const bulletY = this.y - this.height / 2;

        this.bullets.push(
            new Bullet(this.x, bulletY)
        );
    }

    takeDamage() {
        if (this.invulnerabilityTime > 0) return;

        this.hp--;

        this.invulnerabilityTime =
            CONFIG.player.invulnerabilityTime;

        if (this.hp <= 0) {
            this.hp = 0;
            this.game.endGame();
        }
    }


    draw(ctx) {
        // 无敌期间闪烁
        if (
            this.invulnerabilityTime > 0 &&
            Math.floor(this.invulnerabilityTime * 12) % 2 === 0
        ) {
            return;
        }
    
        ctx.save();
        ctx.translate(this.x, this.y);
    
        // 引擎火焰
        const flameLength = 12 + Math.random() * 6;
    
        ctx.fillStyle = "#ff9b35";
        ctx.beginPath();
        ctx.moveTo(-7, 21);
        ctx.lineTo(0, 21 + flameLength);
        ctx.lineTo(7, 21);
        ctx.closePath();
        ctx.fill();
    
        // 两侧小型机翼
        ctx.fillStyle = "#168cff";
        ctx.shadowColor = "#168cff";
        ctx.shadowBlur = 12;
    
        ctx.beginPath();
        ctx.ellipse(-15, 5, 9, 13, -0.35, 0, Math.PI * 2);
        ctx.ellipse(15, 5, 9, 13, 0.35, 0, Math.PI * 2);
        ctx.fill();
    
        // 圆形飞船主体
        ctx.fillStyle = "#36baff";
    
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.fill();
    
        ctx.shadowBlur = 0;
    
        // 主体边缘高光
        ctx.strokeStyle = "#a5eaff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.stroke();
    
        // 驾驶舱
        ctx.fillStyle = "#d8f8ff";
        ctx.beginPath();
        ctx.ellipse(0, -5, 7, 10, 0, 0, Math.PI * 2);
        ctx.fill();
    
        // 驾驶舱高光
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-2, -9, 2, 0, Math.PI * 2);
        ctx.fill();
    
        ctx.restore();
    
        // 绘制玩家子弹
        for (const bullet of this.bullets) {
            bullet.draw(ctx);
        }
    }
    
}


// ==========================================
// 4. 敌机类
// ==========================================


class EnemyMovement {

    static update(enemy, dt, player) {
        switch (enemy.movementType) {

            // 直线移动
            case "straight":
                this.straight(enemy, dt);
                break;

            // 蛇形移动
            case "sine":
                this.sine(enemy, dt);
                break;

            // 追踪玩家
            case "chase":
                this.chase(enemy, dt, player);
                break;

            // 环绕玩家
            case "orbit":
                this.orbit(enemy, dt, player);
                break;
        }
    }

    static straight(enemy, dt) {
        enemy.x += enemy.vx * dt;
        enemy.y += enemy.vy * dt;
    }

    static sine(enemy, dt) {
        enemy.time += dt;

        const distance =
            enemy.speed * enemy.time;

        const wave =
            Math.sin(enemy.time * 3) * 100;

        enemy.x =
            enemy.startX +
            enemy.dirX * distance +
            enemy.perpX * wave;

        enemy.y =
            enemy.startY +
            enemy.dirY * distance +
            enemy.perpY * wave;
    }

    static chase(enemy, dt, player) {
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;

        const distance = Math.hypot(dx, dy);

        if (distance === 0) return;

        enemy.x += dx / distance * enemy.speed * dt;
        enemy.y += dy / distance * enemy.speed * dt;
    }

    static orbit(enemy, dt, player) {
        enemy.orbitAngle += enemy.speed * 0.006 * dt;

        enemy.orbitRadius = Math.max(
            100,
            enemy.orbitRadius - enemy.speed * 0.2 * dt
        );

        enemy.x =
            player.x +
            Math.cos(enemy.orbitAngle) * enemy.orbitRadius;

        enemy.y =
            player.y +
            Math.sin(enemy.orbitAngle) * enemy.orbitRadius;
    }
}


class Enemy {
    constructor(direction, movementType, typeName) {
        const type = ENEMY_TYPES[typeName];

        this.typeName = typeName;
        this.movementType = movementType;

        this.width = type.width;
        this.height = type.height;

        this.hp = type.hp;
        this.maxHp = type.hp;

        this.speed = type.speed;
        this.score = type.score;

        this.active = true;

        this.time = 0;

        // 初始化位置和进入方向
        this.initPosition(direction);

        // 垂直于进入方向的向量
        this.perpX = -this.dirY;
        this.perpY = this.dirX;

        this.startX = this.x;
        this.startY = this.y;

        this.orbitAngle = Math.atan2(
            this.y - CONFIG.height / 2,
            this.x - CONFIG.width / 2
        );

        this.orbitRadius = Math.hypot(
            this.x - CONFIG.width / 2,
            this.y - CONFIG.height / 2
        );
    }

    initPosition(direction) {
        const w = this.width;
        const h = this.height;

        switch (direction) {

            case "top":
                this.x = Math.random() * CONFIG.width;
                this.y = -h;
                this.dirX = 0;
                this.dirY = 1;
                break;

            case "bottom":
                this.x = Math.random() * CONFIG.width;
                this.y = CONFIG.height + h;
                this.dirX = 0;
                this.dirY = -1;
                break;

            case "left":
                this.x = -w;
                this.y = Math.random() * CONFIG.height;
                this.dirX = 1;
                this.dirY = 0;
                break;

            case "right":
                this.x = CONFIG.width + w;
                this.y = Math.random() * CONFIG.height;
                this.dirX = -1;
                this.dirY = 0;
                break;
        }

        // 初始直线速度
        this.vx = this.dirX * this.speed;
        this.vy = this.dirY * this.speed;
    }

    update(dt, player) {
        EnemyMovement.update(this, dt, player);

        // 离开画布太远后销毁
        const margin = 150;

        if (
            this.x < -margin ||
            this.x > CONFIG.width + margin ||
            this.y < -margin ||
            this.y > CONFIG.height + margin
        ) {
            this.active = false;
        }
    }

    draw(ctx) {
        ctx.save();

        ctx.translate(this.x, this.y);

        ctx.fillStyle = "#ff5268";
        ctx.shadowColor = "#ff304f";
        ctx.shadowBlur = 10;

        ctx.beginPath();
        ctx.moveTo(0, this.height / 2);
        ctx.lineTo(-this.width / 2, -this.height / 2);
        ctx.lineTo(-this.width / 5, -this.height / 3);
        ctx.lineTo(0, -this.height / 2);
        ctx.lineTo(this.width / 5, -this.height / 3);
        ctx.lineTo(this.width / 2, -this.height / 2);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 0;

        ctx.fillStyle = "#ffe0e5";

        ctx.beginPath();
        ctx.arc(0, -3, 5, 0, Math.PI * 2);
        ctx.fill();

        // 重型敌机增加血条
        if (this.maxHp > 1) {
            const barWidth = this.width;
            const ratio = this.hp / this.maxHp;

            ctx.fillStyle = "#333333";
            ctx.fillRect(
                -barWidth / 2,
                -this.height / 2 - 10,
                barWidth,
                5
            );

            ctx.fillStyle = "#55ee88";
            ctx.fillRect(
                -barWidth / 2,
                -this.height / 2 - 10,
                barWidth * ratio,
                5
            );
        }

        ctx.restore();
    }
}

class EnemySpawner {
    constructor(game) {
        this.game = game;
        this.timer = 0;
        this.interval = CONFIG.enemy.spawnInterval;
    }

    update(dt) {
        this.timer -= dt;

        if (this.timer > 0) return;

        this.spawn();

        this.timer = this.interval;
    }

    spawn() {
        const level = this.game.currentLevel;

        // 获取当前关卡对应的配置
        let config = LEVEL_CONFIG[0];

        for (const item of LEVEL_CONFIG) {
            if (level >= item.minLevel) {
                config = item;
            }
        }

        const direction = this.randomItem(
            config.directions
        );

        const movement = this.randomItem(
            config.movements
        );

        const type = this.randomItem(
            config.enemyTypes
        );

        const enemy = new Enemy(
            direction,
            movement,
            type
        );

        this.game.enemies.push(enemy);
    }

    randomItem(array) {
        return array[
            Math.floor(Math.random() * array.length)
        ];
    }
}


// ==========================================
// 5. 游戏主类
// ==========================================

class Game {
    constructor() {
        this.canvas = document.getElementById("gameCanvas");

        if (!this.canvas) {
            throw new Error("找不到 gameCanvas");
        }

        this.ctx = this.canvas.getContext("2d");

        this.width = CONFIG.width;
        this.height = CONFIG.height;

        this.keys = {};

        this.pointer = {
            active: false,
            x: this.width / 2
        };

        this.player = new Player(this);

        this.enemies = [];

        this.currentLevel = 1;

        this.enemySpawner = new EnemySpawner(this);

        this.score = 0;

        this.state = "levelselect";

        this.spawnTimer = 0;

        this.lastTime = 0;

        this.stars = [];
        this.gamepadMove = 0;

        this.createStars();
        this.resizeCanvas();
        this.bindEvents();

        requestAnimationFrame(time => this.loop(time));
    }


    drawLevelSelect(ctx) {
        ctx.save();

        // 标题
        ctx.textAlign = "center";

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 48px Arial";

        ctx.fillText(
            "SELECT LEVEL",
            this.width / 2,
            105
        );

        ctx.fillStyle = "#91a9c9";
        ctx.font = "18px Arial";

        ctx.fillText(
            "CHOOSE YOUR BATTLE",
            this.width / 2,
            145
        );

        const columns = 5;
        const buttonWidth = 180;
        const buttonHeight = 90;
        const gapX = 24;
        const gapY = 24;

        const totalWidth =
            columns * buttonWidth +
            (columns - 1) * gapX;

        const startX = (this.width - totalWidth) / 2;
        const startY = 190;

        for (let i = 0; i < 20; i++) {
            const col = i % columns;
            const row = Math.floor(i / columns);

            const x = startX + col * (buttonWidth + gapX);
            const y = startY + row * (buttonHeight + gapY);

            // 按钮背景
            ctx.fillStyle = "#172b4a";
            ctx.strokeStyle = "#368bdc";
            ctx.lineWidth = 2;

            ctx.beginPath();
            ctx.roundRect(
                x,
                y,
                buttonWidth,
                buttonHeight,
                12
            );
            ctx.fill();
            ctx.stroke();

            // 关卡编号
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 30px Arial";

            ctx.fillText(
                `LEVEL ${String(i + 1).padStart(2, "0")}`,
                x + buttonWidth / 2,
                y + 53
            );
        }

        ctx.restore();
    }


    // ======================================
    // 初始化星空
    // ======================================

    createStars() {
        for (
            let i = 0;
            i < CONFIG.background.starCount;
            i++
        ) {
            this.stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 2 + 0.5,
                speed: Math.random() * 35 + 15
            });
        }
    }

    // ======================================
    // 画布适配
    // ======================================


    resizeCanvas() {
        const dpr = Math.min(
            window.devicePixelRatio || 1,
            2
        );

        // 设置画布内部渲染分辨率
        this.canvas.width = this.width * dpr;
        this.canvas.height = this.height * dpr;

        // 根据游戏逻辑分辨率自动计算显示比例
        const ratio = this.width / this.height;

        this.canvas.style.aspectRatio =
            `${this.width} / ${this.height}`;

        // 最大显示高度800px，同时适应浏览器窗口
        this.canvas.style.height =
            `min(100vh, 800px, calc(100vw / ${ratio}))`;

        this.canvas.style.width = "auto";

        // 设置高清渲染
        this.ctx.setTransform(
            dpr, 0, 0, dpr, 0, 0
        );
    }


    // ======================================
    // 事件绑定
    // ======================================

    bindEvents() {
        window.addEventListener("resize", () => {
            this.resizeCanvas();
        });

        window.addEventListener("keydown", event => {
            this.keys[event.code] = true;

            if (
                ["ArrowLeft", "ArrowRight", "Space"].includes(event.code)
            ) {
                event.preventDefault();
            }

            if (
                this.state === "gameover" &&
                event.code === "Enter"
            ) {
                this.restart();
            }
            if (
                event.code === "Escape" &&
                this.state !== "levelselect"
            ) {
                this.state = "levelselect";
                this.pointer.active = false;
            }
        });

        window.addEventListener("keyup", event => {
            this.keys[event.code] = false;
        });

        window.addEventListener("blur", () => {
            this.keys = {};
            this.pointer.active = false;
        });

        // 鼠标和触屏共用 Pointer Events
        this.canvas.addEventListener("pointerdown", event => {
            const pos = this.getPointerPosition(event);

            // 关卡选择界面
            if (this.state === "levelselect") {
                const level = this.getLevelButtonAt(
                    pos.x,
                    pos.y
                );

                if (level !== null) {
                    this.startLevel(level);
                }

                return;
            }

            if (this.state === "gameover") {
                if (
                    pos.y >= 450 &&
                    pos.y <= 515 &&
                    pos.x >= this.width / 2 - 100 &&
                    pos.x <= this.width / 2 + 100
                ) {
                    this.restart();
                }
            
                return;
            }

            this.pointer.active = true;
            this.pointer.x = pos.x;

            if (this.canvas.setPointerCapture) {
                this.canvas.setPointerCapture(event.pointerId);
            }
        });

        this.canvas.addEventListener("pointermove", event => {
            if (!this.pointer.active) return;

            const pos = this.getPointerPosition(event);
            this.pointer.x = pos.x;
        });

        const releasePointer = () => {
            this.pointer.active = false;
        };

        this.canvas.addEventListener("pointerup", releasePointer);
        this.canvas.addEventListener("pointercancel", releasePointer);
        this.canvas.addEventListener("lostpointercapture", releasePointer);
    }

    // ======================================
    // 获取鼠标 / 触屏在游戏中的坐标
    // ======================================

    getPointerPosition(event) {
        const rect = this.canvas.getBoundingClientRect();

        return {
            x: (event.clientX - rect.left) *
                (this.width / rect.width),

            y: (event.clientY - rect.top) *
                (this.height / rect.height)
        };
    }

    updateGamepad() {
        const gamepads = navigator.getGamepads();

        this.gamepadMove = 0;

        for (const pad of gamepads) {
            if (!pad || !pad.connected) continue;

            // 左摇杆水平轴
            const axis = pad.axes[0] || 0;

            // 摇杆死区，避免轻微漂移
            if (Math.abs(axis) > 0.2) {
                this.gamepadMove = axis;
            }

            // 十字键左右
            if (pad.buttons[14]?.pressed) {
                this.gamepadMove = -1;
            }

            if (pad.buttons[15]?.pressed) {
                this.gamepadMove = 1;
            }

            break;
        }
    }

    startLevel(level) {
        this.currentLevel = level;

        this.player = new Player(this);
        this.enemies = [];

        this.score = 0;

        this.enemySpawner = new EnemySpawner(this);

        this.state = "playing";

        this.pointer.active = false;
        this.keys = {};
    }

    getLevelButtonAt(x, y) {
        const columns = 5;
        const buttonWidth = 180;
        const buttonHeight = 90;
        const gapX = 24;
        const gapY = 24;

        const totalWidth =
            columns * buttonWidth +
            (columns - 1) * gapX;

        const startX = (this.width - totalWidth) / 2;
        const startY = 190;

        for (let i = 0; i < 20; i++) {
            const col = i % columns;
            const row = Math.floor(i / columns);

            const bx = startX + col * (buttonWidth + gapX);
            const by = startY + row * (buttonHeight + gapY);

            if (
                x >= bx &&
                x <= bx + buttonWidth &&
                y >= by &&
                y <= by + buttonHeight
            ) {
                return i + 1;
            }
        }

        return null;
    }


    // ======================================
    // 游戏主循环
    // ======================================

    loop(time) {
        let dt = 0;

        if (this.lastTime > 0) {
            dt = (time - this.lastTime) / 1000;
        }

        this.lastTime = time;

        // 限制单帧时间，避免切换窗口后出现异常
        dt = Math.min(dt, 0.033);

        this.update(dt);
        this.draw();

        requestAnimationFrame(nextTime => this.loop(nextTime));
    }

    // ======================================
    // 更新游戏
    // ======================================

    update(dt) {
        this.updateStars(dt);

        if (this.state !== "playing") return;

        this.updateGamepad();
        this.player.update(dt);

        // --------------------------
        // 生成敌机
        // --------------------------

        this.enemySpawner.update(dt);

        // --------------------------
        // 更新敌机
        // --------------------------

        for (const enemy of this.enemies) {
            enemy.update(dt, this.player);
        }

        this.enemies = this.enemies.filter(
            enemy => enemy.active
        );

        // --------------------------
        // 子弹与敌机碰撞
        // --------------------------

        for (const bullet of this.player.bullets) {
            if (!bullet.active) continue;

            for (const enemy of this.enemies) {
                if (!enemy.active) continue;

                if (this.collides(bullet, enemy)) {
                    bullet.active = false;
                    enemy.hp--;

                    if (enemy.hp <= 0) {
                        enemy.active = false;
                        this.score += enemy.score;
                    }

                    break;
                }
            }
        }

        // --------------------------
        // 玩家与敌机碰撞
        // --------------------------

        const playerBox = {
            x: this.player.x,
            y: this.player.y,
            width: this.player.width,
            height: this.player.height
        };

        for (const enemy of this.enemies) {
            if (!enemy.active) continue;

            if (this.collides(playerBox, enemy)) {
                enemy.active = false;
                this.player.takeDamage();

                if (this.state !== "playing") {
                    break;
                }
            }
        }

        // 清理失效敌机和子弹
        this.enemies = this.enemies.filter(
            enemy => enemy.active
        );

        this.player.bullets = this.player.bullets.filter(
            bullet => bullet.active
        );
    }

    // ======================================
    // 更新背景星星
    // ======================================

    updateStars(dt) {
        if (this.state !== "playing") return;

        for (const star of this.stars) {
            star.y += star.speed * dt;

            if (star.y > this.height) {
                star.y = 0;
                star.x = Math.random() * this.width;
            }
        }
    }

    // ======================================
    // 碰撞检测
    // 所有对象的 x、y 都是中心坐标
    // ======================================

    collides(a, b) {
    const radiusA = Math.min(a.width, a.height) / 2;
    const radiusB = Math.min(b.width, b.height) / 2;

    const dx = a.x - b.x;
    const dy = a.y - b.y;

    const distance = Math.sqrt(dx * dx + dy * dy);

    return distance < radiusA + radiusB;
}

    // ======================================
    // 游戏结束
    // ======================================

    endGame() {
        this.state = "gameover";
        this.pointer.active = false;
    }

    // ======================================
    // 重新开始
    // ======================================

    restart() {
        this.startLevel(this.currentLevel);
    }

    // ======================================
    // 绘制游戏
    // ======================================


    draw() {
        const ctx = this.ctx;

        ctx.clearRect(
            0,
            0,
            this.width,
            this.height
        );

        this.drawBackground(ctx);

        // 关卡选择界面
        if (this.state === "levelselect") {
            this.drawLevelSelect(ctx);
            return;
        }

        // 敌机
        for (const enemy of this.enemies) {
            enemy.draw(ctx);
        }

        // 玩家和子弹
        this.player.draw(ctx);

        // HUD
        this.drawHUD(ctx);

        // 游戏结束界面
        if (this.state === "gameover") {
            this.drawGameOver(ctx);
        }
    }


    // ======================================
    // 绘制背景
    // ======================================

    drawBackground(ctx) {
        const gradient = ctx.createLinearGradient(
            0,
            0,
            0,
            this.height
        );

        gradient.addColorStop(0, "#080f20");
        gradient.addColorStop(1, "#101a32");

        ctx.fillStyle = gradient;

        ctx.fillRect(
            0,
            0,
            this.width,
            this.height
        );

        // 星星
        for (const star of this.stars) {
            ctx.fillStyle = "rgba(180, 220, 255, 0.8)";

            ctx.fillRect(
                star.x,
                star.y,
                star.size,
                star.size
            );
        }
    }

    // ======================================
    // 绘制 HUD
    // ======================================

    drawHUD(ctx) {
        ctx.save();

        // 分数
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 24px Arial";
        ctx.textAlign = "left";

        ctx.fillText(
            `SCORE: ${this.score}`,
            20,
            40
        );

        // 生命值
        ctx.textAlign = "right";
        ctx.fillStyle = "#ff6478";

        ctx.fillText(
            `HP: ${this.player.hp}`,
            this.width - 20,
            40
        );

        ctx.restore();
    }

    // ======================================
    // 绘制游戏结束界面
    // ======================================

    drawGameOver(ctx) {
        ctx.save();

        // 半透明遮罩
        ctx.fillStyle = "rgba(0, 0, 0, 0.72)";

        ctx.fillRect(
            0,
            0,
            this.width,
            this.height
        );

        // 标题
        ctx.textAlign = "center";

        ctx.fillStyle = "#ff5268";
        ctx.font = "bold 48px Arial";

        ctx.fillText(
            "GAME OVER",
            this.width / 2,
            340
        );

        // 分数
        ctx.fillStyle = "#ffffff";
        ctx.font = "24px Arial";

        ctx.fillText(
            `SCORE: ${this.score}`,
            this.width / 2,
            395
        );

        // 重新开始按钮
        ctx.fillStyle = "#168cff";

        ctx.beginPath();
        ctx.roundRect(
            this.width / 2 - 100,
            450,
            200,
            65,
            12
        );
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 24px Arial";

        ctx.fillText(
            "RESTART",
            this.width / 2,
            491
        );

        ctx.fillStyle = "#aabbd3";
        ctx.font = "16px Arial";

        ctx.fillText(
            "Press ENTER to restart",
            this.width / 2,
            555
        );

        ctx.restore();
    }
}


// ==========================================
// 6. 启动游戏
// ==========================================

window.addEventListener("load", () => {
    window.game = new Game();
});
