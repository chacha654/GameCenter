"use strict";
const LEVELS = [
    { name: "小方块", difficulty: "入门", rows: [".....", ".###.", ".#.#.", ".###.", "....."] },
    { name: "小房子", difficulty: "入门", rows: ["..#..", ".###.", "#####", "##.##", "##.##"] },
    { name: "小爱心", difficulty: "入门", rows: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."] },
    { name: "小箭头", difficulty: "入门", rows: ["..#..", ".###.", "#####", "..#..", "..#..", "..#.."] },
    { name: "笑脸", difficulty: "基础", rows: [".#####.", "#.....#", "#.#.#.#", "#.....#", "#..#..#", ".#####."] },
    { name: "小树", difficulty: "基础", rows: ["...#...", "..###..", ".#####.", "#######", "...#...", "...#...", "...#..."] },
    { name: "蘑菇", difficulty: "基础", rows: ["..###..", ".#####.", "#######", "..###..", "..###..", ".##.##."] },
    { name: "小鱼", difficulty: "基础", rows: ["..##....", ".####...", "########", ".####...", "..##...."] },
    { name: "火箭", difficulty: "进阶", rows: ["...#...", "..###..", ".#####.", ".#####.", ".#####.", "..###..", "..###..", "..#.#..", "..#.#.."] },
    { name: "猫咪", difficulty: "进阶", rows: ["#...#...#", "#...#...#", "##..###..", "#########", "##.###.##", "#########", ".##...##.", "..#####..", "...###..."] },
    { name: "钥匙", difficulty: "进阶", rows: ["..###....", ".#####...", "..###....", "...#.....", "...#.....", "...######", "...#.....", "...#....."] },
    { name: "皇冠", difficulty: "进阶", rows: ["#...#...#", "##..#..##", "#########", "#########", ".#######.", ".#######.", ".#######.", "........."] },
    { name: "蝴蝶", difficulty: "挑战", rows: ["##.....##", "###...###", "####.####", ".#######.", "..#####..", "...###...", "....#....", "...###...", "..#####.."] },
    { name: "小船", difficulty: "挑战", rows: ["....#....", "...###...", "..#####..", "#########", ".#######.", "..#####..", "........."] },
    { name: "骷髅", difficulty: "挑战", rows: [".#####.", "#######", "##.#.##", "#######", ".#.#.#.", "..###..", "..#.#.."] },
    { name: "灯塔", difficulty: "挑战", rows: ["...#...", "..###..", "...#...", "...#...", "..###..", ".#####.", "...#...", "...#...", "#######"] },
    { name: "飞船", difficulty: "专家", rows: ["....#....", "...###...", "..#####..", "#########", "##.###.##", ".#######.", "..##.##..", "...#.#...", "...#.#..."] },
    { name: "城堡", difficulty: "专家", rows: ["#...#...#", "##..#..##", "#########", "#########", "###...###", "###...###", "#########", "..#####..", "..#####.."] },
    { name: "龙虾", difficulty: "专家", rows: ["#.......#", "##.....##", ".#######.", "..#####..", "...###...", "..#####..", ".##...##.", "##.....##", "#.......#"] },
    { name: "终极徽章", difficulty: "专家", rows: ["..#####..", ".##...##.", "##.###.##", "#########", "###.#.###", "#########", ".#######.", "..#####..", "...###...", "....#...."] }
];
const byId = (id) => {
    const element = document.getElementById(id);
    if (!element)
        throw new Error(`找不到页面元素：${id}`);
    return element;
};
const $ = (id) => byId(id);
const state = {
    level: 0, board: [], history: [], mistakes: 0, hints: 0,
    startedAt: Date.now(), completed: new Set(), locked: false
};
function normalizeRows(rows) {
    return rows.map(row => row.replace(/\s/g, ""));
}
function validateLevels() {
    LEVELS.forEach((level, i) => {
        level.rows = normalizeRows(level.rows);
        const width = level.rows[0].length;
        if (!width || level.rows.some(row => row.length !== width || /[^.#]/.test(row))) {
            throw new Error(`第 ${i + 1} 关的图案数据格式不正确`);
        }
    });
}
function solution() {
    return LEVELS[state.level].rows.map(row => [...row].map(c => c === "#"));
}
function lineClues(bits) {
    const result = [];
    let count = 0;
    for (const bit of bits) {
        if (bit)
            count++;
        else if (count) {
            result.push(count);
            count = 0;
        }
    }
    if (count)
        result.push(count);
    return result.length ? result : [0];
}
function getClues(matrix) {
    return {
        row: matrix.map(lineClues),
        col: Array.from({ length: matrix[0].length }, (_, x) => lineClues(matrix.map(line => line[x])))
    };
}
function formatTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
}
function saveProgress() {
    try {
        localStorage.setItem("nonogram-progress-v1", JSON.stringify([...state.completed]));
    }
    catch (_) { /* 浏览器禁用本地存储时仍可正常游戏 */ }
}
function loadProgress() {
    try {
        const data = JSON.parse(localStorage.getItem("nonogram-progress-v1") || "[]");
        if (Array.isArray(data))
            state.completed = new Set(data.filter((n) => Number.isInteger(n) && n >= 0 && n < LEVELS.length));
    }
    catch (_) { /* 忽略损坏的存档 */ }
}
function renderLevels() {
    const list = $("levelList");
    list.innerHTML = "";
    LEVELS.forEach((level, index) => {
        const btn = document.createElement("button");
        btn.className = "level-btn" + (index === state.level ? " active" : "") + (state.completed.has(index) ? " done" : "");
        btn.textContent = String(index + 1).padStart(2, "0");
        btn.title = `${level.name} · ${level.difficulty}`;
        btn.addEventListener("click", () => loadLevel(index));
        list.appendChild(btn);
    });
    $("progressBar").style.width = `${state.completed.size / LEVELS.length * 100}%`;
    $("progressLabel").textContent = `已完成 ${state.completed.size} / ${LEVELS.length}`;
}
function loadLevel(index) {
    state.level = index;
    const matrix = solution();
    state.board = matrix.map(row => row.map(() => 0));
    state.history = [];
    state.mistakes = 0;
    state.hints = 0;
    state.startedAt = Date.now();
    state.locked = false;
    $("mistakes").textContent = "0";
    $("timer").textContent = "00:00";
    $("winOverlay").classList.remove("show");
    $("message").className = "message";
    $("message").textContent = "左键填格，右键标记空格。根据行列数字推理图案。";
    const level = LEVELS[index];
    $("levelName").textContent = `第 ${index + 1} 关 · ${level.name}`;
    $("levelMeta").textContent = `${matrix.length} × ${matrix[0].length} · ${level.difficulty}`;
    renderBoard();
    renderLevels();
    $("undoBtn").disabled = true;
    $("nextBtn").disabled = index === LEVELS.length - 1;
}
function renderBoard() {
    const matrix = solution();
    const clues = getClues(matrix);
    const rows = matrix.length, cols = matrix[0].length;
    const maxTop = Math.max(...clues.col.map(c => c.length));
    const board = $("board");
    board.style.gridTemplateColumns = `minmax(36px, auto) repeat(${cols}, var(--cell))`;
    board.style.gridTemplateRows = `repeat(${maxTop}, minmax(12px, auto)) repeat(${rows}, var(--cell))`;
    board.innerHTML = "";
    const corner = document.createElement("div");
    corner.className = "corner";
    corner.style.gridColumn = "1";
    corner.style.gridRow = `1 / span ${maxTop}`;
    board.appendChild(corner);
    clues.col.forEach((clue, x) => {
        const el = document.createElement("div");
        el.className = "clue top";
        el.style.gridColumn = String(x + 2);
        el.style.gridRow = `1 / span ${maxTop}`;
        for (let i = 0; i < maxTop - clue.length; i++) {
            const blank = document.createElement("span");
            blank.innerHTML = "&nbsp;";
            el.appendChild(blank);
        }
        clue.forEach(n => { const span = document.createElement("span"); span.textContent = String(n); el.appendChild(span); });
        board.appendChild(el);
    });
    clues.row.forEach((clue, y) => {
        const el = document.createElement("div");
        el.className = "clue left";
        el.style.gridColumn = "1";
        el.style.gridRow = String(maxTop + y + 1);
        clue.forEach(n => { const span = document.createElement("span"); span.textContent = String(n); el.appendChild(span); });
        board.appendChild(el);
        for (let x = 0; x < cols; x++) {
            const cell = document.createElement("button");
            cell.className = "cell";
            cell.type = "button";
            cell.dataset.x = String(x);
            cell.dataset.y = String(y);
            cell.style.gridColumn = String(x + 2);
            cell.style.gridRow = String(maxTop + y + 1);
            if (state.board[y][x] === 1) {
                cell.classList.add("filled");
                cell.setAttribute("aria-label", "已填充");
            }
            else if (state.board[y][x] === 2) {
                cell.classList.add("marked");
                cell.textContent = "×";
                cell.setAttribute("aria-label", "标记为空");
            }
            cell.addEventListener("click", () => changeCell(y, x, state.board[y][x] === 1 ? 0 : 1));
            cell.addEventListener("contextmenu", event => {
                event.preventDefault();
                changeCell(y, x, state.board[y][x] === 2 ? 0 : 2);
            });
            board.appendChild(cell);
        }
    });
}
function changeCell(y, x, value) {
    if (state.locked)
        return;
    const old = state.board[y][x];
    if (old === value)
        return;
    state.history.push({ y, x, old });
    state.board[y][x] = value;
    renderBoard();
    $("undoBtn").disabled = false;
}
function undo() {
    if (state.locked || !state.history.length)
        return;
    const item = state.history.pop();
    state.board[item.y][item.x] = item.old;
    renderBoard();
    $("undoBtn").disabled = !state.history.length;
}
function checkAnswer() {
    const target = solution();
    let wrong = 0, missing = 0;
    for (let y = 0; y < target.length; y++) {
        for (let x = 0; x < target[0].length; x++) {
            if (state.board[y][x] === 1 && !target[y][x])
                wrong++;
            else if (state.board[y][x] !== 1 && target[y][x])
                missing++;
        }
    }
    if (wrong === 0 && missing === 0) {
        win();
        return;
    }
    state.mistakes++;
    $("mistakes").textContent = String(state.mistakes);
    $("message").className = "message error";
    $("message").textContent = `还没完成：有 ${wrong} 个多填的格子，${missing} 个需要填充的格子。继续推理吧！`;
}
function win() {
    state.locked = true;
    state.completed.add(state.level);
    saveProgress();
    renderLevels();
    const elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
    $("winText").textContent = `用时 ${formatTime(elapsed)}，检查次数 ${state.mistakes}。${state.level === LEVELS.length - 1 ? "你完成了全部 20 关！" : "做得漂亮，继续挑战下一关吧！"}`;
    $("winOverlay").classList.add("show");
    $("message").className = "message success";
    $("message").textContent = "图案完整正确！";
}
function hint() {
    if (state.locked)
        return;
    const target = solution();
    const candidates = [];
    for (let y = 0; y < target.length; y++)
        for (let x = 0; x < target[0].length; x++)
            if ((target[y][x] && state.board[y][x] !== 1) || (!target[y][x] && state.board[y][x] === 1))
                candidates.push({ y, x, value: target[y][x] ? 1 : 2 });
    if (!candidates.length)
        return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    state.history.push({ y: pick.y, x: pick.x, old: state.board[pick.y][pick.x] });
    state.board[pick.y][pick.x] = pick.value;
    state.hints++;
    renderBoard();
    $("message").className = "message";
    $("message").textContent = "已揭示一个格子。提示不会增加错误次数。";
}
function reset() {
    if (!confirm("确定要清空本关的所有标记吗？"))
        return;
    loadLevel(state.level);
}
function tick() {
    if (!state.locked)
        $("timer").textContent = formatTime(Math.floor((Date.now() - state.startedAt) / 1000));
}
$("checkBtn").addEventListener("click", checkAnswer);
$("undoBtn").addEventListener("click", undo);
$("resetBtn").addEventListener("click", reset);
$("hintBtn").addEventListener("click", hint);
$("replayBtn").addEventListener("click", () => loadLevel(state.level));
$("nextBtn").addEventListener("click", () => { if (state.level < LEVELS.length - 1)
    loadLevel(state.level + 1); });
validateLevels();
loadProgress();
loadLevel(0);
$("undoBtn").disabled = true;
window.setInterval(tick, 250);
