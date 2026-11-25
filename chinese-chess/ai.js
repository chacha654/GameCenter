// 基础子力价值
const PIECE_VALUES = {
    k: 10000,
    r: 900,
    c: 450,
    n: 400,
    b: 200,
    a: 200,
    p: 100
  };
  
  // 位置附加分表（以红方视角定义，黑方评估时上下翻转行号即可）
  // 鼓励：兵过河向九宫靠拢、炮占中路、马跳河口、车占肋道巡河
  const PST_RED = {
    p: [
      [ 9,  9,  9, 11, 13, 11,  9,  9,  9],
      [19, 24, 34, 42, 44, 42, 34, 24, 19],
      [19, 24, 32, 37, 37, 37, 32, 24, 19],
      [19, 23, 27, 29, 30, 29, 27, 23, 19],
      [14, 18, 20, 27, 29, 27, 20, 18, 14],
      [ 7,  0, 13,  0, 16,  0, 13,  0,  7],
      [ 7,  0,  7,  0, 15,  0,  7,  0,  7],
      [ 0,  0,  0,  0,  0,  0,  0,  0,  0],
      [ 0,  0,  0,  0,  0,  0,  0,  0,  0],
      [ 0,  0,  0,  0,  0,  0,  0,  0,  0]
    ],
    c: [
      [ 6,  4,  0, -5, -8, -5,  0,  4,  6],
      [ 2,  2,  0, -4, -7, -4,  0,  2,  2],
      [ 1,  1,  0, -5, -4, -5,  0,  1,  1],
      [ 0,  3,  3,  2,  4,  2,  3,  3,  0],
      [ 0,  0,  0,  0,  4,  0,  0,  0,  0],
      [-1,  0,  3,  0,  4,  0,  3,  0, -1],
      [ 0,  0,  0,  0,  0,  0,  0,  0,  0],
      [ 1,  0,  4,  3,  8,  3,  4,  0,  1],
      [ 0,  2,  2,  2,  2,  2,  2,  2,  0],
      [ 0,  0,  1,  3,  1,  3,  1,  0,  0]
    ],
    n: [
      [ 4,  8, 16, 12,  4, 12, 16,  8,  4],
      [ 4, 10, 28, 16,  8, 16, 28, 10,  4],
      [12, 14, 16, 20, 18, 20, 16, 14, 12],
      [ 8, 24, 18, 24, 20, 24, 18, 24,  8],
      [ 6, 16, 14, 18, 16, 18, 14, 16,  6],
      [ 4, 12, 16, 14, 12, 14, 16, 12,  4],
      [ 2,  6,  8,  6, 10,  6,  8,  6,  2],
      [ 4,  2,  8,  8,  4,  8,  8,  2,  4],
      [ 0,  2,  4,  4, -2,  4,  4,  2,  0],
      [ 0, -4,  0,  0,  0,  0,  0, -4,  0]
    ],
    r: [
      [14, 14, 12, 18, 16, 18, 12, 14, 14],
      [16, 20, 18, 24, 26, 24, 18, 20, 16],
      [12, 12, 12, 18, 18, 18, 12, 12, 12],
      [12, 18, 16, 22, 22, 22, 16, 18, 12],
      [12, 14, 12, 18, 18, 18, 12, 14, 12],
      [12, 16, 14, 20, 20, 20, 14, 16, 12],
      [ 6, 10,  8, 14, 14, 14,  8, 10,  6],
      [ 4,  8,  6, 14, 12, 14,  6,  8,  4],
      [ 8,  4,  8, 16,  8, 16,  8,  4,  8],
      [-2, 10,  6, 14, 12, 14,  6, 10, -2]
    ]
  };
  
  // 评估局面得分（正分代表黑方优势，负分代表红方优势）
  function evaluateBoard(board) {
    let score = 0;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const piece = board[r][c];
        if (!piece) continue;
  
        const side = getPieceSide(piece);
        const type = piece.toLowerCase();
        let val = PIECE_VALUES[type] || 0;
  
        // 加上位置附加分
        if (PST_RED[type]) {
          const pstRow = side === 'red' ? r : 9 - r;
          val += PST_RED[type][pstRow][c];
        }
  
        if (side === 'black') {
          score += val;
        } else {
          score -= val;
        }
      }
    }
    return score;
  }
  
  // 走法排序（优先搜索吃高价值棋子的走法，大幅提升 Alpha-Beta 剪枝效率）
  function orderMoves(moves) {
    return moves.sort((a, b) => {
      const scoreA = a.captured ? PIECE_VALUES[a.captured.toLowerCase()] : 0;
      const scoreB = b.captured ? PIECE_VALUES[b.captured.toLowerCase()] : 0;
      return scoreB - scoreA;
    });
  }
  
  // 静态搜索（仅在深度耗尽时继续算完连续吃子，防止水平线效应）
  function quiescenceSearch(board, alpha, beta, isMaximizing, qDepth) {
    const standPat = evaluateBoard(board);
    if (qDepth <= 0) return standPat;
  
    if (isMaximizing) {
      if (standPat >= beta) return beta;
      if (standPat > alpha) alpha = standPat;
  
      const moves = orderMoves(getAllLegalMoves(board, 'black').filter(m => m.captured));
      for (const move of moves) {
        const captured = makeMove(board, move);
        const score = quiescenceSearch(board, alpha, beta, false, qDepth - 1);
        undoMove(board, move, captured);
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    } else {
      if (standPat <= alpha) return alpha;
      if (standPat < beta) beta = standPat;
  
      const moves = orderMoves(getAllLegalMoves(board, 'red').filter(m => m.captured));
      for (const move of moves) {
        const captured = makeMove(board, move);
        const score = quiescenceSearch(board, alpha, beta, true, qDepth - 1);
        undoMove(board, move, captured);
        if (score <= alpha) return alpha;
        if (score < beta) beta = score;
      }
      return beta;
    }
  }
  
  // Alpha-Beta 剪枝核心搜索
  function alphaBeta(board, depth, alpha, beta, isMaximizing, useQuiescence) {
    const side = isMaximizing ? 'black' : 'red';
    const moves = getAllLegalMoves(board, side);
  
    // 无合法走法：被将死或困毙，给予极值（层数越浅越优先）
    if (moves.length === 0) {
      return isMaximizing ? -90000 - depth * 100 : 90000 + depth * 100;
    }
  
    if (depth === 0) {
      return useQuiescence
        ? quiescenceSearch(board, alpha, beta, isMaximizing, 4)
        : evaluateBoard(board);
    }
  
    orderMoves(moves);
  
    if (isMaximizing) {
      let maxEval = -Infinity;
      for (const move of moves) {
        const captured = makeMove(board, move);
        const evalScore = alphaBeta(board, depth - 1, alpha, beta, false, useQuiescence);
        undoMove(board, move, captured);
        if (evalScore > maxEval) maxEval = evalScore;
        if (evalScore > alpha) alpha = evalScore;
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const move of moves) {
        const captured = makeMove(board, move);
        const evalScore = alphaBeta(board, depth - 1, alpha, beta, true, useQuiescence);
        undoMove(board, move, captured);
        if (evalScore < minEval) minEval = evalScore;
        if (evalScore < beta) beta = evalScore;
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }
  
  // 对外接口：根据难度档位计算黑方最佳走法
  // level 1: 入门 (深度2 + 随机扰动，对标FC简单)
  // level 2: 标准 (深度3，对标FC经典主力难度)
  // level 3: 进阶 (深度3 + 静态吃子延伸4层，棋力更稳)
  function getBestAIMove(board, level) {
    const workBoard = cloneBoard(board);
    const moves = orderMoves(getAllLegalMoves(workBoard, 'black'));
    if (moves.length === 0) return null;
  
    const depth = level === 1 ? 2 : 3;
    const useQuiescence = level === 3;
    const noiseRange = level === 1 ? 35 : 6; // 轻微扰动避免每次走完全一样的棋谱
  
    let bestScore = -Infinity;
    let bestMove = moves[0];
  
    for (const move of moves) {
      const captured = makeMove(workBoard, move);
      let score = alphaBeta(workBoard, depth - 1, -Infinity, Infinity, false, useQuiescence);
      undoMove(workBoard, move, captured);
  
      // 加入微小的随机浮动
      score += (Math.random() - 0.5) * noiseRange;
  
      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
    }
  
    return bestMove;
  }