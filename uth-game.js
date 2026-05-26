// Ultimate Texas Hold'em 单机训练版核心逻辑
// 抽象：牌、牌型评估、游戏阶段、结算与统计

const SUITS = ["♠", "♥", "♣", "♦"];
const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]; // J=11 Q=12 K=13 A=14

function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

function shuffle(deck) {
  const arr = deck.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function rankToLabel(rank) {
  if (rank === 14) return "A";
  if (rank === 13) return "K";
  if (rank === 12) return "Q";
  if (rank === 11) return "J";
  return String(rank);
}

function isRedSuit(suit) {
  return suit === "♥" || suit === "♦";
}

// 评估 7 张牌的最佳 5 张德州扑克牌型
// 返回 { category, primaryRank, kickerRanks[], name }
// category 越大牌越大：9 皇家同花顺, 8 同花顺, 7 四条, 6 葫芦, 5 同花, 4 顺子, 3 三条, 2 两对, 1 一对, 0 高牌
function evaluateHand(cards) {
  if (cards.length !== 7) {
    throw new Error("evaluateHand expects 7 cards");
  }

  const byRank = new Map();
  const bySuit = new Map();
  for (const c of cards) {
    if (!byRank.has(c.rank)) byRank.set(c.rank, []);
    byRank.get(c.rank).push(c);
    if (!bySuit.has(c.suit)) bySuit.set(c.suit, []);
    bySuit.get(c.suit).push(c);
  }

  const ranksDesc = Array.from(new Set(cards.map((c) => c.rank))).sort((a, b) => b - a);

  function getStraightRanks(ranks) {
    const uniq = Array.from(new Set(ranks)).sort((a, b) => a - b);
    const extended = uniq.slice();
    if (uniq.includes(14)) extended.unshift(1);
    let bestHigh = null;
    let run = 1;
    for (let i = 1; i < extended.length; i++) {
      if (extended[i] === extended[i - 1] + 1) {
        run++;
        if (run >= 5) {
          bestHigh = extended[i];
        }
      } else {
        run = 1;
      }
    }
    if (!bestHigh) return null;
    if (bestHigh === 5) {
      return 5;
    }
    return bestHigh;
  }

  let flushSuit = null;
  for (const [suit, cardsOfSuit] of bySuit.entries()) {
    if (cardsOfSuit.length >= 5) {
      flushSuit = suit;
      break;
    }
  }

  let straightFlushHigh = null;
  if (flushSuit) {
    const flushRanks = bySuit
      .get(flushSuit)
      .map((c) => c.rank)
      .sort((a, b) => b - a);
    straightFlushHigh = getStraightRanks(flushRanks);
  }

  if (straightFlushHigh) {
    if (straightFlushHigh === 14) {
      return {
        category: 9,
        primary: 14,
        kickers: [],
        name: "Royal Flush",
      };
    }
    return {
      category: 8,
      primary: straightFlushHigh,
      kickers: [],
      name: "Straight Flush",
    };
  }

  const rankCounts = Array.from(byRank.entries())
    .map(([rank, arr]) => ({ rank, count: arr.length }))
    .sort((a, b) => b.count - a.count || b.rank - a.rank);

  if (rankCounts[0].count === 4) {
    const fourRank = rankCounts[0].rank;
    const kicker = ranksDesc.find((r) => r !== fourRank);
    return {
      category: 7,
      primary: fourRank,
      kickers: [kicker],
      name: "Four of a Kind",
    };
  }

  const tripleRanks = rankCounts.filter((e) => e.count === 3).map((e) => e.rank);
  const pairRanks = rankCounts.filter((e) => e.count === 2).map((e) => e.rank);

  if (tripleRanks.length >= 2 || (tripleRanks.length === 1 && pairRanks.length >= 1)) {
    const mainTrip = Math.max(...tripleRanks);
    let second;
    if (tripleRanks.length >= 2) {
      second = Math.min(...tripleRanks);
    } else {
      second = Math.max(...pairRanks);
    }
    return {
      category: 6,
      primary: mainTrip,
      kickers: [second],
      name: "Full House",
    };
  }

  if (flushSuit) {
    const flushRanksDesc = bySuit
      .get(flushSuit)
      .map((c) => c.rank)
      .sort((a, b) => b - a)
      .slice(0, 5);
    return {
      category: 5,
      primary: flushRanksDesc[0],
      kickers: flushRanksDesc.slice(1),
      name: "Flush",
    };
  }

  const straightHigh = getStraightRanks(ranksDesc);
  if (straightHigh) {
    return {
      category: 4,
      primary: straightHigh,
      kickers: [],
      name: "Straight",
    };
  }

  if (tripleRanks.length >= 1) {
    const trip = tripleRanks[0];
    const kickers = ranksDesc.filter((r) => r !== trip).slice(0, 2);
    return {
      category: 3,
      primary: trip,
      kickers,
      name: "Three of a Kind",
    };
  }

  if (pairRanks.length >= 2) {
    const [highPair, lowPair] = pairRanks.slice(0, 2);
    const kicker = ranksDesc.find((r) => r !== highPair && r !== lowPair);
    return {
      category: 2,
      primary: highPair,
      kickers: [lowPair, kicker],
      name: "Two Pair",
    };
  }

  if (pairRanks.length === 1) {
    const pair = pairRanks[0];
    const kickers = ranksDesc.filter((r) => r !== pair).slice(0, 3);
    return {
      category: 1,
      primary: pair,
      kickers,
      name: "One Pair",
    };
  }

  return {
    category: 0,
    primary: ranksDesc[0],
    kickers: ranksDesc.slice(1, 5),
    name: "High Card",
  };
}

function compareHands(playerEval, dealerEval) {
  if (playerEval.category !== dealerEval.category) {
    return playerEval.category > dealerEval.category ? 1 : -1;
  }
  if (playerEval.primary !== dealerEval.primary) {
    return playerEval.primary > dealerEval.primary ? 1 : -1;
  }
  const len = Math.max(playerEval.kickers.length, dealerEval.kickers.length);
  for (let i = 0; i < len; i++) {
    const a = playerEval.kickers[i] || 0;
    const b = dealerEval.kickers[i] || 0;
    if (a !== b) {
      return a > b ? 1 : -1;
    }
  }
  return 0;
}

const PAYTABLE = {
  blind: {
    RoyalFlush: 500,
    StraightFlush: 50,
    FourOfAKind: 10,
    FullHouse: 3,
    Flush: 1.5,
    Straight: 1,
  },
  trips: {
    RoyalFlush: 50,
    StraightFlush: 40,
    FourOfAKind: 30,
    FullHouse: 9,
    Flush: 7,
    Straight: 4,
    Trips: 3,
  },
};

function toKeyFromEval(ev) {
  switch (ev.category) {
    case 9:
      return "RoyalFlush";
    case 8:
      return "StraightFlush";
    case 7:
      return "FourOfAKind";
    case 6:
      return "FullHouse";
    case 5:
      return "Flush";
    case 4:
      return "Straight";
    case 3:
      return "Trips";
    default:
      return null;
  }
}

function doesDealerQualify(evalResult) {
  return evalResult.category >= 1;
}

const Phase = {
  BETTING: "betting",
  PREFLOP: "preflop",
  FLOP: "flop",
  RIVER: "river",
  SHOWDOWN: "showdown",
  SETTLED: "settled",
};

const GameState = {
  bankroll: 1000,
  phase: Phase.BETTING,
  deck: [],
  playerHand: [],
  dealerHand: [],
  board: [],
  revealedBoardCount: 0,
  bets: {
    ante: 0,
    blind: 0,
    play: 0,
    trips: 0,
  },
  stats: {
    hands: 0,
    wins: 0,
    pushes: 0,
    losses: 0,
    net: 0,
  },
  lastDelta: 0,
  autoTrips: true,
  resolved: null,
  recentHands: [],
};

const UI = {
  animating: false,
  soundOn: false,
};

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function setAnimating(on) {
  UI.animating = on;
  const wrap = document.getElementById("table-wrap");
  if (wrap) wrap.classList.toggle("anim-lock", on);
  syncUI();
}

function playSound(type) {
  if (!UI.soundOn) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const freqs = { deal: 220, chip: 440, win: 523, lose: 180, flip: 330 };
    osc.frequency.value = freqs[type] || 300;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.12);
  } catch (_) {
    /* ignore */
  }
}

function getCenter(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

async function flyChip(fromEl, toEl) {
  if (!fromEl || !toEl) return;
  const from = getCenter(fromEl);
  const to = getCenter(toEl);
  const chip = document.createElement("div");
  chip.className = "flying-chip";
  chip.style.left = `${from.x - 14}px`;
  chip.style.top = `${from.y - 14}px`;
  document.body.appendChild(chip);
  playSound("chip");
  await delay(30);
  chip.style.left = `${to.x - 14}px`;
  chip.style.top = `${to.y - 14}px`;
  await delay(520);
  chip.style.opacity = "0";
  await delay(280);
  chip.remove();
}

async function animateInitialBets() {
  const bankrollEl = document.getElementById("bankroll-display");
  const spots = {
    ante: document.getElementById("spot-ante"),
    blind: document.getElementById("spot-blind"),
    trips: document.getElementById("spot-trips"),
  };
  const tasks = [];
  if (GameState.bets.ante > 0) tasks.push(flyChip(bankrollEl, spots.ante));
  if (GameState.bets.blind > 0) tasks.push(flyChip(bankrollEl, spots.blind));
  if (GameState.bets.trips > 0) tasks.push(flyChip(bankrollEl, spots.trips));
  await Promise.all(tasks);
}

async function animatePlayBet() {
  const bankrollEl = document.getElementById("bankroll-display");
  const playSpot = document.getElementById("spot-play");
  await flyChip(bankrollEl, playSpot);
}

async function animateDealCards() {
  const shoe = document.querySelector(".card-shoe");
  const playerHand = document.getElementById("player-hand");
  const dealerHand = document.getElementById("dealer-hand");
  renderHands();
  const playerCards = playerHand.querySelectorAll(".card");
  const dealerCards = dealerHand.querySelectorAll(".card");
  const order = [
    { el: playerCards[0], delay: 0 },
    { el: dealerCards[0], delay: 120 },
    { el: playerCards[1], delay: 240 },
    { el: dealerCards[1], delay: 360 },
  ];
  for (const { el, delay: d } of order) {
    await delay(d === 0 ? 0 : 120);
    if (el) {
      el.classList.add("deal-in");
      playSound("deal");
    }
  }
  await delay(200);
}

async function animateBoardReveal(fromCount, toCount) {
  GameState.revealedBoardCount = toCount;
  renderHands();
  const board = document.getElementById("board");
  const cards = board.querySelectorAll(".card");
  for (let i = fromCount; i < toCount; i++) {
    const el = cards[i];
    if (el) {
      el.classList.add("card-reveal");
      playSound("flip");
      await delay(220);
    }
  }
}

function flashBetSpots(outcomes) {
  if (!outcomes) return;
  const map = {
    ante: "spot-ante",
    blind: "spot-blind",
    play: "spot-play",
    trips: "spot-trips",
  };
  for (const [key, result] of Object.entries(outcomes)) {
    const el = document.getElementById(map[key]);
    if (!el || result === "push") continue;
    el.classList.add(result === "win" ? "win-flash" : "lose-flash");
    setTimeout(() => el.classList.remove("win-flash", "lose-flash"), 700);
  }
}

function pushRecentHand(delta) {
  const n = GameState.stats.hands;
  let label = "Push";
  let cls = "";
  if (delta > 0) {
    label = `Win +${delta}`;
    cls = "win";
  } else if (delta < 0) {
    label = `Lose ${delta}`;
    cls = "lose";
  }
  GameState.recentHands.unshift({ n, label, cls, delta });
  GameState.recentHands = GameState.recentHands.slice(0, 12);
  renderRecentHands();
}

function renderRecentHands() {
  const el = document.getElementById("recent-hands");
  if (!el) return;
  if (GameState.recentHands.length === 0) {
    el.innerHTML = '<div class="recent-item" style="opacity:0.5;">暂无记录</div>';
    return;
  }
  el.innerHTML = GameState.recentHands
    .map((h) => `<div class="recent-item ${h.cls}"><span>#${h.n}</span><span>${h.label}</span></div>`)
    .join("");
}

function showSettlementModal(text, delta) {
  const modal = document.getElementById("settlement-modal");
  const deltaEl = document.getElementById("settlement-delta");
  const textEl = document.getElementById("settlement-text");
  if (!modal) return;
  deltaEl.textContent = delta > 0 ? `+${delta}` : String(delta);
  deltaEl.className = "settlement-delta " + (delta > 0 ? "win" : delta < 0 ? "lose" : "");
  textEl.innerHTML = text;
  modal.classList.add("open");
  playSound(delta > 0 ? "win" : delta < 0 ? "lose" : "chip");
}

function hideSettlementModal() {
  document.getElementById("settlement-modal")?.classList.remove("open");
}

async function startHand(anteAmount, enableTrips, tripsAmount) {
  if (GameState.phase !== Phase.BETTING || UI.animating) return;
  const ante = Math.max(1, Math.floor(anteAmount));
  const blind = ante;
  const trips = enableTrips ? Math.max(0, Math.floor(tripsAmount)) : 0;
  const needed = ante + blind + trips;
  if (GameState.bankroll < needed) {
    showLog("筹码不足，无法下注这一局。", "error");
    return;
  }

  setAnimating(true);

  GameState.deck = shuffle(createDeck());
  GameState.playerHand = [GameState.deck.pop(), GameState.deck.pop()];
  GameState.dealerHand = [GameState.deck.pop(), GameState.deck.pop()];
  GameState.board = [
    GameState.deck.pop(),
    GameState.deck.pop(),
    GameState.deck.pop(),
    GameState.deck.pop(),
    GameState.deck.pop(),
  ];
  GameState.revealedBoardCount = 0;
  GameState.bets = { ante, blind, play: 0, trips };
  GameState.bankroll -= needed;
  GameState.lastDelta = 0;
  GameState.resolved = null;
  GameState.phase = Phase.PREFLOP;
  GameState.autoTrips = enableTrips;

  syncUI();
  await animateInitialBets();
  await animateDealCards();
  setAnimating(false);
  showPhaseLog();
}

async function playerCheck() {
  if (UI.animating) return;
  setAnimating(true);
  if (GameState.phase === Phase.PREFLOP) {
    await revealFlop(false);
  } else if (GameState.phase === Phase.FLOP) {
    await revealRiver(false);
  }
  setAnimating(false);
}

async function playerPlay(multiplier) {
  if (UI.animating) return;
  if (
    !(
      GameState.phase === Phase.PREFLOP ||
      GameState.phase === Phase.FLOP ||
      GameState.phase === Phase.RIVER
    )
  ) {
    return;
  }
  if (GameState.bets.play > 0) return;
  const ante = GameState.bets.ante;
  if (ante <= 0) return;

  if (GameState.phase === Phase.PREFLOP && !(multiplier === 3 || multiplier === 4)) return;
  if (GameState.phase === Phase.FLOP && multiplier !== 2) return;
  if (GameState.phase === Phase.RIVER && multiplier !== 1) return;

  const needed = ante * multiplier;
  if (GameState.bankroll < needed) {
    showLog("筹码不足，无法加注 Play。", "error");
    return;
  }

  setAnimating(true);
  GameState.bankroll -= needed;
  GameState.bets.play = needed;
  syncUI();
  await animatePlayBet();

  if (GameState.phase === Phase.PREFLOP) {
    await revealFlop(true);
    await revealRiver(true);
    await goShowdown();
  } else if (GameState.phase === Phase.FLOP) {
    await revealRiver(true);
    await goShowdown();
  } else if (GameState.phase === Phase.RIVER) {
    await goShowdown();
  }
  setAnimating(false);
}

async function playerFold() {
  if (UI.animating) return;
  if (GameState.phase !== Phase.RIVER || GameState.bets.play > 0) return;
  setAnimating(true);
  const ante = GameState.bets.ante;
  const blind = GameState.bets.blind;
  let delta = 0;

  delta -= ante;
  delta -= blind;

  const playerEval = evaluateHand([...GameState.playerHand, ...GameState.board]);
  const tripsKey = toKeyFromEval(playerEval);
  if (GameState.bets.trips > 0) {
    if (tripsKey && PAYTABLE.trips[tripsKey]) {
      const mult = PAYTABLE.trips[tripsKey];
      // PAYTABLE 的倍数按“赢得净利润”的倍率计算（不包含返还本金）
      delta += GameState.bets.trips * mult;
    } else {
      // 没达到“三条+”则 Trips 没收（对应净利润 -Trips下注额）
      delta -= GameState.bets.trips;
    }
  }

  GameState.lastDelta = delta;
  GameState.stats.hands += 1;
  if (delta > 0) {
    GameState.stats.wins += 1;
  } else if (delta < 0) {
    GameState.stats.losses += 1;
  } else {
    GameState.stats.pushes += 1;
  }
  GameState.stats.net += delta;
  // 结算时把本金返还/没收逻辑交给 delta：此处直接把“总下注 + 净利润”加回筹码
  const totalBets = GameState.bets.ante + GameState.bets.blind + GameState.bets.trips;
  GameState.bankroll += Math.max(0, totalBets + delta);
  GameState.phase = Phase.SETTLED;

  GameState.resolved = {
    result: delta > 0 ? "win" : delta < 0 ? "lose" : "push",
    reason: "你在 River 阶段选择弃牌。",
  };

  pushRecentHand(delta);
  syncUI();
  showResultLogFold(playerEval);
  showSettlementModal(
    `你在 River 阶段弃牌。${GameState.bets.trips > 0 && tripsKey && PAYTABLE.trips[tripsKey] ? "Trips 奖金注已结算。" : ""}`,
    delta
  );
  setAnimating(false);
}

async function revealFlop(autoFromPlay = false) {
  const prev = GameState.revealedBoardCount;
  GameState.phase = Phase.FLOP;
  await animateBoardReveal(prev, 3);
  syncUI();
  showPhaseLog(autoFromPlay);
  if (autoFromPlay) {
    await delay(350);
  }
}

async function revealRiver(autoFromPlay = false) {
  const prev = GameState.revealedBoardCount;
  GameState.phase = Phase.RIVER;
  await animateBoardReveal(prev, 5);
  syncUI();
  showPhaseLog(autoFromPlay);
  if (autoFromPlay) {
    await delay(350);
  }
}

async function goShowdown() {
  GameState.revealedBoardCount = 5;
  GameState.phase = Phase.SHOWDOWN;
  renderHands();
  await delay(400);

  const playerCards = [...GameState.playerHand, ...GameState.board];
  const dealerCards = [...GameState.dealerHand, ...GameState.board];
  const playerEval = evaluateHand(playerCards);
  const dealerEval = evaluateHand(dealerCards);
  const cmp = compareHands(playerEval, dealerEval);
  const dealerQualifies = doesDealerQualify(dealerEval);

  let delta = 0;
  let anteOutcome = "push";
  let playOutcome = "push";
  let blindOutcome = "push";
  let tripsOutcome = "push";

  if (!dealerQualifies) {
    anteOutcome = "push";
  }

  if (cmp > 0) {
    if (dealerQualifies) {
      delta += GameState.bets.ante;
      anteOutcome = "win";
    }
    delta += GameState.bets.play;
    playOutcome = "win";

    const blindKey = toKeyFromEval(playerEval);
    if (blindKey && PAYTABLE.blind[blindKey]) {
      const mult = PAYTABLE.blind[blindKey];
      delta += GameState.bets.blind * mult;
      blindOutcome = "win";
    } else {
      blindOutcome = "push";
    }
  } else if (cmp < 0) {
    if (dealerQualifies) {
      delta -= GameState.bets.ante;
      anteOutcome = "lose";
    } else {
      anteOutcome = "push";
    }
    delta -= GameState.bets.play;
    playOutcome = "lose";
    delta -= GameState.bets.blind;
    blindOutcome = "lose";
  } else {
    anteOutcome = "push";
    if (GameState.bets.play > 0) {
      playOutcome = "push";
    }
    blindOutcome = "push";
  }

  const tripsKey = toKeyFromEval(playerEval);
  if (GameState.bets.trips > 0) {
    if (tripsKey && PAYTABLE.trips[tripsKey]) {
      const mult = PAYTABLE.trips[tripsKey];
      delta += GameState.bets.trips * mult;
      tripsOutcome = "win";
    } else {
      tripsOutcome = "lose";
      delta -= GameState.bets.trips;
    }
  }

  GameState.lastDelta = delta;
  GameState.stats.hands += 1;
  if (delta > 0) {
    GameState.stats.wins += 1;
  } else if (delta < 0) {
    GameState.stats.losses += 1;
  } else {
    GameState.stats.pushes += 1;
  }
  GameState.stats.net += delta;
  GameState.bankroll += Math.max(0, delta + GameState.bets.ante + GameState.bets.blind + GameState.bets.play + GameState.bets.trips);

  GameState.phase = Phase.SETTLED;
  GameState.resolved = {
    result: delta > 0 ? "win" : delta < 0 ? "lose" : "push",
    anteOutcome,
    playOutcome,
    blindOutcome,
    tripsOutcome,
    playerEval,
    dealerEval,
    dealerQualifies,
  };

  flashBetSpots({
    ante: anteOutcome,
    blind: blindOutcome,
    play: playOutcome,
    trips: tripsOutcome,
  });
  pushRecentHand(delta);
  syncUI();
  showResultLog(playerEval, dealerEval, cmp, dealerQualifies);

  const dealerQualText = dealerQualifies ? "庄家 Qualify（至少一对）" : "庄家未 Qualify，Ante 退还";
  let outcomeText;
  if (cmp > 0) outcomeText = `你获胜：${playerEval.name} 击败 ${dealerEval.name}`;
  else if (cmp < 0) outcomeText = `你落败：${playerEval.name} 不敌 ${dealerEval.name}`;
  else outcomeText = `平局：双方 ${playerEval.name}`;

  showSettlementModal(`${dealerQualText}。<br>${outcomeText}`, delta);
}

function toCardDiv(card, hiddenForDealer) {
  const div = document.createElement("div");
  if (hiddenForDealer) {
    div.className = "card back";
    return div;
  }
  const red = isRedSuit(card.suit);
  div.className = "card" + (red ? " red" : "");
  const rank = document.createElement("div");
  rank.className = "rank";
  rank.textContent = rankToLabel(card.rank);
  const suit = document.createElement("div");
  suit.className = "suit";
  suit.textContent = card.suit;
  const center = document.createElement("div");
  center.className = "center-suit";
  center.textContent = card.suit;
  div.appendChild(rank);
  div.appendChild(suit);
  div.appendChild(center);
  return div;
}

function renderHands() {
  const dealerDiv = document.getElementById("dealer-hand");
  const playerDiv = document.getElementById("player-hand");
  const boardDiv = document.getElementById("board");

  dealerDiv.innerHTML = "";
  playerDiv.innerHTML = "";
  boardDiv.innerHTML = "";

  if (GameState.phase === Phase.BETTING) {
    for (let i = 0; i < 2; i++) {
      dealerDiv.appendChild(createPlaceholderCard());
      playerDiv.appendChild(createPlaceholderCard());
    }
    for (let i = 0; i < 5; i++) boardDiv.appendChild(createPlaceholderCard());
    return;
  }

  const showDealerCards = GameState.phase === Phase.SHOWDOWN || GameState.phase === Phase.SETTLED;

  if (GameState.dealerHand.length === 2) {
    dealerDiv.appendChild(toCardDiv(GameState.dealerHand[0], !showDealerCards));
    dealerDiv.appendChild(toCardDiv(GameState.dealerHand[1], !showDealerCards));
  }

  if (GameState.playerHand.length === 2) {
    playerDiv.appendChild(toCardDiv(GameState.playerHand[0], false));
    playerDiv.appendChild(toCardDiv(GameState.playerHand[1], false));
  }

  for (let i = 0; i < 5; i++) {
    if (i < GameState.revealedBoardCount) {
      boardDiv.appendChild(toCardDiv(GameState.board[i], false));
    } else {
      boardDiv.appendChild(createPlaceholderCard());
    }
  }
}

function createPlaceholderCard() {
  const div = document.createElement("div");
  div.className = "card-placeholder";
  return div;
}

function syncUI() {
  document.getElementById("bankroll-display").textContent = GameState.bankroll.toString();

  const deltaSpan = document.getElementById("delta-display");
  deltaSpan.textContent = GameState.lastDelta.toString();
  deltaSpan.classList.remove("positive", "negative");
  if (GameState.lastDelta > 0) deltaSpan.classList.add("positive");
  else if (GameState.lastDelta < 0) deltaSpan.classList.add("negative");

  document.getElementById("hands-played-display").textContent = GameState.stats.hands.toString();
  const winRate =
    GameState.stats.hands > 0 ? Math.round((GameState.stats.wins / GameState.stats.hands) * 100) : 0;
  document.getElementById("win-rate-display").textContent = `${winRate}%`;

  document.getElementById("ante-amount").textContent = GameState.bets.ante.toString();
  document.getElementById("blind-amount").textContent = GameState.bets.blind.toString();
  document.getElementById("play-amount").textContent = GameState.bets.play.toString();
  document.getElementById("trips-amount").textContent = GameState.bets.trips.toString();

  ["ante", "blind", "play", "trips"].forEach((key) => {
    const spot = document.getElementById(`spot-${key}`);
    if (spot) spot.classList.toggle("has-bet", GameState.bets[key] > 0);
  });

  document.getElementById("stat-hands").textContent = GameState.stats.hands.toString();
  document.getElementById("stat-wins").textContent = GameState.stats.wins.toString();
  document.getElementById("stat-pushes").textContent = GameState.stats.pushes.toString();
  document.getElementById("stat-losses").textContent = GameState.stats.losses.toString();
  document.getElementById("stat-net").textContent = GameState.stats.net.toString();

  const phaseChip = document.getElementById("phase-chip");
  phaseChip.dataset.phase = GameState.phase;
  phaseChip.textContent = phaseLabel(GameState.phase);

  const dealBtn = document.getElementById("deal-button");
  const checkBtn = document.getElementById("check-button");
  const p4xBtn = document.getElementById("play-4x-button");
  const p3xBtn = document.getElementById("play-3x-button");
  const p2xBtn = document.getElementById("play-2x-button");
  const p1xBtn = document.getElementById("play-1x-button");
  const foldBtn = document.getElementById("fold-button");
  const nextBtn = document.getElementById("next-hand-button");
  const anteInput = document.getElementById("ante-input");
  const tripsToggle = document.getElementById("trips-toggle");
  const tripsInput = document.getElementById("trips-input");

  const bettingOnly = GameState.phase === Phase.BETTING && !UI.animating;

  dealBtn.disabled = !bettingOnly;
  anteInput.disabled = !bettingOnly;
  tripsToggle.disabled = !bettingOnly;
  tripsInput.disabled = !bettingOnly || !tripsToggle.checked;

  checkBtn.disabled = true;
  p4xBtn.disabled = true;
  p3xBtn.disabled = true;
  p2xBtn.disabled = true;
  p1xBtn.disabled = true;
  foldBtn.disabled = true;
  nextBtn.disabled = GameState.phase !== Phase.SETTLED || UI.animating;

  const canAct = !UI.animating;

  if (GameState.phase === Phase.PREFLOP && canAct) {
    checkBtn.disabled = false;
    p4xBtn.disabled = false;
    p3xBtn.disabled = false;
  } else if (GameState.phase === Phase.FLOP && GameState.bets.play === 0 && canAct) {
    checkBtn.disabled = false;
    p2xBtn.disabled = false;
  } else if (GameState.phase === Phase.RIVER && GameState.bets.play === 0 && canAct) {
    p1xBtn.disabled = false;
    foldBtn.disabled = false;
  }

  renderHands();
}

function phaseLabel(phase) {
  switch (phase) {
    case Phase.BETTING:
      return "等待下注";
    case Phase.PREFLOP:
      return "Pre-flop：可 Check 或 Play 3x/4x";
    case Phase.FLOP:
      return "Flop：可 Check 或 Play 2x";
    case Phase.RIVER:
      return "River：可 Play 1x 或 Fold";
    case Phase.SHOWDOWN:
      return "结算中";
    case Phase.SETTLED:
      return "本局结束";
    default:
      return "";
  }
}

function showLog(message, type) {
  const logDiv = document.getElementById("log");
  if (type === "error") {
    logDiv.innerHTML = `<span class="highlight-lose">${message}</span>`;
  } else {
    logDiv.textContent = message;
  }
}

function showPhaseLog(autoFromPlay = false) {
  if (GameState.phase === Phase.PREFLOP) {
    showLog("查看两张底牌：现在你可以选择 Check，或者直接 Play 3x/4x。", "info");
  } else if (GameState.phase === Phase.FLOP) {
    if (autoFromPlay) {
      showLog("你已经在 Pre-flop 加注 Play，本局自动进入 Flop → River。", "info");
    } else {
      showLog("翻牌 Flop 已出：你可以再 Check，看完 River 牌后再决定，或者现在 Play 2x。", "info");
    }
  } else if (GameState.phase === Phase.RIVER) {
    if (autoFromPlay) {
      showLog("你已经在 Flop 加注 Play，直接进入摊牌。", "info");
    } else {
      showLog("全部公共牌已出：你必须选择 Play 1x 继续，或者 Fold 弃牌。", "info");
    }
  }
}

function showResultLog(playerEval, dealerEval, cmp, dealerQualifies) {
  const logDiv = document.getElementById("log");
  const dealerQualText = dealerQualifies ? "庄家 Qualify（至少一对）" : "庄家未 Qualify（不足一对）";
  let outcomeText;
  if (cmp > 0) {
    outcomeText = `<span class="highlight-win">你获胜：${playerEval.name} > 庄家 ${dealerEval.name}</span>`;
  } else if (cmp < 0) {
    outcomeText = `<span class="highlight-lose">你落败：${playerEval.name} < 庄家 ${dealerEval.name}</span>`;
  } else {
    outcomeText = `平局：双方都是 ${playerEval.name}`;
  }
  const delta = GameState.lastDelta;
  const deltaText =
    delta > 0
      ? `<span class="highlight-win">本局净赢 +${delta}</span>`
      : delta < 0
      ? `<span class="highlight-lose">本局净输 ${delta}</span>`
      : "本局收支为 0";

  logDiv.innerHTML = `${dealerQualText}。${outcomeText}。${deltaText}。`;
}

function showResultLogFold(playerEval) {
  const logDiv = document.getElementById("log");
  const tripsKey = toKeyFromEval(playerEval);
  const tripsText =
    GameState.bets.trips > 0 && tripsKey && PAYTABLE.trips[tripsKey]
      ? "你的 Trips 奖金注因为达到三条+而获赔。"
      : "本局没有拿到三条+，Trips 注失败。";
  const delta = GameState.lastDelta;
  const deltaText =
    delta > 0
      ? `<span class="highlight-win">本局净赢 +${delta}</span>`
      : delta < 0
      ? `<span class="highlight-lose">本局净输 ${delta}</span>`
      : "本局收支为 0";

  logDiv.innerHTML = `你在 River 阶段选择弃牌，放弃对庄家的主游戏比牌。${tripsText}${deltaText}`;
}

function resetForNextHand() {
  hideSettlementModal();
  GameState.phase = Phase.BETTING;
  GameState.bets = { ante: 0, blind: 0, play: 0, trips: 0 };
  GameState.playerHand = [];
  GameState.dealerHand = [];
  GameState.board = [];
  GameState.revealedBoardCount = 0;
  GameState.resolved = null;
  GameState.lastDelta = 0;
  syncUI();
  showLog("请设置 Ante 金额并点击“发牌开局”。", "info");
}

function attachEvents() {
  document.getElementById("deal-button").addEventListener("click", () => {
    const anteInput = document.getElementById("ante-input");
    const tripsToggle = document.getElementById("trips-toggle");
    const tripsInput = document.getElementById("trips-input");
    const ante = Number(anteInput.value) || 0;
    const tripsAmount = Number(tripsInput.value) || 0;
    startHand(ante, tripsToggle.checked, tripsAmount);
  });

  document.querySelectorAll(".chip-quick").forEach((group) => {
    const targetId = group.dataset.target;
    group.querySelectorAll(".chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.getElementById(targetId);
        if (input) input.value = btn.dataset.amt;
      });
    });
  });

  document.getElementById("trips-toggle").addEventListener("change", () => syncUI());

  document.getElementById("buyin-open").addEventListener("click", () => {
    if (GameState.phase !== Phase.BETTING || UI.animating) return;
    document.getElementById("buyin-modal").classList.add("open");
  });

  document.getElementById("buyin-close").addEventListener("click", () => {
    document.getElementById("buyin-modal").classList.remove("open");
  });

  document.querySelectorAll(".buyin-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById("buyin-custom").value = btn.dataset.amt;
    });
  });

  document.getElementById("buyin-confirm").addEventListener("click", async () => {
    if (GameState.phase !== Phase.BETTING) return;
    const amount = Math.max(1, Math.floor(Number(document.getElementById("buyin-custom").value) || 0));
    const bankrollEl = document.getElementById("bankroll-display");
    GameState.bankroll += amount;
    document.getElementById("buyin-modal").classList.remove("open");
    playSound("chip");
    syncUI();
    showLog(`Buy-in 成功：+${amount} 筹码`, "info");
  });

  document.getElementById("settlement-close").addEventListener("click", () => {
    hideSettlementModal();
  });

  document.getElementById("sound-toggle").addEventListener("click", () => {
    UI.soundOn = !UI.soundOn;
    document.getElementById("sound-toggle").textContent = UI.soundOn ? "音效 开" : "音效 关";
    if (UI.soundOn) playSound("chip");
  });

  document.getElementById("check-button").addEventListener("click", () => {
    playerCheck();
  });

  document.getElementById("play-4x-button").addEventListener("click", () => {
    playerPlay(4);
  });
  document.getElementById("play-3x-button").addEventListener("click", () => {
    playerPlay(3);
  });
  document.getElementById("play-2x-button").addEventListener("click", () => {
    playerPlay(2);
  });
  document.getElementById("play-1x-button").addEventListener("click", () => {
    playerPlay(1);
  });

  document.getElementById("fold-button").addEventListener("click", () => {
    playerFold();
  });

  document.getElementById("next-hand-button").addEventListener("click", () => {
    resetForNextHand();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  syncUI();
  renderRecentHands();
  attachEvents();
  showLog("设置 Ante / Trips，点击 Deal 发牌开局。", "info");
});

