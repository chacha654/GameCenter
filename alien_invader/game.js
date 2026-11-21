
"use strict";

// ==========================================
// 游戏画布尺寸：以后只需要修改这里
// ==========================================

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

const CONFIG = {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,

    player: {
        width: 42,
        height: 48,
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
        // 键盘移动
        // --------------------------

        let move = 0;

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

        if (move !== 0) {
            this.x += move * this.speed * dt;
        } else if (this.game.pointer.active) {
            // --------------------------
            // 鼠标 / 触屏拖动
            // --------------------------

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

        // 飞船主体
        ctx.fillStyle = "#36baff";
        ctx.shadowColor = "#168cff";
        ctx.shadowBlur = 15;

        ctx.beginPath();
        ctx.moveTo(0, -this.height / 2);
        ctx.lineTo(this.width / 2, this.height / 2);
        ctx.lineTo(0, this.height / 3);
        ctx.lineTo(-this.width / 2, this.height / 2);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 0;

        // 驾驶舱
        ctx.fillStyle = "#d8f8ff";

        ctx.beginPath();
        ctx.ellipse(
            0,
            -3,
            7,
            12,
            0,
            0,
            Math.PI * 2
        );
        ctx.fill();

        // 引擎火焰
        ctx.fillStyle = "#ff9b35";

        ctx.beginPath();
        ctx.moveTo(-7, this.height / 2 - 2);
        ctx.lineTo(0, this.height / 2 + 13 + Math.random() * 5);
        ctx.lineTo(7, this.height / 2 - 2);
        ctx.closePath();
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

class Enemy {
    constructor() {
        this.width = CONFIG.enemy.width;
        this.height = CONFIG.enemy.height;

        this.x = this.width / 2 +
            Math.random() * (CONFIG.width - this.width);

        this.y = -this.height;

        this.speed =
            CONFIG.enemy.minSpeed +
            Math.random() *
            (CONFIG.enemy.maxSpeed - CONFIG.enemy.minSpeed);

        this.hp = 1;
        this.active = true;
    }

    update(dt) {
        this.y += this.speed * dt;

        if (this.y > CONFIG.height + this.height) {
            this.active = false;
        }
    }

    draw(ctx) {
        ctx.save();

        ctx.translate(this.x, this.y);

        ctx.fillStyle = "#ff5268";
        ctx.shadowColor = "#ff304f";
        ctx.shadowBlur = 10;

        // 敌机主体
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

        // 敌机驾驶舱
        ctx.fillStyle = "#ffe0e5";

        ctx.beginPath();
        ctx.arc(0, -3, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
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

        this.score = 0;

        this.state = "playing";

        this.spawnTimer = 0;

        this.lastTime = 0;

        this.stars = [];

        this.createStars();
        this.resizeCanvas();
        this.bindEvents();

        requestAnimationFrame(time => this.loop(time));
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
    
        this.canvas.width = this.width * dpr;
        this.canvas.height = this.height * dpr;
    
        this.canvas.style.aspectRatio =
            `${this.width} / ${this.height}`;
    
        this.canvas.style.width =
            `min(100vw, calc(100vh * ${this.width / this.height}), 900px)`;
    
        this.canvas.style.height = "auto";
    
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

            if (this.state === "gameover") {
                if (
                    pos.y >= 450 &&
                    pos.y <= 515 &&
                    pos.x >= 140 &&
                    pos.x <= 340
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

        this.player.update(dt);

        // --------------------------
        // 生成敌机
        // --------------------------

        this.spawnTimer -= dt;

        if (this.spawnTimer <= 0) {
            this.enemies.push(new Enemy());

            this.spawnTimer = CONFIG.enemy.spawnInterval;
        }

        // --------------------------
        // 更新敌机
        // --------------------------

        for (const enemy of this.enemies) {
            enemy.update(dt);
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
                        this.score += CONFIG.enemy.score;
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
        return (
            Math.abs(a.x - b.x) <
                (a.width + b.width) / 2 &&

            Math.abs(a.y - b.y) <
                (a.height + b.height) / 2
        );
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
        this.player = new Player(this);

        this.enemies = [];

        this.score = 0;

        this.spawnTimer = 0;

        this.state = "playing";

        this.pointer.active = false;
        this.keys = {};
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
            140,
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
