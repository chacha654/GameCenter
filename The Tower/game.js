(() => {
  const { ENTITIES, HEROES, TOWERS } = window.TowerData;

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let audioCtx = null;
  function playTone(freq, type = 'sine', dur = 0.08, vol = 0.08) {
    try {
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (e) {}
  }
  const sfx = {
    step: () => playTone(220, 'triangle', 0.05, 0.05),
    item: () => { playTone(523, 'sine', 0.08); setTimeout(() => playTone(659, 'sine', 0.12), 60); },
    door: () => { playTone(180, 'sawtooth', 0.12, 0.07); setTimeout(() => playTone(260, 'triangle', 0.14, 0.07), 80); },
    slash: () => { playTone(480, 'sawtooth', 0.07, 0.09); setTimeout(() => playTone(720, 'triangle', 0.06, 0.07), 30); },
    claw: () => { playTone(140, 'square', 0.09, 0.09); setTimeout(() => playTone(95, 'sawtooth', 0.08, 0.08), 35); },
    skill: () => { playTone(440, 'sawtooth', 0.1); setTimeout(() => playTone(880, 'sine', 0.25, 0.12), 80); },
    portal: () => { playTone(330, 'sine', 0.12); setTimeout(() => playTone(660, 'sine', 0.18), 70); },
    lava: () => playTone(95, 'sawtooth', 0.16, 0.1),
    error: () => playTone(110, 'sawtooth', 0.15, 0.08),
    win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 'triangle', 0.2, 0.1), i * 100))
  };

  let selectedHeroId = HEROES[0].id;
  let currentTower = TOWERS[0];
  let clearedTowers = new Set(JSON.parse(localStorage.getItem('mot_v55_cleared') || '[]'));
  let savedSnapshots = JSON.parse(localStorage.getItem('mot_v55_saves') || '{}');
  let state = null;
  let undoStack = [];
  let autoPath = [];
  let autoTimer = null;
  let hoverTile = null;
  let tileSize = 40;
  let stepsCount = 0;

  let activeBattle = null;
  let pendingTimers = [];
  let vfxList = [];
  let floatTexts = [];
  let shakeTarget = null;
  let animLoopRunning = false;

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const hubScreen = document.getElementById('tower-select-screen');

  function scheduleTimer(fn, delay) {
    const id = setTimeout(() => {
      pendingTimers = pendingTimers.filter(t => t !== id);
      fn();
    }, delay);
    pendingTimers.push(id);
    return id;
  }

  function clearAllTimers() {
    pendingTimers.forEach(id => clearTimeout(id));
    pendingTimers = [];
    activeBattle = null;
  }

  function getSelectedHero() {
    return HEROES.find(h => h.id === selectedHeroId) || HEROES[0];
  }

  function renderTowerHub() {
    const heroBox = document.getElementById('hero-cards-container');
    const curHero = getSelectedHero();
    document.getElementById('selected-hero-banner').textContent = `当前：${curHero.name}（${curHero.role}）`;

    heroBox.innerHTML = HEROES.map(h => {
      const sign = v => (v >= 0 ? `+${v}` : `${v}`);
      return `
        <div class="hero-card ${h.id === selectedHeroId ? 'selected' : ''}" onclick="window.__pickHero('${h.id}')">
          <div class="hero-top">
            <span class="hero-name" style="color:${h.swordColor}">${h.name}</span>
            <span class="hero-role">${h.role}</span>
          </div>
          <div class="hero-stats">生命${sign(h.hpBonus)} · 攻${sign(h.atkBonus)} · 防${sign(h.defBonus)} · 充能+${h.soulPerKill}/杀</div>
          <div class="hero-perk">${h.perkText}</div>
        </div>
      `;
    }).join('');

    const towerBox = document.getElementById('tower-cards-container');
    towerBox.innerHTML = TOWERS.map((t, idx) => {
      const isCleared = clearedTowers.has(t.id);
      const hasSave = !!savedSnapshots[t.id];
      const featsHtml = t.features.map(f => `<span class="feat-chip">${f}</span>`).join('');
      return `
        <div class="tower-card">
          ${isCleared ? `<div class="tower-clear-mark">👑 已通关</div>` : ''}
          <div>
            <div class="tower-badge ${t.badgeClass}">${t.difficulty}</div>
            <div class="tower-name">${t.name}</div>
            <div class="tower-meta">总层数：${t.floorsCount} 层 · 基准生命：${t.initStats.hp}</div>
            <div class="tower-desc">${t.desc}</div>
            <div class="tower-features">${featsHtml}</div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-sword ready" style="flex:1;justify-content:center;padding:9px;" onclick="window.__selectTower(${idx}, false)">
              ⚔️ 进入魔塔
            </button>
            ${hasSave ? `<button class="btn" style="padding:9px 10px;" onclick="window.__selectTower(${idx}, true)">继续存档</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  window.__pickHero = (heroId) => {
    selectedHeroId = heroId;
    sfx.step();
    renderTowerHub();
  };

  window.__selectTower = (idx, loadSave = false) => {
    currentTower = TOWERS[idx];
    hubScreen.style.display = 'none';
    if (loadSave && savedSnapshots[currentTower.id]) {
      const snap = savedSnapshots[currentTower.id];
      state = cloneState(snap.state);
      stepsCount = snap.stepsCount;
      undoStack = [];
      stopAutoPath();
      clearAllTimers();
      vfxList = [];
      floatTexts = [];
      updateUI();
      resizeCanvas();
      showToast(`已读取【${currentTower.name}】存档`);
    } else {
      initGame(currentTower, getSelectedHero());
      showToast(`${state.heroName} 踏入【${currentTower.name}】（共 ${currentTower.floorsCount} 层）`);
    }
  };

  function openTowerHub() {
    stopAutoPath();
    clearAllTimers();
    renderTowerHub();
    hubScreen.style.display = 'flex';
  }

  function initGame(tower, hero = getSelectedHero()) {
    currentTower = tower;
    const maps = tower.maps.map(floor => floor.map(row => row.split('')));
    let startPos = { f: 0, x: 5, y: 9 };
    for (let f = 0; f < maps.length; f++) {
      for (let y = 0; y < 11; y++) {
        for (let x = 0; x < 11; x++) {
          if (maps[f][y][x] === '@') {
            startPos = { f, x, y };
            maps[f][y][x] = '.';
          }
        }
      }
    }
    const init = tower.initStats;
    state = {
      towerId: tower.id,
      heroId: hero.id,
      heroName: hero.name,
      heroColor: hero.color,
      swordColor: hero.swordColor,
      soulPerKill: hero.soulPerKill,
      gemBonus: hero.gemBonus,
      potionMult: hero.potionMult,
      maps,
      floor: startPos.f,
      maxVisitedFloor: 0,
      startX: startPos.x,
      startY: startPos.y,
      px: startPos.x,
      py: startPos.y,
      hp: Math.max(120, init.hp + hero.hpBonus),
      atk: Math.max(5, init.atk + hero.atkBonus),
      def: Math.max(0, init.def + hero.defBonus),
      gold: Math.max(0, init.gold + hero.goldBonus),
      keys: {
        yellow: init.keys.yellow + hero.keyBonus.yellow,
        blue: init.keys.blue + hero.keyBonus.blue,
        red: init.keys.red + hero.keyBonus.red
      },
      soul: 0,
      skillActive: false,
      weapon: '生锈铁剑',
      shield: '破旧木盾',
      hasAmulet: false,
      poisoned: false,
      shopCost: 20,
      highShopCost: 60,
      npcTalked: false,
      gameOver: false
    };
    undoStack = [];
    stepsCount = 0;
    stopAutoPath();
    clearAllTimers();
    vfxList = [];
    floatTexts = [];
    updateUI();
    resizeCanvas();
  }

  function cloneState(s) {
    return JSON.parse(JSON.stringify(s));
  }

  function pushUndo() {
    undoStack.push(cloneState(state));
    if (undoStack.length > 80) undoStack.shift();
  }

  function calcBattle(mon, useBreakArmor = state.skillActive) {
    const effectiveDef = useBreakArmor ? Math.floor(mon.def * 0.5) : mon.def;
    const heroDmg = state.atk - effectiveDef;
    if (heroDmg <= 0) {
      return { canWin: false, loss: Infinity, turns: Infinity, effectiveDef, heroDmg: 0, monDmgPerHit: 0, hitsPerTurn: 1 };
    }

    const monDmgPerHit = mon.trait === 'magic' ? mon.atk : Math.max(0, mon.atk - state.def);
    const hitsPerTurn = mon.trait === 'double' ? 2 : 1;
    const heroHitsNeeded = Math.ceil(mon.hp / heroDmg);
    const monAttackRounds = mon.trait === 'first' ? heroHitsNeeded : (heroHitsNeeded - 1);
    const totalLoss = monAttackRounds * monDmgPerHit * hitsPerTurn;

    return {
      canWin: state.hp > totalLoss,
      loss: totalLoss,
      turns: heroHitsNeeded,
      effectiveDef,
      heroDmg,
      monDmgPerHit,
      hitsPerTurn
    };
  }

  function spawnHitVfx(gx, gy, type, dmgText, color) {
    const now = performance.now();
    vfxList.push({ x: gx, y: gy, type, startTime: now, duration: 290 });
    floatTexts.push({ x: gx, y: gy, text: dmgText, color, startTime: now, duration: 680 });
    shakeTarget = { x: gx, y: gy, endTime: now + 170 };
    startAnimLoop();
  }

  function startAnimLoop() {
    if (animLoopRunning) return;
    animLoopRunning = true;
    const tick = (now) => {
      vfxList = vfxList.filter(v => now - v.startTime < v.duration);
      floatTexts = floatTexts.filter(t => now - t.startTime < t.duration);
      if (shakeTarget && now > shakeTarget.endTime) shakeTarget = null;
      render();
      if (vfxList.length > 0 || floatTexts.length > 0 || shakeTarget || activeBattle) {
        requestAnimationFrame(tick);
      } else {
        animLoopRunning = false;
      }
    };
    requestAnimationFrame(tick);
  }

  function startTurnBasedBattle(nx, ny, ent, sim) {
    stopAutoPath();
    clearAllTimers();
    pushUndo();

    const isBreak = state.skillActive;
    if (isBreak) {
      state.skillActive = false;
      state.soul = 0;
      sfx.skill();
    }

    activeBattle = {
      mx: nx,
      my: ny,
      mon: ent,
      curHp: ent.hp,
      maxHp: ent.hp,
      heroDmg: sim.heroDmg,
      monDmgPerHit: sim.monDmgPerHit,
      hitsPerTurn: sim.hitsPerTurn,
      isBreak,
      round: 0
    };
    updateUI();
    startAnimLoop();

    const monsterStrike = (onComplete) => {
      if (!activeBattle) return;
      const dmg = activeBattle.monDmgPerHit;
      const isMagic = activeBattle.mon.trait === 'magic';
      const vfxType = isMagic ? 'magic_blast' : 'mon_claw';

      state.hp = Math.max(1, state.hp - dmg);
      sfx.claw();
      spawnHitVfx(
        state.px,
        state.py,
        vfxType,
        dmg > 0 ? `-${dmg}` : '格挡 0',
        isMagic ? '#d29bfd' : (dmg > 0 ? '#ff5252' : '#55efc4')
      );
      updateUI();

      if (activeBattle.hitsPerTurn === 2) {
        scheduleTimer(() => {
          if (!activeBattle) return;
          state.hp = Math.max(1, state.hp - dmg);
          sfx.claw();
          spawnHitVfx(
            state.px,
            state.py,
            vfxType,
            dmg > 0 ? `-${dmg}(连击)` : '格挡 0',
            '#ff7675'
          );
          updateUI();
          scheduleTimer(onComplete, 160);
        }, 120);
      } else {
        scheduleTimer(onComplete, 180);
      }
    };

    const heroStrike = () => {
      if (!activeBattle) return;
      activeBattle.round++;
      const stepDelay = activeBattle.round <= 4 ? 230 : 115;

      activeBattle.curHp = Math.max(0, activeBattle.curHp - activeBattle.heroDmg);
      sfx.slash();
      spawnHitVfx(
        activeBattle.mx,
        activeBattle.my,
        activeBattle.isBreak ? 'break_slash' : 'hero_slash',
        `-${activeBattle.heroDmg}`,
        activeBattle.isBreak ? '#f5b942' : '#74b9ff'
      );
      updateUI();

      if (activeBattle.curHp <= 0) {
        scheduleTimer(() => {
          if (!activeBattle) return;
          const defeatedMon = activeBattle.mon;
          const bx = activeBattle.mx;
          const by = activeBattle.my;
          const usedBreak = activeBattle.isBreak;
          activeBattle = null;

          state.gold += defeatedMon.gold;
          if (!usedBreak) {
            state.soul = Math.min(100, state.soul + (state.soulPerKill || 25));
          }
          if (defeatedMon.trait === 'poison') {
            state.poisoned = true;
          }
          state.maps[state.floor][by][bx] = '.';
          state.px = bx;
          state.py = by;
          stepsCount++;

          let msg = usedBreak
            ? `⚡ 破甲斩击杀 ${defeatedMon.name}！战损 -${sim.loss} HP，+${defeatedMon.gold} 金`
            : `击败 ${defeatedMon.name}，战损 -${sim.loss} HP，+${defeatedMon.gold} 金`;
          if (defeatedMon.trait === 'poison') msg += '（中了剧毒！）';
          showToast(msg);
          updateUI();

          if (defeatedMon.boss) {
            triggerVictory();
          }
        }, 230);
        return;
      }

      scheduleTimer(() => {
        monsterStrike(heroStrike);
      }, stepDelay);
    };

    if (ent.trait === 'first') {
      monsterStrike(heroStrike);
    } else {
      heroStrike();
    }
  }

  function resizeCanvas() {
    const wrapper = document.getElementById('board-wrapper');
    const rect = wrapper.getBoundingClientRect();
    const availW = Math.max(240, rect.width - 12);
    const availH = Math.max(240, rect.height - 12);
    const maxBoard = Math.min(availW, availH, 660);
    tileSize = Math.max(22, Math.floor(maxBoard / 11));
    const exactSize = tileSize * 11;
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = exactSize + 'px';
    canvas.style.height = exactSize + 'px';
    canvas.width = exactSize * dpr;
    canvas.height = exactSize * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }

  if (window.ResizeObserver) {
    const resizeObserver = new ResizeObserver(() => resizeCanvas());
    resizeObserver.observe(document.getElementById('board-wrapper'));
  }
  window.addEventListener('resize', resizeCanvas);

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.opacity = '0'; }, 2300);
  }

  function updateUI() {
    if (!state) return;
    document.getElementById('hud-tower-short').textContent = currentTower.shortName;
    document.getElementById('hud-floor').textContent = state.floor + 1;
    document.getElementById('hud-max-floor').textContent = currentTower.floorsCount;
    document.getElementById('hud-hp').textContent = state.hp;
    document.getElementById('hud-atk').textContent = state.atk;
    document.getElementById('hud-def').textContent = state.def;
    document.getElementById('hud-gold').textContent = state.gold;
    document.getElementById('hud-ky').textContent = state.keys.yellow;
    document.getElementById('hud-kb').textContent = state.keys.blue;
    document.getElementById('hud-kr').textContent = state.keys.red;

    document.getElementById('hud-status-badge').style.display = state.poisoned ? 'inline-block' : 'none';
    document.getElementById('sp-poison-row').style.display = state.poisoned ? 'flex' : 'none';

    document.getElementById('sp-tower-name').textContent = currentTower.name;
    document.getElementById('sp-hero-tag').textContent = state.heroName || '';
    document.getElementById('sp-hero-tag').style.color = state.swordColor || '#74b9ff';
    document.getElementById('sp-hp').textContent = state.hp;
    document.getElementById('sp-atk').textContent = state.atk;
    document.getElementById('sp-def').textContent = state.def;
    document.getElementById('sp-gold').textContent = state.gold;
    document.getElementById('sp-soul').textContent = `${state.soul} / 100`;
    document.getElementById('weapon-name').textContent = state.weapon;
    document.getElementById('shield-name').textContent = state.shield;
    document.getElementById('mobile-equip').textContent = `${state.weapon.slice(0,2)}/${state.shield.slice(0,2)}`;

    const btnSkill = document.getElementById('btn-skill');
    btnSkill.classList.remove('ready', 'active');
    if (state.skillActive) {
      btnSkill.classList.add('active');
      btnSkill.innerHTML = `破甲就绪`;
    } else if (state.soul >= 100) {
      btnSkill.classList.add('ready');
      btnSkill.innerHTML = `破甲斩(满)`;
    } else {
      btnSkill.innerHTML = `破甲(<span id="skill-pct">${state.soul}</span>%)`;
    }

    document.getElementById('btn-undo').disabled = undoStack.length === 0 || !!activeBattle;
    document.getElementById('btn-load').disabled = !savedSnapshots[currentTower.id] || !!activeBattle;

    if (hoverTile) updateInsight(hoverTile.x, hoverTile.y);
    render();
  }

  function getTraitTagHtml(ent) {
    if (!ent.trait && !ent.boss) return '';
    let html = '';
    if (ent.trait === 'magic') html += `<span class="tag tag-magic">魔攻(无视防御)</span>`;
    if (ent.trait === 'first') html += `<span class="tag tag-first">先攻</span>`;
    if (ent.trait === 'double') html += `<span class="tag tag-multi">二连击</span>`;
    if (ent.trait === 'poison') html += `<span class="tag tag-poison">剧毒</span>`;
    if (ent.boss) html += `<span class="tag tag-boss">守关BOSS</span>`;
    return html;
  }

  function updateInsight(x, y) {
    const code = state.maps[state.floor][y][x];
    const ent = ENTITIES[code];
    const box = document.getElementById('insight-box');
    const mobBar = document.getElementById('mobile-insight');
    if (!ent || code === '.' || code === '#') return;

    if (ent.type === 'monster') {
      const sim = calcBattle(ent, state.skillActive);
      const lossText = sim.turns === Infinity
        ? `<span style="color:#ff5252;font-weight:bold;">无法破防！(需攻&gt;${sim.effectiveDef})</span>`
        : (sim.canWin
            ? `<span style="color:${sim.loss === 0 ? '#55efc4' : '#ffeaa7'};font-weight:bold;">战损: -${sim.loss} HP</span>`
            : `<span style="color:#ff5252;font-weight:bold;">血量不足(-${sim.loss})</span>`);
      box.innerHTML = `
        <div style="font-size:14.5px;font-weight:bold;color:#fff;margin-bottom:4px;">${ent.name}${getTraitTagHtml(ent)}</div>
        <div>生命: <b>${ent.hp}</b> | 攻击: <b>${ent.atk}</b> | 防御: <b>${ent.def}</b>${state.skillActive ? ` <span style="color:#f5b942">(→${sim.effectiveDef})</span>` : ''}</div>
        <div>掉落金币: <b style="color:#ffeaa7">+${ent.gold}</b></div>
        <div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.1);">${lossText}</div>
      `;
      const tLabel = ent.traitName ? `[${ent.traitName}]` : '';
      mobBar.innerHTML = `<b>${ent.name}${tLabel}</b> → ${lossText}`;
    } else {
      box.innerHTML = `
        <div style="font-size:14px;font-weight:bold;color:var(--accent-gold);margin-bottom:4px;">${ent.name}</div>
        <div>${ent.desc || ''}</div>
      `;
      mobBar.innerHTML = `<b>${ent.name}</b>：${ent.desc || ''}`;
    }
  }

  function applyStepPassiveEffects() {
    if (state.poisoned) {
      state.hp = Math.max(1, state.hp - 12);
    }
  }

  function tryMove(dx, dy) {
    if (state.gameOver || activeBattle) return false;
    const nx = state.px + dx;
    const ny = state.py + dy;
    if (nx < 0 || nx >= 11 || ny < 0 || ny >= 11) return false;

    const code = state.maps[state.floor][ny][nx];
    const ent = ENTITIES[code];
    if (!ent || ent.type === 'wall') {
      stopAutoPath();
      return false;
    }

    if (ent.type === 'gate') {
      sfx.error();
      showToast('封印铁栅紧锁！需先踩下本层的符文机关按钮');
      stopAutoPath();
      return false;
    }

    if (ent.type === 'secret_wall') {
      pushUndo();
      state.maps[state.floor][ny][nx] = '.';
      sfx.door();
      showToast('✨ 发现了隐藏的暗墙通道！');
      updateUI();
      return true;
    }

    if (ent.type === 'door') {
      if (state.keys[ent.color] > 0) {
        pushUndo();
        state.keys[ent.color]--;
        state.maps[state.floor][ny][nx] = '.';
        sfx.door();
        showToast(`开启了${ent.name}`);
        updateUI();
        return true;
      } else {
        sfx.error();
        showToast('缺少对应的钥匙！');
        stopAutoPath();
        return false;
      }
    }

    if (ent.type === 'shop') { stopAutoPath(); openShopModal(false); return false; }
    if (ent.type === 'high_shop') { stopAutoPath(); openShopModal(true); return false; }
    if (ent.type === 'merchant') { stopAutoPath(); openMerchantModal(); return false; }
    if (ent.type === 'npc') { stopAutoPath(); openNpcModal(); return false; }

    if (ent.type === 'monster') {
      const sim = calcBattle(ent, state.skillActive);
      if (!sim.canWin) {
        sfx.error();
        showToast(sim.turns === Infinity ? `无法破防！需要攻击力 > ${sim.effectiveDef}` : `生命值不足！预计战损 ${sim.loss} HP`);
        stopAutoPath();
        return false;
      }
      startTurnBasedBattle(nx, ny, ent, sim);
      return true;
    }

    if (ent.type === 'stairs_up' || ent.type === 'stairs_down') {
      stopAutoPath();
      pushUndo();
      const nextFloor = ent.type === 'stairs_up' ? state.floor + 1 : state.floor - 1;
      const targetCode = ent.type === 'stairs_up' ? 'D' : 'U';
      state.floor = nextFloor;
      state.maxVisitedFloor = Math.max(state.maxVisitedFloor, nextFloor);
      for (let y = 0; y < 11; y++) {
        for (let x = 0; x < 11; x++) {
          if (state.maps[nextFloor][y][x] === targetCode) {
            state.px = x;
            state.py = y;
          }
        }
      }
      sfx.step();
      showToast(`进入【${currentTower.shortName}】第 ${state.floor + 1} 层`);
      updateUI();
      return true;
    }

    if (ent.type === 'lava') {
      if (!state.hasAmulet && state.hp <= 45) {
        sfx.error();
        showToast('生命不足以承受岩浆灼烧（需 > 45 HP 或佩戴熔岩护符）');
        stopAutoPath();
        return false;
      }
      pushUndo();
      state.px = nx;
      state.py = ny;
      stepsCount++;
      applyStepPassiveEffects();
      if (!state.hasAmulet) {
        state.hp -= 45;
        sfx.lava();
        spawnHitVfx(nx, ny, 'mon_claw', '-45 灼烧', '#ff5252');
        showToast('炽热岩浆灼烧！损失 45 HP');
      } else {
        sfx.step();
      }
      updateUI();
      return true;
    }

    if (ent.type === 'spikes') {
      if (state.hp <= 25) {
        sfx.error();
        showToast('生命不足以硬闯地刺陷阱（需 > 25 HP）');
        stopAutoPath();
        return false;
      }
      pushUndo();
      state.px = nx;
      state.py = ny;
      stepsCount++;
      applyStepPassiveEffects();
      state.hp -= 25;
      sfx.claw();
      spawnHitVfx(nx, ny, 'mon_claw', '-25 地刺', '#ff7675');
      showToast('踩中锋利地刺！损失 25 HP');
      updateUI();
      return true;
    }

    if (ent.type === 'switch') {
      pushUndo();
      state.px = nx;
      state.py = ny;
      state.maps[state.floor][ny][nx] = '.';
      let opened = 0;
      for (let y = 0; y < 11; y++) {
        for (let x = 0; x < 11; x++) {
          if (state.maps[state.floor][y][x] === 'G') {
            state.maps[state.floor][y][x] = '.';
            opened++;
          }
        }
      }
      stepsCount++;
      applyStepPassiveEffects();
      sfx.door();
      showToast(`⚙️ 机关启动！解除了本层 ${opened} 道封印铁栅！`);
      updateUI();
      return true;
    }

    if (ent.type === 'portal') {
      stopAutoPath();
      pushUndo();
      let destX = nx, destY = ny;
      for (let y = 0; y < 11; y++) {
        for (let x = 0; x < 11; x++) {
          if (state.maps[state.floor][y][x] === 'T' && (x !== nx || y !== ny)) {
            destX = x;
            destY = y;
          }
        }
      }
      state.px = destX;
      state.py = destY;
      stepsCount++;
      applyStepPassiveEffects();
      sfx.portal();
      showToast('🌀 触发双子传送阵，瞬间空间跃迁！');
      updateUI();
      return true;
    }

    const gBonus = state.gemBonus || 0;
    const pMult = state.potionMult || 1.0;

    pushUndo();
    if (ent.type === 'item') {
      sfx.item();
      switch (ent.effect) {
        case 'key_y': state.keys.yellow++; showToast('获得 黄钥匙 +1'); break;
        case 'key_b': state.keys.blue++; showToast('获得 蓝钥匙 +1'); break;
        case 'key_r': state.keys.red++; showToast('获得 红钥匙 +1'); break;
        case 'key_all':
          state.keys.yellow++; state.keys.blue++; state.keys.red++;
          showToast('获得【万能钥匙串】，三色钥匙各 +1！');
          break;
        case 'hp_small':
        case 'hp_large': {
          const heal = Math.round(ent.val * pMult);
          state.hp += heal;
          showToast(`饮用${ent.name}，生命 +${heal}`);
          break;
        }
        case 'antidote': {
          const heal = Math.round(120 * pMult);
          state.poisoned = false;
          state.hp += heal;
          showToast(`饮用翡翠解毒剂，剧毒已解除，生命 +${heal}！`);
          break;
        }
        case 'atk': {
          const gain = ent.val + gBonus;
          state.atk += gain;
          showToast(`吸收红宝石，攻击 +${gain}`);
          break;
        }
        case 'def': {
          const gain = ent.val + gBonus;
          state.def += gain;
          showToast(`吸收蓝宝石，防御 +${gain}`);
          break;
        }
        case 'sword1': state.atk += ent.val; state.weapon = '精钢长剑'; showToast(`⚔️ 装备【精钢长剑】，攻击力 +${ent.val}！`); break;
        case 'sword2': state.atk += ent.val; state.weapon = '破晓圣剑'; showToast(`✨ 拔出【破晓圣剑】，攻击力 +${ent.val}！`); break;
        case 'sword3': state.atk += ent.val; state.weapon = '王者圣剑·终焉'; showToast(`👑 觉醒【王者圣剑·终焉】，攻击力 +${ent.val}！`); break;
        case 'shield1': state.def += ent.val; state.shield = '秘银圆盾'; showToast(`🛡️ 装备【秘银圆盾】，防御力 +${ent.val}！`); break;
        case 'shield2': state.def += ent.val; state.shield = '圣光壁垒'; showToast(`🌟 装备【圣光壁垒】，防御力 +${ent.val}！`); break;
        case 'amulet': state.hasAmulet = true; showToast('🔥 获得【熔岩护符】，从此无惧岩浆灼烧！'); break;
      }
      state.maps[state.floor][ny][nx] = '.';
    } else {
      sfx.step();
    }

    state.px = nx;
    state.py = ny;
    stepsCount++;
    applyStepPassiveEffects();
    updateUI();
    return true;
  }

  function findPath(tx, ty) {
    if (tx === state.px && ty === state.py) return [];
    const grid = state.maps[state.floor];
    const visited = Array.from({ length: 11 }, () => Array(11).fill(false));
    const queue = [{ x: state.px, y: state.py, path: [] }];
    visited[state.py][state.px] = true;
    const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || nx >= 11 || ny < 0 || ny >= 11 || visited[ny][nx]) continue;
        visited[ny][nx] = true;
        const code = grid[ny][nx];
        const ent = ENTITIES[code];
        const nextPath = [...cur.path, [dx, dy]];

        if (nx === tx && ny === ty) {
          if (ent.type === 'wall' || ent.type === 'gate') return null;
          return nextPath;
        }
        const safeLava = (code === '~' && state.hasAmulet);
        if (code === '.' || code === 'U' || code === 'D' || ent.type === 'item' || safeLava) {
          queue.push({ x: nx, y: ny, path: nextPath });
        }
      }
    }
    return null;
  }

  function startAutoPath(path) {
    stopAutoPath();
    autoPath = path;
    if (autoPath.length === 0) return;
    autoTimer = setInterval(() => {
      if (activeBattle) return;
      if (autoPath.length === 0) {
        stopAutoPath();
        return;
      }
      const [dx, dy] = autoPath.shift();
      const ok = tryMove(dx, dy);
      if (!ok) stopAutoPath();
    }, 90);
  }

  function stopAutoPath() {
    autoPath = [];
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');

  function openModal(title, html) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.style.display = 'flex';
  }
  function closeModal() {
    modalBackdrop.style.display = 'none';
  }
  document.getElementById('modal-close').onclick = closeModal;
  modalBackdrop.onclick = (e) => { if (e.target === modalBackdrop) closeModal(); };

  function openShopModal(isHigh) {
    const renderShop = () => {
      const c = isHigh ? state.highShopCost : state.shopCost;
      const hpGain = isHigh ? 650 : 260;
      const statGain = isHigh ? 9 : 4;
      openModal(isHigh ? '🌌 星界大祭坛 (高阶强化)' : '⛩️ 贪婪之神祭坛', `
        <p style="margin-bottom:10px;color:var(--text-dim);">献上金币换取力量强化（当前持有: <b style="color:#ffeaa7">${state.gold} 金币</b>）</p>
        <div class="shop-item">
          <div><b>生命赐福</b><br><span style="font-size:12px;color:#ff7675">生命值 +${hpGain}</span></div>
          <button class="btn" onclick="window.__buyStat('hp', ${isHigh})" ${state.gold < c ? 'disabled' : ''}>${c} 金</button>
        </div>
        <div class="shop-item">
          <div><b>战神祝福</b><br><span style="font-size:12px;color:#74b9ff">攻击力 +${statGain}</span></div>
          <button class="btn" onclick="window.__buyStat('atk', ${isHigh})" ${state.gold < c ? 'disabled' : ''}>${c} 金</button>
        </div>
        <div class="shop-item">
          <div><b>守护神佑</b><br><span style="font-size:12px;color:#55efc4">防御力 +${statGain}</span></div>
          <button class="btn" onclick="window.__buyStat('def', ${isHigh})" ${state.gold < c ? 'disabled' : ''}>${c} 金</button>
        </div>
      `);
    };
    window.__buyStat = (type, high) => {
      const cost = high ? state.highShopCost : state.shopCost;
      if (state.gold < cost) return;
      pushUndo();
      state.gold -= cost;
      if (high) {
        state.highShopCost += 30;
        if (type === 'hp') state.hp += 650;
        if (type === 'atk') state.atk += 9;
        if (type === 'def') state.def += 9;
      } else {
        state.shopCost += 15;
        if (type === 'hp') state.hp += 260;
        if (type === 'atk') state.atk += 4;
        if (type === 'def') state.def += 4;
      }
      sfx.item();
      updateUI();
      renderShop();
    };
    renderShop();
  }

  function openMerchantModal() {
    const renderMerch = () => {
      openModal('💰 黑市钥匙商', `
        <p style="margin-bottom:10px;color:var(--text-dim);">“只要金币足够，任何门锁都不是阻碍。”（持有: <b style="color:#ffeaa7">${state.gold} 金币</b>）</p>
        <div class="shop-item">
          <div><b style="color:#ffd54f">黄钥匙 +1</b><br><span style="font-size:12px;color:var(--text-dim)">开启黄铜门</span></div>
          <button class="btn" onclick="window.__buyKey('yellow', 25)" ${state.gold < 25 ? 'disabled' : ''}>25 金</button>
        </div>
        <div class="shop-item">
          <div><b style="color:#64b5f6">蓝钥匙 +1</b><br><span style="font-size:12px;color:var(--text-dim)">开启寒铁蓝门</span></div>
          <button class="btn" onclick="window.__buyKey('blue', 65)" ${state.gold < 65 ? 'disabled' : ''}>65 金</button>
        </div>
        <div class="shop-item">
          <div><b style="color:#ff8a80">红钥匙 +1</b><br><span style="font-size:12px;color:var(--text-dim)">开启封印红门</span></div>
          <button class="btn" onclick="window.__buyKey('red', 140)" ${state.gold < 140 ? 'disabled' : ''}>140 金</button>
        </div>
      `);
    };
    window.__buyKey = (color, price) => {
      if (state.gold < price) return;
      pushUndo();
      state.gold -= price;
      state.keys[color]++;
      sfx.item();
      updateUI();
      renderMerch();
    };
    renderMerch();
  }

  function openNpcModal() {
    let rewardHtml = '';
    if (!state.npcTalked) {
      pushUndo();
      state.npcTalked = true;
      state.soul = Math.min(100, state.soul + 50);
      updateUI();
      rewardHtml = `<div style="margin-top:10px;padding:8px;background:rgba(245,185,66,0.15);border:1px solid var(--accent-gold);border-radius:6px;color:#ffe082;">✨ 贤者为你注入了剑魂之力（剑魂能量 +50）！</div>`;
    }
    openModal('🧙 封印贤者的忠告', `${currentTower.npcText}${rewardHtml}`);
  }

  function openBookModal() {
    const grid = state.maps[state.floor];
    const seen = new Set();
    const list = [];
    for (let y = 0; y < 11; y++) {
      for (let x = 0; x < 11; x++) {
        const c = grid[y][x];
        if (ENTITIES[c] && ENTITIES[c].type === 'monster' && !seen.has(c)) {
          seen.add(c);
          list.push(ENTITIES[c]);
        }
      }
    }
    if (list.length === 0) {
      openModal(`📖 第 ${state.floor + 1} 层怪物图鉴`, '<p style="color:var(--text-dim);">当前楼层已无存活魔物。</p>');
      return;
    }
    const html = list.map(m => {
      const sim = calcBattle(m, state.skillActive);
      const badge = sim.turns === Infinity
        ? `<span style="color:#ff5252;font-weight:bold;">无法破防</span>`
        : `<span style="color:${sim.canWin ? (sim.loss === 0 ? '#55efc4' : '#ffeaa7') : '#ff5252'};font-weight:bold;">战损: -${sim.loss} HP</span>`;
      return `
        <div class="monster-list-item">
          <div>
            <div style="font-weight:bold;font-size:14px;color:${m.color}">${m.name}${getTraitTagHtml(m)}</div>
            <div style="font-size:12px;color:var(--text-dim);">血 ${m.hp} | 攻 ${m.atk} | 防 ${m.def} | 金 ${m.gold}</div>
          </div>
          <div>${badge}</div>
        </div>
      `;
    }).join('');
    openModal(`📖 ${currentTower.shortName} · 第 ${state.floor + 1} 层怪物图鉴`, html);
  }

  function openJumpModal() {
    let btns = '';
    for (let f = 0; f <= state.maxVisitedFloor; f++) {
      const isCur = f === state.floor;
      btns += `<button class="btn ${isCur ? 'btn-sword ready' : ''}" style="justify-content:center;" onclick="window.__jumpFloor(${f})">第 ${f + 1} 层</button>`;
    }
    window.__jumpFloor = (f) => {
      closeModal();
      if (f === state.floor) return;
      stopAutoPath();
      pushUndo();
      state.floor = f;
      if (f === 0) {
        state.px = state.startX;
        state.py = state.startY;
      } else {
        for (let y = 0; y < 11; y++) {
          for (let x = 0; x < 11; x++) {
            if (state.maps[f][y][x] === 'D') {
              state.px = x; state.py = y;
            }
          }
        }
      }
      sfx.portal();
      showToast(`已跃迁至【${currentTower.shortName}】第 ${f + 1} 层`);
      updateUI();
    };
    openModal('🧭 空间罗盘 · 楼层跃迁', `
      <p style="margin-bottom:10px;color:var(--text-dim);">可快速往返于已探索过的楼层：</p>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">${btns}</div>
    `);
  }

  function triggerVictory() {
    state.gameOver = true;
    clearedTowers.add(currentTower.id);
    localStorage.setItem('mot_v55_cleared', JSON.stringify([...clearedTowers]));
    sfx.win();
    const rank = state.hp >= 1500 ? 'SSS · 创世剑圣' : (state.hp >= 650 ? 'S · 传说勇者' : 'A · 凯旋英雄');
    openModal(`🏆 ${currentTower.name} · 通关！`, `
      <div style="text-align:center;padding:8px 0;">
        <div style="font-size:20px;font-weight:bold;color:var(--accent-gold);margin-bottom:6px;">通关评级：${rank}</div>
        <p style="color:var(--text-dim);margin-bottom:14px;">守关魔王已化为灰烬，圣剑的光芒照亮了整座魔塔！</p>
        <div style="background:rgba(0,0,0,0.3);padding:10px;border-radius:8px;text-align:left;margin-bottom:14px;">
          <div>出征英雄：<b>${state.heroName}</b></div>
          <div>最终装备：<b>${state.weapon} / ${state.shield}</b></div>
          <div>剩余生命：<b style="color:#ff7675">${state.hp} HP</b></div>
          <div>最终攻防：<b style="color:#74b9ff">${state.atk}</b> / <b style="color:#55efc4">${state.def}</b></div>
          <div>总行动步数：<b>${stepsCount} 步</b></div>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-sword ready" style="flex:1;justify-content:center;" onclick="window.__returnHubFromWin()">🏰 返回五塔大厅</button>
          <button class="btn" style="flex:1;justify-content:center;" onclick="window.__replayCurrentTower()">🔄 再战本塔</button>
        </div>
      </div>
    `);
  }

  window.__returnHubFromWin = () => { closeModal(); openTowerHub(); };
  window.__replayCurrentTower = () => { closeModal(); initGame(currentTower, getSelectedHero()); };

  function getShakeOffset(gx, gy) {
    if (!shakeTarget || shakeTarget.x !== gx || shakeTarget.y !== gy) return [0, 0];
    const rem = shakeTarget.endTime - performance.now();
    if (rem <= 0) return [0, 0];
    const amp = (rem / 170) * 5;
    return [(Math.random() - 0.5) * 2 * amp, (Math.random() - 0.5) * 2 * amp];
  }

  function drawHero(px, py, s) {
    const [sx, sy] = getShakeOffset(state.px, state.py);
    const cx = px + s / 2 + sx;
    const cy = py + s / 2 + sy;
    const r = s * 0.34;

    if (state.skillActive) {
      ctx.save();
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.43, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = state.heroColor || '#2980b9';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.85, cy + r * 0.9);
    ctx.lineTo(cx, cy - r * 0.5);
    ctx.lineTo(cx + r * 0.85, cy + r * 0.9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ecf0f1';
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.15, r * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffeaa7';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.35, r * 0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = state.swordColor || '#3498db';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.42, r * 0.46, Math.PI, 0);
    ctx.fill();

    if (state.shield !== '破旧木盾') {
      ctx.fillStyle = state.shield === '圣光壁垒' ? '#f5b942' : '#55efc4';
      ctx.beginPath();
      ctx.arc(cx - r * 0.68, cy + r * 0.18, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = state.weapon.includes('终焉') ? '#ff5252' : (state.weapon.includes('破晓') ? '#f5b942' : (state.swordColor || '#74b9ff'));
    ctx.lineWidth = Math.max(2.6, s * 0.085);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.65, cy + r * 0.45);
    ctx.lineTo(cx + r * 0.98, cy - r * 0.78);
    ctx.stroke();
  }

  function drawMonster(ent, gx, gy, px, py, s) {
    const [sx, sy] = getShakeOffset(gx, gy);
    const cx = px + s / 2 + sx;
    const cy = py + s / 2 + sy;
    const r = s * 0.32;

    ctx.fillStyle = ent.color;
    if (ent.id === '1' || ent.id === '2') {
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.15, r * 0.85, Math.PI, 0);
      ctx.quadraticCurveTo(cx + r * 0.95, cy + r * 0.8, cx, cy + r * 0.8);
      ctx.quadraticCurveTo(cx - r * 0.95, cy + r * 0.8, cx - r * 0.85, cy + r * 0.15);
      ctx.fill();
    } else if (ent.boss || ent.id === 'w') {
      ctx.beginPath();
      ctx.arc(cx, cy + 2, r * (ent.boss ? 1.08 : 0.94), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ent.boss ? '#f5b942' : '#ff7675';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.8, cy - r * 0.5);
      ctx.lineTo(cx - r * 1.1, cy - r * 1.15);
      ctx.lineTo(cx - r * 0.3, cy - r * 0.85);
      ctx.moveTo(cx + r * 0.8, cy - r * 0.5);
      ctx.lineTo(cx + r * 1.1, cy - r * 1.15);
      ctx.lineTo(cx + r * 0.3, cy - r * 0.85);
      ctx.fill();
    } else if (ent.id === '9') {
      ctx.fillRect(cx - r * 0.75, cy - r * 0.8, r * 1.5, r * 1.6);
      ctx.strokeStyle = '#ecf0f1';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - r * 0.75, cy - r * 0.8, r * 1.5, r * 1.6);
    } else if (ent.trait === 'magic') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.95);
      ctx.lineTo(cx + r * 0.85, cy + r * 0.78);
      ctx.lineTo(cx - r * 0.85, cy + r * 0.78);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#0f111a';
    ctx.beginPath();
    ctx.arc(cx - r * 0.3, cy - r * 0.05, Math.max(1.8, s * 0.05), 0, Math.PI * 2);
    ctx.arc(cx + r * 0.3, cy - r * 0.05, Math.max(1.8, s * 0.05), 0, Math.PI * 2);
    ctx.fill();

    if (activeBattle && activeBattle.mx === gx && activeBattle.my === gy) {
      const barW = s - 6;
      const barH = 5;
      const bx = px + 3;
      const by = py + 2;
      const ratio = Math.max(0, activeBattle.curHp / activeBattle.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = '#ff5252';
      ctx.fillRect(bx, by, barW * ratio, barH);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(bx, by, barW, barH);
    } else {
      const sim = calcBattle(ent, state.skillActive);
      let badgeColor = '#ff5252';
      if (sim.canWin) {
        badgeColor = sim.loss <= state.hp * 0.25 ? '#2ecc71' : '#f1c40f';
      }
      ctx.fillStyle = badgeColor;
      ctx.beginPath();
      ctx.arc(px + s - 6, py + s - 6, Math.max(3.5, s * 0.11), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f111a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  function drawItem(ent, px, py, s) {
    const cx = px + s / 2;
    const cy = py + s / 2;
    const r = s * 0.26;

    if (ent.effect.startsWith('key_')) {
      if (ent.effect === 'key_all') {
        ['#f5b942', '#4da6ff', '#ff5252'].forEach((col, idx) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx + (idx - 1) * 4, cy + (idx === 1 ? -3 : 2), r * 0.4, 0, Math.PI * 2);
          ctx.stroke();
        });
        return;
      }
      const cMap = { key_y: '#f5b942', key_b: '#4da6ff', key_r: '#ff5252' };
      ctx.strokeStyle = cMap[ent.effect];
      ctx.lineWidth = Math.max(2.2, s * 0.07);
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.45, r * 0.45, 0, Math.PI * 2);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy + r * 0.9);
      ctx.lineTo(cx + r * 0.45, cy + r * 0.9);
      ctx.stroke();
    } else if (ent.effect === 'hp_small' || ent.effect === 'hp_large' || ent.effect === 'antidote') {
      ctx.fillStyle = ent.effect === 'antidote' ? '#2ecc71' : (ent.effect === 'hp_small' ? '#ff7675' : '#d63031');
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.2, ent.effect === 'hp_large' ? r * 0.85 : r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dfe6e9';
      ctx.fillRect(cx - r * 0.25, cy - r * 0.8, r * 0.5, r * 0.4);
    } else if (ent.effect === 'atk' || ent.effect === 'def') {
      ctx.fillStyle = ent.effect === 'atk' ? '#ff5252' : '#4da6ff';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.85);
      ctx.lineTo(cx + r * 0.75, cy);
      ctx.lineTo(cx, cy + r * 0.85);
      ctx.lineTo(cx - r * 0.75, cy);
      ctx.closePath();
      ctx.fill();
    } else if (ent.effect.startsWith('sword')) {
      ctx.strokeStyle = ent.effect === 'sword3' ? '#ff5252' : (ent.effect === 'sword2' ? '#f5b942' : '#74b9ff');
      ctx.lineWidth = Math.max(3, s * 0.09);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.7, cy + r * 0.7);
      ctx.lineTo(cx + r * 0.75, cy - r * 0.75);
      ctx.moveTo(cx - r * 0.55, cy + r * 0.15);
      ctx.lineTo(cx - r * 0.15, cy + r * 0.55);
      ctx.stroke();
    } else if (ent.effect.startsWith('shield')) {
      ctx.fillStyle = ent.effect === 'shield2' ? '#f5b942' : '#55efc4';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.7, cy - r * 0.65);
      ctx.lineTo(cx + r * 0.7, cy - r * 0.65);
      ctx.lineTo(cx + r * 0.6, cy + r * 0.2);
      ctx.lineTo(cx, cy + r * 0.85);
      ctx.lineTo(cx - r * 0.6, cy + r * 0.2);
      ctx.closePath();
      ctx.fill();
    } else if (ent.effect === 'amulet') {
      ctx.strokeStyle = '#ff7675';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f5b942';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawVfxAndTexts(s) {
    const now = performance.now();

    for (const v of vfxList) {
      const t = Math.min(1, (now - v.startTime) / v.duration);
      const alpha = 1 - t;
      const cx = v.x * s + s / 2;
      const cy = v.y * s + s / 2;
      const r = s * 0.42;

      ctx.save();
      ctx.globalAlpha = alpha;

      if (t < 0.35) {
        ctx.fillStyle = v.type === 'mon_claw' ? 'rgba(255, 82, 82, 0.45)' : (v.type === 'magic_blast' ? 'rgba(155, 89, 182, 0.5)' : 'rgba(255, 255, 255, 0.55)');
        ctx.fillRect(v.x * s + 2, v.y * s + 2, s - 4, s - 4);
      }

      if (v.type === 'hero_slash') {
        ctx.strokeStyle = state.swordColor || '#74b9ff';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - r, cy + r);
        ctx.lineTo(cx + r, cy - r);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.75, cy + r * 0.75);
        ctx.lineTo(cx + r * 0.75, cy - r * 0.75);
        ctx.stroke();
      } else if (v.type === 'break_slash') {
        ctx.strokeStyle = '#f5b942';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - r * 1.1, cy - r * 1.1);
        ctx.lineTo(cx + r * 1.1, cy + r * 1.1);
        ctx.moveTo(cx + r * 1.1, cy - r * 1.1);
        ctx.lineTo(cx - r * 1.1, cy + r * 1.1);
        ctx.stroke();

        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r * (0.4 + t * 0.8), 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.type === 'magic_blast') {
        ctx.strokeStyle = '#d29bfd';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(cx, cy, r * (0.2 + t * 0.85), 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.type === 'mon_claw') {
        ctx.strokeStyle = '#ff5252';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (let i = -1; i <= 1; i++) {
          const off = i * (s * 0.14);
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.7 + off, cy - r * 0.7 - off * 0.4);
          ctx.lineTo(cx + r * 0.7 + off, cy + r * 0.7 - off * 0.4);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    for (const ft of floatTexts) {
      const t = Math.min(1, (now - ft.startTime) / ft.duration);
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const cx = ft.x * s + s / 2;
      const cy = ft.y * s + s * 0.25 - t * (s * 0.55);

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `bold ${Math.max(11.5, Math.floor(s * 0.32))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#0f111a';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, cx, cy);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, cx, cy);
      ctx.restore();
    }
  }

  function render() {
    if (!state) return;
    const s = tileSize;
    ctx.clearRect(0, 0, s * 11, s * 11);
    const grid = state.maps[state.floor];

    for (let y = 0; y < 11; y++) {
      for (let x = 0; x < 11; x++) {
        const px = x * s;
        const py = y * s;
        const code = grid[y][x];
        const ent = ENTITIES[code];

        ctx.fillStyle = (x + y) % 2 === 0 ? '#181c2b' : '#151926';
        ctx.fillRect(px, py, s, s);
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.strokeRect(px, py, s, s);

        if (!ent || code === '.') continue;

        if (ent.type === 'wall' || ent.type === 'secret_wall') {
          ctx.fillStyle = ent.color;
          ctx.fillRect(px + 1, py + 1, s - 2, s - 2);
          ctx.strokeStyle = '#3d4766';
          ctx.strokeRect(px + 2, py + 2, s - 4, s - 4);
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(px + 2, py + s * 0.48, s - 4, 2);
          if (ent.type === 'secret_wall') {
            ctx.fillStyle = 'rgba(245, 185, 66, 0.35)';
            ctx.beginPath();
            ctx.arc(px + s / 2, py + s / 2, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (ent.type === 'lava') {
          ctx.fillStyle = state.hasAmulet ? 'rgba(192, 57, 43, 0.45)' : '#c0392b';
          ctx.fillRect(px + 1, py + 1, s - 2, s - 2);
          ctx.fillStyle = '#f39c12';
          ctx.beginPath();
          ctx.arc(px + s * 0.35, py + s * 0.4, s * 0.14, 0, Math.PI * 2);
          ctx.arc(px + s * 0.68, py + s * 0.65, s * 0.11, 0, Math.PI * 2);
          ctx.fill();
        } else if (ent.type === 'spikes') {
          ctx.fillStyle = '#95a5a6';
          for (let i = 0; i < 3; i++) {
            const sx = px + s * (0.25 + i * 0.25);
            ctx.beginPath();
            ctx.moveTo(sx, py + s * 0.25);
            ctx.lineTo(sx + s * 0.1, py + s * 0.72);
            ctx.lineTo(sx - s * 0.1, py + s * 0.72);
            ctx.closePath();
            ctx.fill();
          }
        } else if (ent.type === 'switch') {
          ctx.fillStyle = '#2ecc71';
          ctx.beginPath();
          ctx.arc(px + s / 2, py + s / 2, s * 0.24, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (ent.type === 'gate') {
          ctx.fillStyle = '#576574';
          for (let i = 1; i <= 3; i++) {
            ctx.fillRect(px + (s / 4) * i - 1.5, py + 3, 3, s - 6);
          }
          ctx.fillRect(px + 3, py + s * 0.45, s - 6, 3);
        } else if (ent.type === 'portal') {
          ctx.strokeStyle = '#00d2d3';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(px + s / 2, py + s / 2, s * 0.32, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#a29bfe';
          ctx.beginPath();
          ctx.arc(px + s / 2, py + s / 2, s * 0.16, 0, Math.PI * 2);
          ctx.stroke();
        } else if (ent.type === 'door') {
          const colors = { yellow: '#f5b942', blue: '#4da6ff', red: '#ff5252' };
          ctx.fillStyle = colors[ent.color];
          ctx.fillRect(px + 3, py + 3, s - 6, s - 6);
          ctx.fillStyle = '#141722';
          ctx.beginPath();
          ctx.arc(px + s / 2, py + s / 2 - 2, s * 0.11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(px + s / 2 - 2, py + s / 2, 4, s * 0.18);
        } else if (ent.type === 'stairs_up' || ent.type === 'stairs_down') {
          ctx.fillStyle = ent.type === 'stairs_up' ? 'rgba(85, 239, 196, 0.22)' : 'rgba(116, 185, 255, 0.22)';
          ctx.fillRect(px + 3, py + 3, s - 6, s - 6);
          ctx.fillStyle = ent.type === 'stairs_up' ? '#55efc4' : '#74b9ff';
          ctx.beginPath();
          if (ent.type === 'stairs_up') {
            ctx.moveTo(px + s * 0.5, py + s * 0.22);
            ctx.lineTo(px + s * 0.78, py + s * 0.72);
            ctx.lineTo(px + s * 0.22, py + s * 0.72);
          } else {
            ctx.moveTo(px + s * 0.5, py + s * 0.78);
            ctx.lineTo(px + s * 0.78, py + s * 0.28);
            ctx.lineTo(px + s * 0.22, py + s * 0.28);
          }
          ctx.closePath();
          ctx.fill();
        } else if (ent.type === 'shop' || ent.type === 'high_shop') {
          ctx.fillStyle = ent.type === 'high_shop' ? '#a29bfe' : '#f5b942';
          ctx.fillRect(px + s * 0.22, py + s * 0.25, s * 0.56, s * 0.12);
          ctx.fillRect(px + s * 0.3, py + s * 0.37, s * 0.1, s * 0.42);
          ctx.fillRect(px + s * 0.6, py + s * 0.37, s * 0.1, s * 0.42);
        } else if (ent.type === 'merchant') {
          ctx.fillStyle = '#ffeaa7';
          ctx.beginPath();
          ctx.arc(px + s / 2, py + s / 2, s * 0.28, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#141722';
          ctx.font = `bold ${Math.floor(s * 0.35)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('$', px + s / 2, py + s / 2 + 1);
        } else if (ent.type === 'npc') {
          ctx.fillStyle = '#a29bfe';
          ctx.beginPath();
          ctx.moveTo(px + s * 0.5, py + s * 0.18);
          ctx.lineTo(px + s * 0.78, py + s * 0.8);
          ctx.lineTo(px + s * 0.22, py + s * 0.8);
          ctx.closePath();
          ctx.fill();
        } else if (ent.type === 'item') {
          drawItem(ent, px, py, s);
        } else if (ent.type === 'monster') {
          drawMonster(ent, x, y, px, py, s);
        }
      }
    }

    if (autoPath.length > 0) {
      let cx = state.px, cy = state.py;
      ctx.fillStyle = 'rgba(245, 185, 66, 0.55)';
      for (const [dx, dy] of autoPath) {
        cx += dx; cy += dy;
        ctx.beginPath();
        ctx.arc(cx * s + s / 2, cy * s + s / 2, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawHero(state.px * s, state.py * s, s);
    drawVfxAndTexts(s);
  }

  canvas.addEventListener('mousemove', (e) => {
    if (!state) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / tileSize);
    const y = Math.floor((e.clientY - rect.top) / tileSize);
    if (x >= 0 && x < 11 && y >= 0 && y < 11) {
      hoverTile = { x, y };
      updateInsight(x, y);
    }
  });

  canvas.addEventListener('click', (e) => {
    if (!state || activeBattle) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / tileSize);
    const y = Math.floor((e.clientY - rect.top) / tileSize);
    if (x < 0 || x >= 11 || y < 0 || y >= 11) return;

    hoverTile = { x, y };
    updateInsight(x, y);

    const dist = Math.abs(x - state.px) + Math.abs(y - state.py);
    if (dist === 1) {
      stopAutoPath();
      tryMove(x - state.px, y - state.py);
      return;
    }

    const path = findPath(x, y);
    if (path && path.length > 0) {
      startAutoPath(path);
    } else if (dist > 1) {
      showToast('无法直接到达该位置');
    }
  });

  window.addEventListener('keydown', (e) => {
    if (hubScreen.style.display === 'flex' || !state || activeBattle) return;
    if (modalBackdrop.style.display === 'flex') {
      if (e.key === 'Escape') closeModal();
      return;
    }
    const keyMap = {
      ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
      ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
      ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
      ArrowRight: [1, 0], d: [1, 0], D: [1, 0]
    };
    if (keyMap[e.key]) {
      e.preventDefault();
      stopAutoPath();
      tryMove(...keyMap[e.key]);
    } else if (e.key === ' ') {
      e.preventDefault();
      toggleSkill();
    } else if (e.key === 'f' || e.key === 'F') {
      openJumpModal();
    } else if (e.key === 'z' || e.key === 'Z') {
      doUndo();
    } else if (e.key === 'l' || e.key === 'L') {
      doLoad();
    }
  });

  function toggleSkill() {
    if (!state || activeBattle) return;
    if (state.skillActive) {
      state.skillActive = false;
      showToast('已取消破甲斩准备状态');
      updateUI();
      return;
    }
    if (state.soul < 100) {
      sfx.error();
      showToast(`剑魂能量不足 (${state.soul}/100)，击败怪物可积攒能量`);
      return;
    }
    state.skillActive = true;
    sfx.skill();
    showToast('圣剑破甲斩已就绪！下次攻击无视敌人 50% 防御');
    updateUI();
  }

  function doUndo() {
    if (!state || undoStack.length === 0 || activeBattle) return;
    stopAutoPath();
    state = undoStack.pop();
    sfx.step();
    showToast('已撤销上一步');
    updateUI();
  }

  function doSave() {
    if (!state || activeBattle) return;
    savedSnapshots[currentTower.id] = { state: cloneState(state), stepsCount };
    localStorage.setItem('mot_v55_saves', JSON.stringify(savedSnapshots));
    sfx.item();
    showToast(`【${currentTower.shortName}】进度已保存`);
    updateUI();
  }

  function doLoad() {
    const snap = savedSnapshots[currentTower.id];
    if (!state || !snap || activeBattle) return;
    stopAutoPath();
    pushUndo();
    state = cloneState(snap.state);
    stepsCount = snap.stepsCount;
    sfx.door();
    showToast(`已读取【${currentTower.shortName}】存档`);
    updateUI();
  }

  document.getElementById('btn-hub').onclick = openTowerHub;
  document.getElementById('btn-skill').onclick = toggleSkill;
  document.getElementById('btn-book').onclick = openBookModal;
  document.getElementById('btn-jump').onclick = openJumpModal;
  document.getElementById('btn-undo').onclick = doUndo;
  document.getElementById('btn-save').onclick = doSave;
  document.getElementById('btn-load').onclick = doLoad;

  const dpad = document.getElementById('dpad-overlay');
  document.getElementById('btn-toggle-dpad').onclick = () => {
    dpad.style.display = dpad.style.display === 'grid' ? 'none' : 'grid';
  };
  document.querySelectorAll('.dpad-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!state || activeBattle) return;
      stopAutoPath();
      const d = btn.dataset.dir;
      if (d === 'up') tryMove(0, -1);
      if (d === 'down') tryMove(0, 1);
      if (d === 'left') tryMove(-1, 0);
      if (d === 'right') tryMove(1, 0);
    });
  });

  initGame(TOWERS[0], HEROES[0]);
  openTowerHub();
})();