// ----------------------------------------------------------------------------
// 玩家输入控制系统（键盘 / 鼠标 / 移动端触控 / 游戏手柄 Gamepad API）
// ----------------------------------------------------------------------------
export function createInputSystem({
    canvas,
    WORLD_WIDTH,
    STAGES,
    MAX_CAPTURE_TYPES,
    gameState,
    ufo,
    getRenderScale,
    screenToWorld,
    actions
}) {
    const keys = {};
    const mouse = { x: 0, y: 0, leftDown: false, rightDown: false, active: false };
    const touchState = { active: false, lastX: 0, lastY: 0, firing: false, beaming: false };

    // 手柄状态
    const DEADZONE = 0.22;
    const gamepadState = {
        connected: false,
        index: null,
        prevButtons: [],
        aimX: 0,
        aimY: -175,
        aimActive: false
    };

    const touchFireBtn = document.getElementById('touchFireBtn');
    const touchBeamBtn = document.getElementById('touchBeamBtn');

    function applyDeadzone(val, deadzone = DEADZONE) {
        if (Math.abs(val) < deadzone) return 0;
        const sign = Math.sign(val);
        return sign * ((Math.abs(val) - deadzone) / (1 - deadzone));
    }

    function getActiveGamepad() {
        if (!navigator.getGamepads) return null;
        const pads = navigator.getGamepads();
        if (!pads) return null;

        if (gamepadState.index !== null && pads[gamepadState.index] && pads[gamepadState.index].connected) {
            return pads[gamepadState.index];
        }
        for (let i = 0; i < pads.length; i++) {
            if (pads[i] && pads[i].connected) {
                gamepadState.index = i;
                gamepadState.connected = true;
                return pads[i];
            }
        }
        return null;
    }

    function isPadPressed(pad, idx) {
        const btn = pad.buttons[idx];
        if (!btn) return false;
        return btn.pressed || btn.value > 0.5;
    }

    function handleGamepadConnected(e) {
        gamepadState.connected = true;
        gamepadState.index = e.gamepad.index;
        gamepadState.prevButtons = e.gamepad.buttons.map(b => Boolean(b && (b.pressed || b.value > 0.5)));
        addPadToast(`🎮 已连接手柄：${e.gamepad.id.slice(0, 28)}`);
    }

    function handleGamepadDisconnected(e) {
        if (gamepadState.index === e.gamepad.index) {
            gamepadState.connected = false;
            gamepadState.index = null;
            gamepadState.prevButtons = [];
            gamepadState.aimActive = false;
        }
    }

    function addPadToast(msg) {
        if (typeof actions.onPadNotify === 'function') {
            actions.onPadNotify(msg);
        }
    }

    // 每帧轮询手柄按键（边沿触发）与右摇杆准星偏移
    function pollGamepad(dt = 0.016) {
        const pad = getActiveGamepad();
        if (!pad) return;

        // 暂停键（Start / 按钮 9）随时可用
        const startPressed = isPadPressed(pad, 9);
        const prevStart = Boolean(gamepadState.prevButtons[9]);
        if (startPressed && !prevStart) {
            if (gameState.status === 'PLAYING' || gameState.paused) {
                actions.togglePause();
            }
        }

        // 右摇杆控制准星相对飞碟的偏移（轴 2: RX, 轴 3: RY）
        const rx = applyDeadzone(pad.axes[2] ?? 0);
        const ry = applyDeadzone(pad.axes[3] ?? 0);
        const maxRange = 300;
        if (Math.hypot(rx, ry) > 0) {
            gamepadState.aimActive = true;
            mouse.active = false; // 切回手柄准星优先
            const aimSpeed = 340;
            gamepadState.aimX += rx * aimSpeed * dt;
            gamepadState.aimY += ry * aimSpeed * dt;
            const d = Math.hypot(gamepadState.aimX, gamepadState.aimY);
            if (d > maxRange) {
                gamepadState.aimX = (gamepadState.aimX / d) * maxRange;
                gamepadState.aimY = (gamepadState.aimY / d) * maxRange;
            }
        } else if (!gamepadState.aimActive) {
            gamepadState.aimX = 0;
            gamepadState.aimY = -175;
        }

        if (gameState.status === 'PLAYING' && !gameState.paused) {
            // LB (4) / L2 (6) 切换上一个战术指令；RB (5) 切换下一个战术指令
            const justPressed = (idx) => isPadPressed(pad, idx) && !Boolean(gamepadState.prevButtons[idx]);

            if (justPressed(4)) {
                actions.cycleTacticalOrder(-1);
            }
            if (justPressed(5)) {
                actions.cycleTacticalOrder(1);
            }

            // Y (3) 一键全军洗脑空投
            if (justPressed(3)) {
                actions.deployAllCaptured();
            }

            // A (0) 空投槽位 0（快捷补兵）
            if (justPressed(0)) {
                actions.deployUnitAtSlot(0);
            }

            // 方向键（D-Pad 12: 上, 13: 下, 14: 左, 15: 右）快捷空投对应槽位 1~4
            const dpadSlotMap = [
                { btn: 12, slot: 0 },
                { btn: 13, slot: 1 },
                { btn: 14, slot: 2 },
                { btn: 15, slot: 3 }
            ];
            for (const item of dpadSlotMap) {
                if (justPressed(item.btn) && MAX_CAPTURE_TYPES > item.slot) {
                    actions.deployUnitAtSlot(item.slot);
                }
            }
        }

        gamepadState.prevButtons = pad.buttons.map(b => Boolean(b && (b.pressed || b.value > 0.5)));
    }

    function handleKeyDown(e) {
        keys[e.code] = true;

        if (gameState.status === 'PLAYING' && !gameState.paused) {
            if (e.code === 'Space' || e.code === 'KeyL' || e.code === 'KeyC') {
                e.preventDefault();
                actions.deployUnitAtSlot(0);
            } else if (e.code.startsWith('Digit')) {
                const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
                if (idx >= 0 && idx < MAX_CAPTURE_TYPES) {
                    actions.deployUnitAtSlot(idx);
                }
            } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
                actions.deployAllCaptured();
            } else if (e.code === 'KeyQ') {
                actions.cycleTacticalOrder(-1);
            } else if (e.code === 'KeyE') {
                actions.cycleTacticalOrder(1);
            } else if (e.code === 'Escape' || e.code === 'KeyP') {
                togglePauseSafe();
            }
        } else if (gameState.paused && (e.code === 'Escape' || e.code === 'KeyP')) {
            togglePauseSafe();
        }
    }

    function togglePauseSafe() {
        actions.togglePause();
    }

    function handleKeyUp(e) {
        keys[e.code] = false;
    }

    function handleMouseMove(e) {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        mouse.active = true;
        gamepadState.aimActive = false;
    }

    function handleMouseDown(e) {
        if (gameState.status !== 'PLAYING' || gameState.paused) return;
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        mouse.active = true;
        gamepadState.aimActive = false;
        if (e.button === 0) mouse.leftDown = true;
        if (e.button === 2) mouse.rightDown = true;
    }

    function handleMouseUp(e) {
        if (e.button === 0) mouse.leftDown = false;
        if (e.button === 2) mouse.rightDown = false;
    }

    function handleContextMenu(e) {
        e.preventDefault();
    }

    function handleTouchStart(e) {
        if (gameState.status !== 'PLAYING' || gameState.paused) return;
        const t = e.touches[0];
        touchState.active = true;
        touchState.lastX = t.clientX;
        touchState.lastY = t.clientY;
        gamepadState.aimActive = false;
    }

    function handleTouchMove(e) {
        if (!touchState.active || gameState.status !== 'PLAYING' || gameState.paused) return;
        const t = e.touches[0];
        const scale = getRenderScale();
        const dx = (t.clientX - touchState.lastX) / scale;
        const dy = (t.clientY - touchState.lastY) / scale;
        ufo.x = Math.max(45, Math.min(WORLD_WIDTH - 45, ufo.x + dx));
        ufo.y = Math.max(90, Math.min(STAGES[gameState.stageIndex].mapLength - 90, ufo.y + dy));
        touchState.lastX = t.clientX;
        touchState.lastY = t.clientY;
    }

    function handleTouchEnd() {
        touchState.active = false;
    }

    function handleFireBtnStart(e) {
        e.preventDefault();
        touchState.firing = true;
    }

    function handleFireBtnEnd(e) {
        e.preventDefault();
        touchState.firing = false;
    }

    function handleBeamBtnStart(e) {
        e.preventDefault();
        touchState.beaming = true;
    }

    function handleBeamBtnEnd(e) {
        e.preventDefault();
        touchState.beaming = false;
    }

    function bind() {
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        canvas.addEventListener('mousemove', handleMouseMove);
        canvas.addEventListener('mousedown', handleMouseDown);
        window.addEventListener('mouseup', handleMouseUp);
        canvas.addEventListener('contextmenu', handleContextMenu);

        window.addEventListener('gamepadconnected', handleGamepadConnected);
        window.addEventListener('gamepaddisconnected', handleGamepadDisconnected);

        canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
        canvas.addEventListener('touchmove', handleTouchMove, { passive: true });
        canvas.addEventListener('touchend', handleTouchEnd);

        if (touchFireBtn) {
            touchFireBtn.addEventListener('touchstart', handleFireBtnStart);
            touchFireBtn.addEventListener('touchend', handleFireBtnEnd);
        }
        if (touchBeamBtn) {
            touchBeamBtn.addEventListener('touchstart', handleBeamBtnStart);
            touchBeamBtn.addEventListener('touchend', handleBeamBtnEnd);
        }
    }

    // 获取归一化移动方向向量（键盘 + 手柄左摇杆）
    function getMoveVector() {
        let moveX = 0;
        let moveY = 0;
        if (keys['KeyW'] || keys['ArrowUp']) moveY -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) moveY += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

        const pad = getActiveGamepad();
        if (pad) {
            const lx = applyDeadzone(pad.axes[0] ?? 0);
            const ly = applyDeadzone(pad.axes[1] ?? 0);
            if (Math.hypot(lx, ly) > 0) {
                moveX = lx;
                moveY = ly;
            }
        }

        if (moveX !== 0 || moveY !== 0) {
            const len = Math.hypot(moveX, moveY);
            if (len > 1) {
                moveX /= len;
                moveY /= len;
            }
        }
        return { x: moveX, y: moveY };
    }

    // 计算当前地面准星坐标（含最大射程限制）
    function getAimPosition(maxRange = 300) {
        if (gamepadState.aimActive) {
            return {
                x: ufo.x + gamepadState.aimX,
                y: ufo.y + gamepadState.aimY
            };
        }
        if (!mouse.active) {
            return { x: ufo.x, y: ufo.y - 175 };
        }
        const wm = screenToWorld(mouse.x, mouse.y);
        const dx = wm.x - ufo.x;
        const dy = wm.y - ufo.y;
        const dist = Math.hypot(dx, dy);
        if (dist > maxRange) {
            return {
                x: ufo.x + (dx / dist) * maxRange,
                y: ufo.y + (dy / dist) * maxRange
            };
        }
        return { x: wm.x, y: wm.y };
    }

    // 主炮开火：键盘 J/Z / 鼠标左键 / 触控开火键 / 手柄 RT(7) 或 X(2)
    function isFiring() {
        const pad = getActiveGamepad();
        const padFire = pad ? (isPadPressed(pad, 7) || isPadPressed(pad, 2)) : false;
        return Boolean(keys['KeyJ'] || keys['KeyZ'] || mouse.leftDown || touchState.firing || padFire);
    }

    // 牵引光束：键盘 K/X / 鼠标右键 / 触控光束键 / 手柄 LT(6) 或 B(1)
    function isBeaming() {
        const pad = getActiveGamepad();
        const padBeam = pad ? (isPadPressed(pad, 6) || isPadPressed(pad, 1)) : false;
        return Boolean(keys['KeyK'] || keys['KeyX'] || mouse.rightDown || touchState.beaming || padBeam);
    }

    function reset() {
        mouse.leftDown = false;
        mouse.rightDown = false;
        touchState.active = false;
        touchState.firing = false;
        touchState.beaming = false;
        gamepadState.prevButtons = [];
    }

    return {
        bind,
        reset,
        pollGamepad,
        getMoveVector,
        getAimPosition,
        isFiring,
        isBeaming
    };
}