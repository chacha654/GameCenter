const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const diffEl = document.getElementById('difficulty');
const undoBtn = document.getElementById('btn-undo');
const restartBtn = document.getElementById('btn-restart');

// 棋盘几何尺寸（内部逻辑坐标系）
const CELL_SIZE = 56;
const MARGIN_X = 46;
const MARGIN_Y = 48;
const PIECE_RADIUS = 24;

// 游戏状态
let board = createInitialBoard();
let turn = 'red'; // 'red' | 'black'
let selected = null; // { r, c }
let validTargets = []; // 当前选中棋子的合法走法列表
let lastMove = null; // { fromR, fromC, toR, toC }
let history = []; // 保存每一步的棋盘快照与上一步走法，用于悔棋
let gameOver = false;
let aiThinking = false;
let aiTimerId = null;

// 轻量音效合成（无需外部音频文件）
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSound(type) {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  const now = audioCtx.currentTime;
  if (type === 'move') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.08);
  } else if (type === 'capture') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.14);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);
    osc.start(now);
    osc.stop(now + 0.14);
  } else if (type === 'check') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.setValueAtTime(660, now + 0.09);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.22);
  }
}

function clearAITimer() {
  if (aiTimerId !== null) {
    clearTimeout(aiTimerId);
    aiTimerId = null;
  }
  aiThinking = false;
}

function getCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY
  };
}

function toPixel(r, c) {
  return {
    x: MARGIN_X + c * CELL_SIZE,
    y: MARGIN_Y + r * CELL_SIZE
  };
}

// 绘制星位折角标记
function drawStarMark(r, c) {
  const { x, y } = toPixel(r, c);
  const d = 5;
  const len = 10;
  ctx.beginPath();
  // 左上、左下
  if (c > 0) {
    ctx.moveTo(x - d - len, y - d); ctx.lineTo(x - d, y - d); ctx.lineTo(x - d, y - d - len);
    ctx.moveTo(x - d - len, y + d); ctx.lineTo(x - d, y + d); ctx.lineTo(x - d, y + d + len);
  }
  // 右上、右下
  if (c < 8) {
    ctx.moveTo(x + d + len, y - d); ctx.lineTo(x + d, y - d); ctx.lineTo(x + d, y - d - len);
    ctx.moveTo(x + d + len, y + d); ctx.lineTo(x + d, y + d); ctx.lineTo(x + d, y + d + len);
  }
  ctx.stroke();
}

function drawBoard() {
  // 1. 木纹底色
  ctx.fillStyle = '#e6be8a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 2. 外边框
  ctx.strokeStyle = '#5c3a21';
  ctx.lineWidth = 3;
  ctx.strokeRect(
    MARGIN_X - 6,
    MARGIN_Y - 6,
    8 * CELL_SIZE + 12,
    9 * CELL_SIZE + 12
  );

  // 3. 棋盘网格线
  ctx.lineWidth = 1.4;
  // 横线（10条）
  for (let r = 0; r < 10; r++) {
    const p1 = toPixel(r, 0);
    const p2 = toPixel(r, 8);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  // 竖线（边线贯通，中间7条在楚河汉界断开）
  for (let c = 0; c < 9; c++) {
    if (c === 0 || c === 8) {
      const top = toPixel(0, c);
      const bottom = toPixel(9, c);
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(bottom.x, bottom.y);
      ctx.stroke();
    } else {
      const top1 = toPixel(0, c), bot1 = toPixel(4, c);
      const top2 = toPixel(5, c), bot2 = toPixel(9, c);
      ctx.beginPath();
      ctx.moveTo(top1.x, top1.y); ctx.lineTo(bot1.x, bot1.y);
      ctx.moveTo(top2.x, top2.y); ctx.lineTo(bot2.x, bot2.y);
      ctx.stroke();
    }
  }

  // 4. 九宫格斜线
  const drawPalace = (startR) => {
    const a = toPixel(startR, 3), b = toPixel(startR + 2, 5);
    const c = toPixel(startR, 5), d = toPixel(startR + 2, 3);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.stroke();
  };
  drawPalace(0);
  drawPalace(7);

  // 5. 炮位与兵卒位星标
  const starPositions = [
    [2, 1], [2, 7], [7, 1], [7, 7],
    [3, 0], [3, 2], [3, 4], [3, 6], [3, 8],
    [6, 0], [6, 2], [6, 4], [6, 6], [6, 8]
  ];
  for (const [r, c] of starPositions) {
    drawStarMark(r, c);
  }

  // 6. 楚河汉界文字
  ctx.fillStyle = '#5c3a21';
  ctx.font = 'bold 26px "KaiTi", "STKaiti", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const riverY = MARGIN_Y + 4.5 * CELL_SIZE;
  ctx.fillText('楚 河', MARGIN_X + 2 * CELL_SIZE, riverY);
  ctx.fillText('漢 界', MARGIN_X + 6 * CELL_SIZE, riverY);

  // 7. 上一步走法轨迹提示框
  if (lastMove) {
    drawCornerBox(lastMove.fromR, lastMove.fromC, 'rgba(46, 125, 50, 0.75)');
    drawCornerBox(lastMove.toR, lastMove.toC, 'rgba(46, 125, 50, 0.95)');
  }

  // 8. 选中棋子高亮框
  if (selected) {
    drawCornerBox(selected.r, selected.c, '#1565c0');
  }

  // 9. 绘制所有棋子
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const piece = board[r][c];
      if (piece) {
        drawPiece(r, c, piece);
      }
    }
  }

  // 10. 合法落点提示圆点
  for (const m of validTargets) {
    const { x, y } = toPixel(m.toR, m.toC);
    ctx.beginPath();
    if (m.captured) {
      // 可吃子目标用红色外圈提示
      ctx.strokeStyle = 'rgba(211, 47, 47, 0.85)';
      ctx.lineWidth = 3;
      ctx.arc(x, y, PIECE_RADIUS + 2, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(21, 101, 192, 0.65)';
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCornerBox(r, c, color) {
  const { x, y } = toPixel(r, c);
  const s = PIECE_RADIUS + 2;
  const len = 8;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - s, y - s + len); ctx.lineTo(x - s, y - s); ctx.lineTo(x - s + len, y - s);
  ctx.moveTo(x + s - len, y - s); ctx.lineTo(x + s, y - s); ctx.lineTo(x + s, y - s + len);
  ctx.moveTo(x - s, y + s - len); ctx.lineTo(x - s, y + s); ctx.lineTo(x - s + len, y + s);
  ctx.moveTo(x + s - len, y + s); ctx.lineTo(x + s, y + s); ctx.lineTo(x + s, y + s - len);
  ctx.stroke();
}

function drawPiece(r, c, piece) {
  const { x, y } = toPixel(r, c);
  const isRed = getPieceSide(piece) === 'red';

  // 阴影
  ctx.beginPath();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.arc(x + 2, y + 3, PIECE_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  // 棋子底盘
  ctx.beginPath();
  ctx.fillStyle = '#fdf3e1';
  ctx.arc(x, y, PIECE_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  // 外圈边框与内刻线
  ctx.lineWidth = 2;
  ctx.strokeStyle = isRed ? '#b71c1c' : '#212121';
  ctx.stroke();

  ctx.beginPath();
  ctx.lineWidth = 1;
  ctx.arc(x, y, PIECE_RADIUS - 4, 0, Math.PI * 2);
  ctx.stroke();

  // 棋子汉字
  ctx.fillStyle = isRed ? '#c62828' : '#1b1b1b';
  ctx.font = 'bold 26px "KaiTi", "STKaiti", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(PIECE_NAMES[piece], x, y + 1);
}

function updateUI() {
  undoBtn.disabled = history.length === 0 || aiThinking;
  drawBoard();
}

function executeTurnMove(move) {
  // 在玩家走棋前保存快照，方便悔棋直接退回玩家上一回合
  if (turn === 'red') {
    history.push({
      board: cloneBoard(board),
      lastMove: lastMove ? { ...lastMove } : null
    });
  }

  const captured = makeMove(board, move);
  lastMove = { fromR: move.fromR, fromC: move.fromC, toR: move.toR, toC: move.toC };
  selected = null;
  validTargets = [];

  const nextSide = turn === 'red' ? 'black' : 'red';
  const nextMoves = getAllLegalMoves(board, nextSide);
  const checked = isInCheck(board, nextSide);

  if (nextMoves.length === 0) {
    gameOver = true;
    playSound('check');
    statusEl.textContent = turn === 'red' ? '红方胜（绝杀）！' : '黑方胜（绝杀）！';
    updateUI();
    return;
  }

  if (checked) {
    playSound('check');
  } else if (captured) {
    playSound('capture');
  } else {
    playSound('move');
  }

  turn = nextSide;

  if (turn === 'red') {
    statusEl.textContent = checked ? '将军！请红方应将' : '红方走棋';
    updateUI();
  } else {
    statusEl.textContent = checked ? '将军！AI思考中...' : 'AI思考中...';
    aiThinking = true;
    updateUI();

    // 留出短暂渲染帧，避免页面卡顿并模拟自然对弈节奏
    aiTimerId = setTimeout(() => {
      aiTimerId = null;
      const level = parseInt(diffEl.value, 10);
      const aiMove = getBestAIMove(board, level);
      aiThinking = false;
      if (aiMove && !gameOver) {
        executeTurnMove(aiMove);
      }
    }, 180);
  }
}

// 棋盘点击交互
canvas.addEventListener('click', (e) => {
  if (gameOver || aiThinking || turn !== 'red') return;
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const { x: clickX, y: clickY } = getCanvasCoords(e);
  const c = Math.round((clickX - MARGIN_X) / CELL_SIZE);
  const r = Math.round((clickY - MARGIN_Y) / CELL_SIZE);
  if (!inBounds(r, c)) return;

  // 检查点击位置是否在交叉点有效半径内（适当放宽以提升触控跟手感）
  const { x, y } = toPixel(r, c);
  if (Math.hypot(clickX - x, clickY - y) > PIECE_RADIUS + 8) return;

  const clickedPiece = board[r][c];

  // 1. 如果点击了自己的棋子，切换选中
  if (clickedPiece && getPieceSide(clickedPiece) === 'red') {
    selected = { r, c };
    validTargets = getAllLegalMoves(board, 'red').filter(
      m => m.fromR === r && m.fromC === c
    );
    updateUI();
    return;
  }

  // 2. 如果已选中棋子，且点击了合法目标点则走子，否则取消选中
  if (selected) {
    const targetMove = validTargets.find(m => m.toR === r && m.toC === c);
    if (targetMove) {
      executeTurnMove(targetMove);
    } else {
      selected = null;
      validTargets = [];
      updateUI();
    }
  }
});

// 悔棋（退回玩家上一步走子前）
undoBtn.addEventListener('click', () => {
  if (history.length === 0 || aiThinking) return;
  clearAITimer();
  const prev = history.pop();
  board = prev.board;
  lastMove = prev.lastMove;
  turn = 'red';
  selected = null;
  validTargets = [];
  gameOver = false;
  statusEl.textContent = isInCheck(board, 'red') ? '将军！请红方应将' : '红方走棋';
  updateUI();
});

// 重新开局
restartBtn.addEventListener('click', () => {
  clearAITimer();
  board = createInitialBoard();
  turn = 'red';
  selected = null;
  validTargets = [];
  lastMove = null;
  history = [];
  gameOver = false;
  statusEl.textContent = '红方走棋';
  updateUI();
});

// 初始绘制
updateUI();