// 棋子编码约定：
// 大写 = 红方（玩家，下方，行 5~9）：R车 N马 B相 A仕 K帅 C炮 P兵
// 小写 = 黑方（AI，上方，行 0~4）：  r车 n马 b象 a士 k将 c炮 p卒
// null = 空位

const PIECE_NAMES = {
    R: '車', N: '馬', B: '相', A: '仕', K: '帥', C: '炮', P: '兵',
    r: '車', n: '馬', b: '象', a: '士', k: '將', c: '砲', p: '卒'
  };
  
  function createInitialBoard() {
    return [
      ['r', 'n', 'b', 'a', 'k', 'a', 'b', 'n', 'r'],
      [null, null, null, null, null, null, null, null, null],
      [null, 'c', null, null, null, null, null, 'c', null],
      ['p', null, 'p', null, 'p', null, 'p', null, 'p'],
      [null, null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null, null],
      ['P', null, 'P', null, 'P', null, 'P', null, 'P'],
      [null, 'C', null, null, null, null, null, 'C', null],
      [null, null, null, null, null, null, null, null, null],
      ['R', 'N', 'B', 'A', 'K', 'A', 'B', 'N', 'R']
    ];
  }
  
  function cloneBoard(board) {
    return board.map(row => row.slice());
  }
  
  function getPieceSide(piece) {
    if (!piece) return null;
    return piece === piece.toUpperCase() ? 'red' : 'black';
  }
  
  function inBounds(r, c) {
    return r >= 0 && r < 10 && c >= 0 && c < 9;
  }
  
  // 生成单个棋子的伪合法走法（暂不检查走后是否被将军）
  function getPseudoMovesForPiece(board, r, c) {
    const piece = board[r][c];
    if (!piece) return [];
    const side = getPieceSide(piece);
    const type = piece.toLowerCase();
    const moves = [];
  
    const addMove = (nr, nc) => {
      if (!inBounds(nr, nc)) return false;
      const target = board[nr][nc];
      if (!target) {
        moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, captured: null });
        return true; // 可继续滑行
      }
      if (getPieceSide(target) !== side) {
        moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, captured: target });
      }
      return false; // 遇到棋子阻挡
    };
  
    if (type === 'r') {
      // 车：四向直线滑行
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [dr, dc] of dirs) {
        let nr = r + dr, nc = c + dc;
        while (addMove(nr, nc)) {
          nr += dr;
          nc += dc;
        }
      }
    } else if (type === 'c') {
      // 炮：不吃子直线滑行，吃子需隔一子（炮架）
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [dr, dc] of dirs) {
        let nr = r + dr, nc = c + dc;
        let jumped = false;
        while (inBounds(nr, nc)) {
          const target = board[nr][nc];
          if (!jumped) {
            if (!target) {
              moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, captured: null });
            } else {
              jumped = true;
            }
          } else {
            if (target) {
              if (getPieceSide(target) !== side) {
                moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, captured: target });
              }
              break;
            }
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (type === 'n') {
      // 马：日字 + 蹩马腿检测
      const steps = [
        [-2, -1, -1, 0], [-2, 1, -1, 0],
        [2, -1, 1, 0],   [2, 1, 1, 0],
        [-1, -2, 0, -1], [1, -2, 0, -1],
        [-1, 2, 0, 1],   [1, 2, 0, 1]
      ];
      for (const [dr, dc, lr, lc] of steps) {
        const legR = r + lr, legC = c + lc;
        if (inBounds(legR, legC) && !board[legR][legC]) {
          addMove(r + dr, c + dc);
        }
      }
    } else if (type === 'b') {
      // 相/象：田字 + 塞象眼 + 不过河
      const steps = [
        [-2, -2, -1, -1], [-2, 2, -1, 1],
        [2, -2, 1, -1],   [2, 2, 1, 1]
      ];
      for (const [dr, dc, er, ec] of steps) {
        const nr = r + dr, nc = c + dc;
        const eyeR = r + er, eyeC = c + ec;
        if (!inBounds(nr, nc)) continue;
        if (side === 'red' && nr < 5) continue;
        if (side === 'black' && nr > 4) continue;
        if (!board[eyeR][eyeC]) {
          addMove(nr, nc);
        }
      }
    } else if (type === 'a') {
      // 仕/士：九宫内斜走
      const steps = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      for (const [dr, dc] of steps) {
        const nr = r + dr, nc = c + dc;
        if (nc < 3 || nc > 5) continue;
        if (side === 'red' && (nr < 7 || nr > 9)) continue;
        if (side === 'black' && (nr < 0 || nr > 2)) continue;
        addMove(nr, nc);
      }
    } else if (type === 'k') {
      // 帅/将：九宫内直走一步
      const steps = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [dr, dc] of steps) {
        const nr = r + dr, nc = c + dc;
        if (nc < 3 || nc > 5) continue;
        if (side === 'red' && (nr < 7 || nr > 9)) continue;
        if (side === 'black' && (nr < 0 || nr > 2)) continue;
        addMove(nr, nc);
      }
    } else if (type === 'p') {
      // 兵/卒：过河前只能向前，过河后可左右
      const forward = side === 'red' ? -1 : 1;
      addMove(r + forward, c);
      const crossedRiver = side === 'red' ? r <= 4 : r >= 5;
      if (crossedRiver) {
        addMove(r, c - 1);
        addMove(r, c + 1);
      }
    }
  
    return moves;
  }
  
  // 检测指定阵营当前是否处于“被将军”状态（包含将帅照面飞将）
  function isInCheck(board, side) {
    let kingR = -1, kingC = -1;
    let enemyKingR = -1, enemyKingC = -1;
    const myKing = side === 'red' ? 'K' : 'k';
    const enemyKing = side === 'red' ? 'k' : 'K';
  
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c] === myKing) {
          kingR = r;
          kingC = c;
        } else if (board[r][c] === enemyKing) {
          enemyKingR = r;
          enemyKingC = c;
        }
      }
    }
  
    if (kingR === -1) return true; // 已被吃
  
    // 1. 检查飞将（两王同列且中间无子）
    if (kingC === enemyKingC && enemyKingR !== -1) {
      const minR = Math.min(kingR, enemyKingR);
      const maxR = Math.max(kingR, enemyKingR);
      let blocked = false;
      for (let r = minR + 1; r < maxR; r++) {
        if (board[r][kingC]) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return true;
    }
  
    // 2. 检查敌方所有棋子是否能直接攻击到己方将/帅
    const enemySide = side === 'red' ? 'black' : 'red';
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const p = board[r][c];
        if (p && getPieceSide(p) === enemySide) {
          const pseudo = getPseudoMovesForPiece(board, r, c);
          for (const m of pseudo) {
            if (m.toR === kingR && m.toC === kingC) {
              return true;
            }
          }
        }
      }
    }
  
    return false;
  }
  
  // 执行走法（返回被吃掉的棋子，便于撤销）
  function makeMove(board, move) {
    const captured = board[move.toR][move.toC];
    board[move.toR][move.toC] = board[move.fromR][move.fromC];
    board[move.fromR][move.fromC] = null;
    return captured;
  }
  
  // 撤销走法
  function undoMove(board, move, captured) {
    board[move.fromR][move.fromC] = board[move.toR][move.toC];
    board[move.toR][move.toC] = captured;
  }
  
  // 生成某一方的所有严格合法走法（排除走后送将）
  function getAllLegalMoves(board, side) {
    const legalMoves = [];
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const p = board[r][c];
        if (p && getPieceSide(p) === side) {
          const pseudo = getPseudoMovesForPiece(board, r, c);
          for (const move of pseudo) {
            const captured = makeMove(board, move);
            if (!isInCheck(board, side)) {
              legalMoves.push(move);
            }
            undoMove(board, move, captured);
          }
        }
      }
    }
    return legalMoves;
  }