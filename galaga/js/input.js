/**
 * ============================================================================
 * GALAGA - 输入控制模块 (键盘、虚拟街机按键、画布直触滑动与顶栏按钮)
 * ============================================================================
 */

export function setupInput({
    canvas,
    W,
    keys,
    touchState,
    audio,
    game
}) {
    function fireOrStart() {
        if (game.isTitleOrGameOver()) {
            game.startNewGame();
            return;
        }
        if (!game.isPaused()) {
            game.firePlayerWeapon();
        }
    }

    // 键盘事件
    window.addEventListener('keydown', (e) => {
        if (['ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
            e.preventDefault();
        }

        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
            keys.left = true;
        }
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
            keys.right = true;
        }
        if (e.key === ' ' || e.key === 'Enter' || e.key === 'z' || e.key === 'Z') {
            if (game.isTitleOrGameOver()) {
                game.startNewGame();
                return;
            }
            if (!keys.fire && !game.isPaused()) {
                game.firePlayerWeapon();
            }
            keys.fire = true;
        }
        if (e.key === 'p' || e.key === 'P') {
            game.togglePause();
        }
    });

    window.addEventListener('keyup', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
        if (e.key === ' ' || e.key === 'Enter' || e.key === 'z' || e.key === 'Z') keys.fire = false;
    });

    // 虚拟按键绑定
    function bindArcadeButton(el, onDown, onUp) {
        if (!el) return;
        const startHandler = (e) => {
            e.preventDefault();
            el.classList.add('pressed');
            onDown();
        };
        const endHandler = (e) => {
            e.preventDefault();
            el.classList.remove('pressed');
            if (onUp) onUp();
        };
        el.addEventListener('touchstart', startHandler, { passive: false });
        el.addEventListener('touchend', endHandler, { passive: false });
        el.addEventListener('touchcancel', endHandler, { passive: false });
        el.addEventListener('mousedown', startHandler);
        el.addEventListener('mouseup', endHandler);
        el.addEventListener('mouseleave', endHandler);
    }

    bindArcadeButton(
        document.getElementById('btn-left'),
        () => { keys.left = true; },
        () => { keys.left = false; }
    );

    bindArcadeButton(
        document.getElementById('btn-right'),
        () => { keys.right = true; },
        () => { keys.right = false; }
    );

    bindArcadeButton(
        document.getElementById('btn-fire'),
        fireOrStart,
        null
    );

    // 画布直触滑动移动 + 自动连射
    function clientToCanvasX(clientX) {
        const rect = canvas.getBoundingClientRect();
        return ((clientX - rect.left) / rect.width) * W;
    }

    canvas.addEventListener('pointerdown', (e) => {
        if (game.isTitleOrGameOver()) {
            game.startNewGame();
            return;
        }
        if (!touchState.enabled || game.isPaused()) return;

        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        touchState.active = true;
        touchState.pointerId = e.pointerId;
        touchState.lastCanvasX = clientToCanvasX(e.clientX);
        touchState.fireCooldown = 0;
    });

    canvas.addEventListener('pointermove', (e) => {
        if (!touchState.enabled || !touchState.active || e.pointerId !== touchState.pointerId) return;
        if (game.isPaused()) return;

        e.preventDefault();
        const currentX = clientToCanvasX(e.clientX);
        const deltaX = currentX - touchState.lastCanvasX;
        touchState.lastCanvasX = currentX;

        game.movePlayerByDelta(deltaX * 1.15);
    });

    function releaseCanvasTouch(e) {
        if (e.pointerId === touchState.pointerId) {
            touchState.active = false;
            touchState.pointerId = null;
        }
    }
    canvas.addEventListener('pointerup', releaseCanvasTouch);
    canvas.addEventListener('pointercancel', releaseCanvasTouch);

    // 顶部控制栏按钮
    const btnTouchMode = document.getElementById('btn-touch-mode');
    if (btnTouchMode) {
        btnTouchMode.addEventListener('click', () => {
            touchState.enabled = !touchState.enabled;
            touchState.active = false;
            btnTouchMode.textContent = touchState.enabled ? 'TOUCH:ON' : 'PAD:ON';
            btnTouchMode.classList.toggle('active', touchState.enabled);
        });
    }

    const btnSound = document.getElementById('btn-sound');
    if (btnSound) {
        btnSound.addEventListener('click', () => {
            const isOn = audio.toggleMute();
            btnSound.textContent = isOn ? 'SFX:ON' : 'SFX:OFF';
            btnSound.classList.toggle('active', isOn);
        });
    }

    const btnPause = document.getElementById('btn-pause');
    if (btnPause) {
        btnPause.addEventListener('click', () => {
            game.togglePause();
        });
    }
}