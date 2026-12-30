import {
  defineRoom,
  type RoomContext as Context,
  type RoomPlayer,
} from "@parti/worker-sdk";
import type {
  Card,
  RoomState,
  SeatState as Seat,
  Settlement,
  VariantId,
} from "./shared";
import { createDeck, shuffle, sortCards, takeCards } from "./rules/cards";
import { VARIANTS } from "./rules/registry";
import {
  analyzeDoudizhu,
  canBeatDoudizhu,
  enumerateDoudizhu,
} from "./rules/doudizhu";
import {
  analyzeGandengyan,
  canBeatGandengyan,
  enumerateGandengyan,
} from "./rules/gandengyan";
import {
  chameleonCardPoints,
  chooseChameleon,
  isChameleonLegal,
  validateChoice,
} from "./rules/chameleon";

const hands = new Map<string, Card[]>(),
  plays = new Map<string, number>();
let stock: Card[] = [],
  discards: Card[] = [];
const seated = (s: RoomState) => s.seats.filter((p): p is Seat => !!p);
const find = (s: RoomState, id: string) => s.seats.find((p) => p?.id === id);
const meta = (s: RoomState) => VARIANTS[s.variantId].meta;
const hand = (p: Seat) => hands.get(p.id)!;
const error = (c: Context, id: string, text: string) =>
  c.send(id, "notice", text);
function put(p: Seat, cards: Card[]) {
  hands.set(p.id, sortCards(cards));
  p.handCount = cards.length;
}
function sync(c: Context, p: Seat) {
  if (!p.bot && p.connected)
    c.send(p.id, "pocket", { round: c.state.round, hand: hand(p) ?? [] });
}
function reset(c: Context) {
  c.clearTimer("auto");
  hands.clear();
  plays.clear();
  stock = [];
  discards = [];
  Object.assign(c.state, {
    phase: "lobby",
    currentPlayerId: null,
    variant: {},
    settlement: null,
    lastPlay: null,
    message: "请准备",
  });
  for (const p of seated(c.state)) {
    p.ready = p.bot;
    p.role = null;
    p.handCount = p.score = 0;
  }
}
function sit(
  s: RoomState,
  id: string,
  name: string,
  seat: number,
  bot = false,
) {
  s.seats[seat] = {
    id,
    name,
    seat,
    bot,
    connected: true,
    ready: bot,
    role: null,
    score: 0,
    handCount: 0,
  };
}
function join(c: Context, u: RoomPlayer) {
  const s = c.state,
    old = find(s, u.id);
  if (old && !old.bot) {
    s.hostId ??= u.id;
    old.connected = true;
    old.name = u.name;
    sync(c, old);
    schedule(c);
    return;
  }
  if (s.phase !== "lobby") return c.kick(u.id, "牌局进行中");
  const available = s.seats.slice(0, meta(s).maxPlayers);
  let i = available.findIndex((p) => p?.bot);
  if (i < 0) i = available.indexOf(null);
  if (i < 0) return c.kick(u.id, "当前玩法已满座");
  sit(s, u.id, u.name, i);
  s.hostId ??= u.id;
}
function host(s: RoomState, id: string) {
  return s.hostId === id && s.phase === "lobby";
}
function field(value: unknown, key: string): unknown {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)[key]
    : undefined;
}
function botSeat(c: Context, id: string, data: unknown, add: boolean) {
  const s = c.state,
    i = field(data, "seat");
  if (
    !host(s, id) ||
    typeof i !== "number" ||
    !Number.isInteger(i) ||
    i < 0 ||
    i >= meta(s).maxPlayers
  )
    return;
  if (add && !s.seats[i]) sit(s, "bot:" + i, "牌侠 " + (i + 1), i, true);
  if (!add && s.seats[i]?.bot) s.seats[i] = null;
}
function turn(s: RoomState, id: string) {
  const p = find(s, id);
  return p?.connected && !p.bot && s.currentPlayerId === id ? p : null;
}
export default defineRoom({
  meta: { name: "超级扑克", minPlayers: 1, maxPlayers: 8 },
  initialState: () => ({
    schema: 1,
    phase: "lobby",
    variantId: "doudizhu",
    hostId: null,
    seats: Array(8).fill(null),
    currentPlayerId: null,
    lastPlay: null,
    variant: {},
    settlement: null,
    message: "请准备",
    round: 0,
  }),
  onJoin: join,
  onReconnect: join,
  onRestore(c) {
    reset(c);
    c.state.round++;
    for (const p of seated(c.state)) if (!p.bot) c.state.seats[p.seat] = null;
    c.state.hostId = null;
    join(c, c.host);
    c.state.message = "房间已恢复，请重新准备";
  },
  onLeave(c, u) {
    const s = c.state,
      p = find(s, u.id);
    if (!p) return;
    p.connected = false;
    if (s.phase === "lobby") s.seats[p.seat] = null;
    if (s.hostId === u.id)
      s.hostId = seated(s).find((x) => !x.bot && x.connected)?.id ?? null;
    schedule(c);
  },
  actions: {
    selectVariant(c, { player, payload }) {
      const s = c.state,
        id = field(payload, "variantId");
      if (
        !host(s, player.id) ||
        typeof id !== "string" ||
        !Object.hasOwn(VARIANTS, id)
      )
        return;
      const mode = id as VariantId,
        limit = VARIANTS[mode].meta.maxPlayers;
      const humans = seated(s).filter((p) => !p.bot);
      if (humans.length > limit)
        return error(c, player.id, "当前真人数量超过玩法上限");
      s.variantId = mode;
      s.seats.fill(null, limit);
      for (const p of humans) {
        p.ready = false;
        if (p.seat >= limit) {
          let i = s.seats.indexOf(null);
          if (i >= limit) i = s.seats.findIndex((x) => x?.bot);
          s.seats[i] = p;
          p.seat = i;
        }
      }
      s.message = "请准备";
    },
    addBot(c, e) {
      botSeat(c, e.player.id, e.payload, true);
    },
    removeBot(c, e) {
      botSeat(c, e.player.id, e.payload, false);
    },
    setReady(c, { player, payload }) {
      const p = find(c.state, player.id),
        ready = field(payload, "ready");
      if (
        c.state.phase === "lobby" &&
        p?.connected &&
        !p.bot &&
        typeof ready === "boolean"
      )
        p.ready = ready;
    },
    startGame(c, { player }) {
      const s = c.state,
        all = seated(s);
      if (!host(s, player.id)) return;
      if (all.length < meta(s).minPlayers || all.length > meta(s).maxPlayers)
        return error(c, player.id, "请先补齐席位");
      if (all.some((p) => !p.ready || !p.connected))
        return error(c, player.id, "请等待所有玩家准备");
      deal(c);
    },
    playCards(c, { player, payload }) {
      const p = turn(c.state, player.id),
        choice = field(payload, "choice"),
        ids = field(payload, "cardIds");
      if (!p) return;
      if (c.state.phase === "bidding") return bid(c, p, field(choice, "score"));
      if (
        c.state.phase !== "playing" ||
        !Array.isArray(ids) ||
        !ids.length ||
        ids.length > p.handCount ||
        !ids.every((id) => typeof id === "string")
      )
        return;
      const cards = takeCards(hand(p), ids);
      if (cards) play(c, p, cards, choice);
    },
    pass(c, { player }) {
      const p = turn(c.state, player.id);
      if (p) pass(c, p);
    },
    drawCard(c, { player }) {
      const p = turn(c.state, player.id);
      if (p) draw(c, p);
    },
    syncPrivate(c, { player }) {
      const p = find(c.state, player.id);
      if (p) sync(c, p);
    },
    returnToLobby(c, { player }) {
      if (c.state.phase === "settlement" && c.state.hostId === player.id) {
        reset(c);
        for (const p of seated(c.state))
          if (!p.connected) c.state.seats[p.seat] = null;
      }
    },
  },
});
function advance(c: Context, p: Seat, message: string, same = false) {
  const s = c.state,
    all = seated(s);
  s.currentPlayerId = same ? p.id : all[(all.indexOf(p) + 1) % all.length]!.id;
  s.message = message;
  for (const x of all) sync(c, x);
  schedule(c);
}
function deal(c: Context) {
  reset(c);
  const s = c.state,
    all = seated(s),
    first = all[0]!,
    ddz = s.variantId === "doudizhu",
    gd = s.variantId === "gandengyan";
  s.round++;
  stock = shuffle(
    createDeck({
      copies: gd && all.length > 2 ? 2 : 1,
      jokers: ddz || gd,
      aceHigh: ddz || gd,
    }),
    () => c.random(),
  );
  for (const p of all)
    put(p, stock.splice(0, ddz ? 17 : gd && p === first ? 6 : 5));
  s.phase = ddz ? "bidding" : "playing";
  if (ddz)
    s.variant = {
      bid: {
        currentPlayerId: first.id,
        turns: 0,
        highestPlayerId: null,
        highestScore: 0,
      },
      multiplier: 1,
    };
  else if (gd) s.variant = { bombs: 0, deckCount: stock.length };
  else {
    const card = stock.splice(
      stock.findIndex((x) => x.rank !== 11),
      1,
    )[0]!;
    discards = [card];
    s.lastPlay = { playerId: "table", cards: [card] };
    s.variant = {
      activeSuit: card.suit,
      activeRank: card.rank,
      deckCount: stock.length,
    };
  }
  advance(c, first, ddz ? "开始叫地主" : "已发牌", true);
}
function bid(c: Context, p: Seat, n: unknown) {
  const s = c.state,
    b = s.variant.bid;
  if (
    !b ||
    typeof n !== "number" ||
    !Number.isInteger(n) ||
    n < 0 ||
    n > 3 ||
    (n !== 0 && n <= b.highestScore)
  )
    return;
  if (n) {
    b.highestScore = n;
    b.highestPlayerId = p.id;
  }
  if (++b.turns < 3 && n < 3) {
    advance(c, p, p.name + (n ? " 叫 " + n + " 分" : " 不叫"));
    b.currentPlayerId = s.currentPlayerId!;
    return;
  }
  if (!b.highestPlayerId) return deal(c);
  const lord = find(s, b.highestPlayerId)!;
  for (const x of seated(s)) x.role = x === lord ? "landlord" : "farmer";
  put(lord, [...hand(lord), ...stock]);
  s.phase = "playing";
  s.variant = { multiplier: b.highestScore, landlordCards: stock };
  advance(c, lord, lord.name + " 成为地主", true);
}
function play(c: Context, p: Seat, cards: Card[], raw?: unknown) {
  const s = c.state,
    v = s.variant,
    prev = s.lastPlay?.analysis ?? null;
  let label = "出牌";
  if (s.variantId === "chameleon") {
    const card = cards[0]!;
    if (
      cards.length !== 1 ||
      !isChameleonLegal(card, v.activeSuit!, v.activeRank!)
    )
      return error(c, p.id, "请出一张同花色、同点数的牌或 J");
    const choice = card.rank === 11 ? validateChoice(raw) : null;
    if (card.rank === 11 && !choice) return error(c, p.id, "请选择花色和点数");
    v.activeSuit = choice?.suit ?? card.suit;
    v.activeRank = choice?.rank ?? card.rank;
    v.drawPending = false;
    discards.push(card);
    s.lastPlay = { playerId: p.id, cards };
    if (choice) label = "指定了新花色和点数";
  } else {
    const ddz = s.variantId === "doudizhu";
    const a = (ddz ? analyzeDoudizhu : analyzeGandengyan)(cards);
    if (!a)
      return error(c, p.id, ddz ? "牌型不合法" : "牌型不合法，王只能配牌");
    if (!(ddz ? canBeatDoudizhu : canBeatGandengyan)(a, prev))
      return error(
        c,
        p.id,
        ddz
          ? "请出更大的同型牌、炸弹或火箭"
          : "请出恰好大一级的同型牌或更大的炸弹",
      );
    if (a.type === "bomb" || a.type === "rocket") {
      if (ddz) v.multiplier = v.multiplier! * 2;
      else v.bombs = v.bombs! + 1;
    }
    label = a.label;
    v.passCount = 0;
    s.lastPlay = { playerId: p.id, cards: sortCards(cards), analysis: a };
  }
  plays.set(p.id, (plays.get(p.id) ?? 0) + 1);
  put(
    p,
    hand(p).filter((x) => !cards.includes(x)),
  );
  if (!p.handCount) return finish(c, p);
  advance(c, p, p.name + " " + label);
}
function pass(c: Context, p: Seat) {
  const s = c.state,
    v = s.variant,
    all = seated(s);
  if (
    s.phase !== "playing" ||
    s.variantId === "chameleon" ||
    !s.lastPlay ||
    s.lastPlay.playerId === p.id
  )
    return;
  v.passCount = (v.passCount ?? 0) + 1;
  if (v.passCount < all.length - 1) return advance(c, p, p.name + " 不出");
  const leader = find(s, s.lastPlay.playerId)!;
  s.lastPlay = null;
  v.passCount = 0;
  if (s.variantId === "gandengyan") {
    const start = all.indexOf(leader);
    for (let i = 0; i < all.length && stock.length; i++) {
      const x = all[(start + i) % all.length]!;
      put(x, [...hand(x), stock.shift()!]);
    }
    v.deckCount = stock.length;
  }
  advance(c, leader, "新一轮", true);
}
function draw(c: Context, p: Seat) {
  const s = c.state,
    v = s.variant;
  if (s.phase !== "playing" || s.variantId !== "chameleon") return;
  const legal = (x: Card) => isChameleonLegal(x, v.activeSuit!, v.activeRank!);
  if (hand(p).some(legal)) return error(c, p.id, "有牌可出时不能摸牌");
  if (!stock.length && discards.length > 1) {
    const top = discards.pop()!;
    stock = shuffle(discards, () => c.random());
    discards = [top];
  }
  const x = stock.shift();
  if (x) put(p, [...hand(p), x]);
  v.deckCount = stock.length;
  v.drawPending = !!x && legal(x);
  advance(c, p, p.name + (x ? " 摸了一张" : " 无牌可摸"), v.drawPending);
}
function finish(c: Context, winner: Seat) {
  const s = c.state,
    all = seated(s),
    v = s.variant;
  const result: Settlement = {
    winnerIds: [winner.id],
    title: winner.name + " 胜利",
    detail: "",
    deltas: Object.create(null),
  };
  if (s.variantId === "doudizhu") {
    const lord = all.find((p) => p.role === "landlord")!,
      won = winner === lord;
    const spring = won
      ? all.every((p) => p === lord || !plays.has(p.id))
      : (plays.get(lord.id) ?? 0) <= 1;
    const factor = v.multiplier! * (spring ? 2 : 1);
    result.title = won ? "地主胜利" : "农民胜利";
    result.detail = "倍数 ×" + factor + (spring ? "  春天" : "");
    result.winnerIds = all
      .filter((p) => p.role === winner.role)
      .map((p) => p.id);
    for (const p of all)
      p.score = factor * (p === lord ? 2 : -1) * (won ? 1 : -1);
  } else {
    const factor = 2 ** (v.bombs ?? 0);
    for (const p of all)
      if (p !== winner) {
        p.score =
          s.variantId === "chameleon"
            ? -hand(p).reduce((n, x) => n + chameleonCardPoints(x), 0)
            : -p.handCount * factor;
        winner.score -= p.score;
      }
    result.detail =
      s.variantId === "chameleon"
        ? "获得 " + winner.score + " 分"
        : "炸弹倍率 ×" + factor;
  }
  s.currentPlayerId = null;
  s.phase = "settlement";
  s.settlement = result;
  s.message = result.title;
  c.clearTimer("auto");
  for (const p of all) {
    result.deltas[p.id] = p.score;
    sync(c, p);
  }
}
function schedule(c: Context) {
  c.clearTimer("auto");
  const s = c.state,
    p = find(s, s.currentPlayerId ?? "");
  if (!p || (!p.bot && p.connected)) return;
  c.setTimer("auto", 650 + Math.floor(c.random() * 550), () => {
    if (s.currentPlayerId !== p.id || (!p.bot && p.connected)) return;
    const cards = hand(p),
      v = s.variant;
    if (v.bid) {
      const power =
        cards.filter((x) => x.rank >= 15).length +
        cards.filter((x) => cards.filter((y) => x.rank === y.rank).length === 4)
          .length /
          4;
      const score = power >= 4 ? 3 : power >= 2 ? 2 : power >= 1 ? 1 : 0;
      return bid(c, p, score > v.bid.highestScore ? score : 0);
    }
    if (s.variantId === "chameleon") {
      const move = chooseChameleon(cards, v.activeSuit!, v.activeRank!);
      return move ? play(c, p, [move.card], move.choice) : draw(c, p);
    }
    const options = (
      s.variantId === "doudizhu" ? enumerateDoudizhu : enumerateGandengyan
    )(cards, s.lastPlay?.analysis ?? null);
    if (options[0]) play(c, p, options[0]);
    else pass(c, p);
  });
}
