// game/worker.ts
import {
  defineRoom
} from "@parti/worker-sdk";

// game/rules/cards.ts
var SUITS = [
  "spades",
  "hearts",
  "clubs",
  "diamonds"
];
var LABELS = {
  1: "A",
  2: "2",
  3: "3",
  4: "4",
  5: "5",
  6: "6",
  7: "7",
  8: "8",
  9: "9",
  10: "10",
  11: "J",
  12: "Q",
  13: "K",
  14: "A",
  15: "2",
  16: "\u5C0F\u738B",
  17: "\u5927\u738B"
};
function createDeck(options = {}) {
  const result2 = [];
  const copies = options.copies ?? 1;
  for (let copy = 0; copy < copies; copy += 1)
    for (const suit of SUITS)
      for (let raw = 1; raw <= 13; raw += 1) {
        const rank = options.aceHigh ? raw === 1 ? 14 : raw === 2 ? 15 : raw : raw;
        result2.push({
          id: `${copy}:${suit}:${raw}`,
          suit,
          rank,
          label: LABELS[rank]
        });
      }
  if (options.jokers)
    for (let copy = 0; copy < copies; copy += 1) {
      result2.push({
        id: `${copy}:joker:16`,
        suit: "joker",
        rank: 16,
        label: LABELS[16]
      });
      result2.push({
        id: `${copy}:joker:17`,
        suit: "joker",
        rank: 17,
        label: LABELS[17]
      });
    }
  return result2;
}
function shuffle(items, random) {
  const result2 = [...items];
  for (let i = result2.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result2[i], result2[j]] = [result2[j], result2[i]];
  }
  return result2;
}
function sortCards(cards) {
  return [...cards].sort(
    (a, b) => b.rank - a.rank || a.suit.localeCompare(b.suit) || a.id.localeCompare(b.id)
  );
}
function takeCards(hand2, ids) {
  if (new Set(ids).size !== ids.length) return null;
  const picked = [];
  for (const id of ids) {
    const card = hand2.find((item) => item.id === id);
    if (!card) return null;
    picked.push(card);
  }
  return picked;
}

// game/rules/registry.ts
var VARIANTS = {
  doudizhu: {
    meta: {
      id: "doudizhu",
      name: "\u6597\u5730\u4E3B",
      minPlayers: 3,
      maxPlayers: 3,
      rules: [
        "\u56FA\u5B9A\u4E09\u4EBA\uFF0C\u53EB\u5206\u6700\u9AD8\u8005\u6210\u4E3A\u5730\u4E3B",
        "\u540C\u724C\u578B\u3001\u540C\u5F20\u6570\u624D\u80FD\u538B\u8FC7\uFF1B\u70B8\u5F39\u548C\u706B\u7BAD\u4F8B\u5916",
        "\u5730\u4E3B\u5148\u51FA\u5B8C\u5219\u5730\u4E3B\u80DC\uFF0C\u5426\u5219\u519C\u6C11\u80DC"
      ]
    }
  },
  gandengyan: {
    meta: {
      id: "gandengyan",
      name: "\u5E72\u77AA\u773C",
      minPlayers: 2,
      maxPlayers: 6,
      rules: [
        "\u5E84\u5BB66\u5F20\u3001\u95F2\u5BB65\u5F20\uFF1B2\u4EBA\u4E00\u526F\u724C\uFF0C3\u20136\u4EBA\u4E24\u526F",
        "\u666E\u901A\u724C\u5FC5\u987B\u4EE5\u540C\u724C\u578B\u6070\u597D\u5927\u4E00\u7EA7\u63A5\u724C\uFF0C2\u63A5A",
        "\u5927\u5C0F\u738B\u53EA\u80FD\u914D\u724C\uFF1B\u65E0\u4EBA\u53EF\u63A5\u65F6\u6E05\u684C\u5E76\u4F9D\u6B21\u8865\u724C"
      ]
    }
  },
  chameleon: {
    meta: {
      id: "chameleon",
      name: "\u53D8\u8272\u9F99",
      minPlayers: 2,
      maxPlayers: 8,
      rules: [
        "\u6BCF\u4EBA5\u5F20\uFF0C\u540C\u70B9\u6570\u6216\u540C\u82B1\u8272\u53EF\u4EE5\u63A5\u724C",
        "J\u662F\u53D8\u8272\u9F99\uFF1A\u51FA\u724C\u65F6\u6307\u5B9A\u4E0B\u4E00\u82B1\u8272\u548C\u70B9\u6570",
        "\u65E0\u724C\u53EF\u51FA\u5219\u6478\u4E00\u5F20\uFF1B\u5148\u51FA\u5B8C\u8005\u83B7\u80DC"
      ]
    }
  }
};

// game/rules/doudizhu.ts
var LABELS2 = {
  single: "\u5355\u5F20",
  pair: "\u5BF9\u5B50",
  triple: "\u4E09\u5F20",
  "triple-single": "\u4E09\u5E26\u4E00",
  "triple-pair": "\u4E09\u5E26\u4E8C",
  straight: "\u987A\u5B50",
  "pair-straight": "\u8FDE\u5BF9",
  airplane: "\u98DE\u673A",
  "airplane-singles": "\u98DE\u673A\u5E26\u5355",
  "airplane-pairs": "\u98DE\u673A\u5E26\u5BF9",
  "four-two-singles": "\u56DB\u5E26\u4E8C",
  "four-two-pairs": "\u56DB\u5E26\u4E24\u5BF9",
  bomb: "\u70B8\u5F39",
  rocket: "\u706B\u7BAD"
};
function analyzeDoudizhu(cards) {
  if (!cards.length) return null;
  const groups = rankGroups(cards), counts = groups.map((g) => g.count).sort((a, b) => b - a), ranks = groups.map((g) => g.rank).sort((a, b) => a - b), n = cards.length;
  if (n === 2 && ranks.includes(16) && ranks.includes(17))
    return out("rocket", 17, n);
  if (n === 4 && groups.length === 1) return out("bomb", groups[0].rank, n);
  if (n === 1) return out("single", ranks[0], n);
  if (n === 2 && groups.length === 1) return out("pair", ranks[0], n);
  if (n === 3 && groups.length === 1) return out("triple", ranks[0], n);
  if (n === 4 && counts[0] === 3)
    return out("triple-single", rankOf(groups, 3), n);
  if (n === 5 && counts[0] === 3 && counts[1] === 2)
    return out("triple-pair", rankOf(groups, 3), n);
  if (n >= 5 && groups.every((g) => g.count === 1) && consecutive(ranks))
    return out("straight", ranks.at(-1), n, ranks.length);
  if (n >= 6 && n % 2 === 0 && groups.every((g) => g.count === 2) && consecutive(ranks))
    return out("pair-straight", ranks.at(-1), n, ranks.length);
  const triples = groups.filter((g) => g.count === 3).map((g) => g.rank).sort((a, b) => a - b);
  for (const chain of slices(triples)) {
    const length = chain.length, rank = chain.at(-1);
    if (n === length * 3) return out("airplane", rank, n, length);
    if (n === length * 4 && nonChain(groups, chain) === length)
      return out("airplane-singles", rank, n, length);
    if (n === length * 5 && pairAttachments(groups, chain) === length)
      return out("airplane-pairs", rank, n, length);
  }
  if (n === 6 && counts[0] === 4)
    return out("four-two-singles", rankOf(groups, 4), n);
  if (n === 8 && counts[0] === 4 && groups.filter((g) => g.count === 2).length === 2)
    return out("four-two-pairs", rankOf(groups, 4), n);
  return null;
}
function canBeatDoudizhu(candidate, previous) {
  if (!previous) return true;
  if (candidate.type === "rocket") return previous.type !== "rocket";
  if (previous.type === "rocket") return false;
  if (candidate.type === "bomb" && previous.type !== "bomb") return true;
  if (previous.type === "bomb" && candidate.type !== "bomb") return false;
  return candidate.type === previous.type && candidate.length === previous.length && (candidate.chainLength ?? 0) === (previous.chainLength ?? 0) && candidate.rank > previous.rank;
}
function enumerateDoudizhu(hand2, previous) {
  const plays2 = [];
  const add = (cards) => {
    const analysis = analyzeDoudizhu(cards);
    if (analysis && canBeatDoudizhu(analysis, previous)) plays2.push(cards);
  };
  for (const card of hand2) add([card]);
  const groups = /* @__PURE__ */ new Map();
  for (const card of hand2)
    groups.set(card.rank, [...groups.get(card.rank) ?? [], card]);
  for (const cards of groups.values()) {
    if (cards.length >= 2) add(cards.slice(0, 2));
    if (cards.length >= 3) add(cards.slice(0, 3));
    if (cards.length >= 4) add(cards.slice(0, 4));
  }
  const small = hand2.find((c) => c.rank === 16), big = hand2.find((c) => c.rank === 17);
  if (small && big) add([small, big]);
  return plays2.sort((a, b) => score(a) - score(b));
}
function score(cards) {
  const a = analyzeDoudizhu(cards);
  return (a.type === "rocket" ? 1e4 : a.type === "bomb" ? 5e3 : 0) + a.rank + cards.length * 0.01;
}
function out(type, rank, length, chainLength) {
  return { type, rank, length, chainLength, label: LABELS2[type] };
}
function rankGroups(cards) {
  const m = /* @__PURE__ */ new Map();
  for (const c of cards) m.set(c.rank, (m.get(c.rank) ?? 0) + 1);
  return [...m].map(([rank, count]) => ({ rank, count })).sort((a, b) => b.count - a.count || b.rank - a.rank);
}
function rankOf(groups, count) {
  return groups.find((g) => g.count === count).rank;
}
function consecutive(ranks) {
  return !ranks.some((r) => r >= 15) && ranks.every((r, i) => i === 0 || r === ranks[i - 1] + 1);
}
function slices(ranks) {
  const valid = ranks.filter((r) => r < 15).sort((a, b) => a - b), result2 = [];
  let start = 0;
  for (let i = 1; i <= valid.length; i += 1)
    if (i === valid.length || valid[i] !== valid[i - 1] + 1) {
      const run = valid.slice(start, i);
      for (let len = run.length; len >= 2; len -= 1)
        for (let off = 0; off + len <= run.length; off += 1)
          result2.push(run.slice(off, off + len));
      start = i;
    }
  return result2;
}
function nonChain(groups, chain) {
  const set = new Set(chain);
  return groups.reduce(
    (sum, g) => sum + (set.has(g.rank) ? Math.max(0, g.count - 3) : g.count),
    0
  );
}
function pairAttachments(groups, chain) {
  const set = new Set(chain);
  return groups.filter((g) => !set.has(g.rank) && g.count === 2).length;
}

// game/rules/gandengyan.ts
function analyzeGandengyan(cards) {
  if (!cards.length) return null;
  const jokers = cards.filter((c) => c.suit === "joker").length, natural = cards.filter((c) => c.suit !== "joker");
  if (!natural.length) return null;
  const ranks = /* @__PURE__ */ new Map();
  for (const c of natural) ranks.set(c.rank, (ranks.get(c.rank) ?? 0) + 1);
  const distinct = [...ranks.keys()].sort((a, b) => a - b), n = cards.length;
  if (distinct.length === 1 && n <= 4 && natural.length + jokers === n) {
    const type = n === 1 ? "single" : n === 2 ? "pair" : n === 3 ? "triple" : "bomb";
    return result(type, distinct[0], n);
  }
  if (n >= 3 && distinct.every((r, i) => i === 0 || r === distinct[i - 1] + 1) && distinct.at(-1) < 15 && natural.length + jokers === n && n - distinct.length === jokers)
    return result("straight", distinct.at(-1), n, n);
  if (n >= 4 && n % 2 === 0 && distinct.every((r, i) => i === 0 || r === distinct[i - 1] + 1) && distinct.at(-1) < 15 && [...ranks.values()].every((v) => v <= 2) && natural.length + jokers === n)
    return result("pair-straight", distinct.at(-1), n, n / 2);
  return null;
}
function canBeatGandengyan(candidate, previous) {
  if (!previous) return true;
  if (candidate.type === "bomb")
    return previous.type !== "bomb" || candidate.rank > previous.rank;
  if (previous.type === "bomb" || candidate.type !== previous.type || candidate.length !== previous.length)
    return false;
  return candidate.rank === nextRank(previous.rank);
}
function enumerateGandengyan(hand2, previous) {
  const out2 = [];
  for (let i = 0; i < hand2.length; i += 1) {
    const one = [hand2[i]], a = analyzeGandengyan(one);
    if (a && canBeatGandengyan(a, previous)) out2.push(one);
    for (let j = i + 1; j < hand2.length; j += 1) {
      const two = [hand2[i], hand2[j]], b = analyzeGandengyan(two);
      if (b && canBeatGandengyan(b, previous)) out2.push(two);
    }
  }
  const groups = /* @__PURE__ */ new Map();
  for (const c of hand2)
    if (c.suit !== "joker")
      groups.set(c.rank, [...groups.get(c.rank) ?? [], c]);
  for (const cards of groups.values()) {
    for (const n of [3, 4])
      if (cards.length >= n) {
        const play2 = cards.slice(0, n), a = analyzeGandengyan(play2);
        if (a && canBeatGandengyan(a, previous)) out2.push(play2);
      }
  }
  return dedupe(out2).sort(
    (a, b) => (analyzeGandengyan(a).type === "bomb" ? 1e3 : 0) + analyzeGandengyan(a).rank - ((analyzeGandengyan(b).type === "bomb" ? 1e3 : 0) + analyzeGandengyan(b).rank)
  );
}
function nextRank(rank) {
  return rank === 14 ? 15 : rank + 1;
}
function result(type, rank, length, chainLength) {
  return {
    type,
    rank,
    length,
    chainLength,
    label: {
      single: "\u5355\u5F20",
      pair: "\u5BF9\u5B50",
      triple: "\u4E09\u5F20",
      straight: "\u987A\u5B50",
      "pair-straight": "\u8FDE\u5BF9",
      bomb: "\u70B8\u5F39"
    }[type]
  };
}
function dedupe(plays2) {
  const seen = /* @__PURE__ */ new Set();
  return plays2.filter((p) => {
    const key = p.map((c) => c.id).sort().join();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// game/rules/chameleon.ts
function isChameleonLegal(card, activeSuit, activeRank) {
  return card.rank === 11 || card.suit === activeSuit || card.rank === activeRank;
}
function validateChoice(value) {
  if (!value || typeof value !== "object") return null;
  const choice = value;
  if (!["spades", "hearts", "clubs", "diamonds"].includes(choice.suit) || !Number.isInteger(choice.rank) || choice.rank < 1 || choice.rank > 13)
    return null;
  return { suit: choice.suit, rank: choice.rank };
}
function chameleonCardPoints(card) {
  if (card.rank === 11) return 20;
  if (card.rank === 1) return 1;
  if (card.rank >= 10) return 10;
  return card.rank;
}
function chooseChameleon(hand2, activeSuit, activeRank) {
  const legal = hand2.filter((c) => isChameleonLegal(c, activeSuit, activeRank)).sort((a, b) => {
    const aj = a.rank === 11 ? 100 : chameleonCardPoints(a), bj = b.rank === 11 ? 100 : chameleonCardPoints(b);
    return aj - bj;
  });
  const card = legal[0];
  if (!card) return null;
  if (card.rank !== 11) return { card };
  const nonJ = hand2.filter((c) => c.rank !== 11);
  const suits = [
    "spades",
    "hearts",
    "clubs",
    "diamonds"
  ];
  const suit = suits.sort(
    (a, b) => nonJ.filter((c) => c.suit === b).length - nonJ.filter((c) => c.suit === a).length
  )[0];
  const ranks = /* @__PURE__ */ new Map();
  for (const c of nonJ) ranks.set(c.rank, (ranks.get(c.rank) ?? 0) + 1);
  const rank = [...ranks].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 1;
  return { card, choice: { suit, rank } };
}

// game/worker.ts
var hands = /* @__PURE__ */ new Map();
var plays = /* @__PURE__ */ new Map();
var stock = [];
var discards = [];
var seated = (s) => s.seats.filter((p) => !!p);
var find = (s, id) => s.seats.find((p) => p?.id === id);
var meta = (s) => VARIANTS[s.variantId].meta;
var hand = (p) => hands.get(p.id);
var error = (c, id, text) => c.send(id, "notice", text);
function put(p, cards) {
  hands.set(p.id, sortCards(cards));
  p.handCount = cards.length;
}
function sync(c, p) {
  if (!p.bot && p.connected)
    c.send(p.id, "pocket", { round: c.state.round, hand: hand(p) ?? [] });
}
function reset(c) {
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
    message: "\u8BF7\u51C6\u5907"
  });
  for (const p of seated(c.state)) {
    p.ready = p.bot;
    p.role = null;
    p.handCount = p.score = 0;
  }
}
function sit(s, id, name, seat, bot = false) {
  s.seats[seat] = {
    id,
    name,
    seat,
    bot,
    connected: true,
    ready: bot,
    role: null,
    score: 0,
    handCount: 0
  };
}
function join(c, u) {
  const s = c.state, old = find(s, u.id);
  if (old && !old.bot) {
    s.hostId ??= u.id;
    old.connected = true;
    old.name = u.name;
    sync(c, old);
    schedule(c);
    return;
  }
  if (s.phase !== "lobby") return c.kick(u.id, "\u724C\u5C40\u8FDB\u884C\u4E2D");
  const available = s.seats.slice(0, meta(s).maxPlayers);
  let i = available.findIndex((p) => p?.bot);
  if (i < 0) i = available.indexOf(null);
  if (i < 0) return c.kick(u.id, "\u5F53\u524D\u73A9\u6CD5\u5DF2\u6EE1\u5EA7");
  sit(s, u.id, u.name, i);
  s.hostId ??= u.id;
}
function host(s, id) {
  return s.hostId === id && s.phase === "lobby";
}
function field(value, key) {
  return value && typeof value === "object" ? value[key] : void 0;
}
function botSeat(c, id, data, add) {
  const s = c.state, i = field(data, "seat");
  if (!host(s, id) || typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= meta(s).maxPlayers)
    return;
  if (add && !s.seats[i]) sit(s, "bot:" + i, "\u724C\u4FA0 " + (i + 1), i, true);
  if (!add && s.seats[i]?.bot) s.seats[i] = null;
}
function turn(s, id) {
  const p = find(s, id);
  return p?.connected && !p.bot && s.currentPlayerId === id ? p : null;
}
var worker_default = defineRoom({
  meta: { name: "\u8D85\u7EA7\u6251\u514B", minPlayers: 1, maxPlayers: 8 },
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
    message: "\u8BF7\u51C6\u5907",
    round: 0
  }),
  onJoin: join,
  onReconnect: join,
  onRestore(c) {
    reset(c);
    c.state.round++;
    for (const p of seated(c.state)) if (!p.bot) c.state.seats[p.seat] = null;
    c.state.hostId = null;
    join(c, c.host);
    c.state.message = "\u623F\u95F4\u5DF2\u6062\u590D\uFF0C\u8BF7\u91CD\u65B0\u51C6\u5907";
  },
  onLeave(c, u) {
    const s = c.state, p = find(s, u.id);
    if (!p) return;
    p.connected = false;
    if (s.phase === "lobby") s.seats[p.seat] = null;
    if (s.hostId === u.id)
      s.hostId = seated(s).find((x) => !x.bot && x.connected)?.id ?? null;
    schedule(c);
  },
  actions: {
    selectVariant(c, { player, payload }) {
      const s = c.state, id = field(payload, "variantId");
      if (!host(s, player.id) || typeof id !== "string" || !Object.hasOwn(VARIANTS, id))
        return;
      const mode = id, limit = VARIANTS[mode].meta.maxPlayers;
      const humans = seated(s).filter((p) => !p.bot);
      if (humans.length > limit)
        return error(c, player.id, "\u5F53\u524D\u771F\u4EBA\u6570\u91CF\u8D85\u8FC7\u73A9\u6CD5\u4E0A\u9650");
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
      s.message = "\u8BF7\u51C6\u5907";
    },
    addBot(c, e) {
      botSeat(c, e.player.id, e.payload, true);
    },
    removeBot(c, e) {
      botSeat(c, e.player.id, e.payload, false);
    },
    setReady(c, { player, payload }) {
      const p = find(c.state, player.id), ready = field(payload, "ready");
      if (c.state.phase === "lobby" && p?.connected && !p.bot && typeof ready === "boolean")
        p.ready = ready;
    },
    startGame(c, { player }) {
      const s = c.state, all = seated(s);
      if (!host(s, player.id)) return;
      if (all.length < meta(s).minPlayers || all.length > meta(s).maxPlayers)
        return error(c, player.id, "\u8BF7\u5148\u8865\u9F50\u5E2D\u4F4D");
      if (all.some((p) => !p.ready || !p.connected))
        return error(c, player.id, "\u8BF7\u7B49\u5F85\u6240\u6709\u73A9\u5BB6\u51C6\u5907");
      deal(c);
    },
    playCards(c, { player, payload }) {
      const p = turn(c.state, player.id), choice = field(payload, "choice"), ids = field(payload, "cardIds");
      if (!p) return;
      if (c.state.phase === "bidding") return bid(c, p, field(choice, "score"));
      if (c.state.phase !== "playing" || !Array.isArray(ids) || !ids.length || ids.length > p.handCount || !ids.every((id) => typeof id === "string"))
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
    }
  }
});
function advance(c, p, message, same = false) {
  const s = c.state, all = seated(s);
  s.currentPlayerId = same ? p.id : all[(all.indexOf(p) + 1) % all.length].id;
  s.message = message;
  for (const x of all) sync(c, x);
  schedule(c);
}
function deal(c) {
  reset(c);
  const s = c.state, all = seated(s), first = all[0], ddz = s.variantId === "doudizhu", gd = s.variantId === "gandengyan";
  s.round++;
  stock = shuffle(
    createDeck({
      copies: gd && all.length > 2 ? 2 : 1,
      jokers: ddz || gd,
      aceHigh: ddz || gd
    }),
    () => c.random()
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
        highestScore: 0
      },
      multiplier: 1
    };
  else if (gd) s.variant = { bombs: 0, deckCount: stock.length };
  else {
    const card = stock.splice(
      stock.findIndex((x) => x.rank !== 11),
      1
    )[0];
    discards = [card];
    s.lastPlay = { playerId: "table", cards: [card] };
    s.variant = {
      activeSuit: card.suit,
      activeRank: card.rank,
      deckCount: stock.length
    };
  }
  advance(c, first, ddz ? "\u5F00\u59CB\u53EB\u5730\u4E3B" : "\u5DF2\u53D1\u724C", true);
}
function bid(c, p, n) {
  const s = c.state, b = s.variant.bid;
  if (!b || typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > 3 || n !== 0 && n <= b.highestScore)
    return;
  if (n) {
    b.highestScore = n;
    b.highestPlayerId = p.id;
  }
  if (++b.turns < 3 && n < 3) {
    advance(c, p, p.name + (n ? " \u53EB " + n + " \u5206" : " \u4E0D\u53EB"));
    b.currentPlayerId = s.currentPlayerId;
    return;
  }
  if (!b.highestPlayerId) return deal(c);
  const lord = find(s, b.highestPlayerId);
  for (const x of seated(s)) x.role = x === lord ? "landlord" : "farmer";
  put(lord, [...hand(lord), ...stock]);
  s.phase = "playing";
  s.variant = { multiplier: b.highestScore, landlordCards: stock };
  advance(c, lord, lord.name + " \u6210\u4E3A\u5730\u4E3B", true);
}
function play(c, p, cards, raw) {
  const s = c.state, v = s.variant, prev = s.lastPlay?.analysis ?? null;
  let label = "\u51FA\u724C";
  if (s.variantId === "chameleon") {
    const card = cards[0];
    if (cards.length !== 1 || !isChameleonLegal(card, v.activeSuit, v.activeRank))
      return error(c, p.id, "\u8BF7\u51FA\u4E00\u5F20\u540C\u82B1\u8272\u3001\u540C\u70B9\u6570\u7684\u724C\u6216 J");
    const choice = card.rank === 11 ? validateChoice(raw) : null;
    if (card.rank === 11 && !choice) return error(c, p.id, "\u8BF7\u9009\u62E9\u82B1\u8272\u548C\u70B9\u6570");
    v.activeSuit = choice?.suit ?? card.suit;
    v.activeRank = choice?.rank ?? card.rank;
    v.drawPending = false;
    discards.push(card);
    s.lastPlay = { playerId: p.id, cards };
    if (choice) label = "\u6307\u5B9A\u4E86\u65B0\u82B1\u8272\u548C\u70B9\u6570";
  } else {
    const ddz = s.variantId === "doudizhu";
    const a = (ddz ? analyzeDoudizhu : analyzeGandengyan)(cards);
    if (!a)
      return error(c, p.id, ddz ? "\u724C\u578B\u4E0D\u5408\u6CD5" : "\u724C\u578B\u4E0D\u5408\u6CD5\uFF0C\u738B\u53EA\u80FD\u914D\u724C");
    if (!(ddz ? canBeatDoudizhu : canBeatGandengyan)(a, prev))
      return error(
        c,
        p.id,
        ddz ? "\u8BF7\u51FA\u66F4\u5927\u7684\u540C\u578B\u724C\u3001\u70B8\u5F39\u6216\u706B\u7BAD" : "\u8BF7\u51FA\u6070\u597D\u5927\u4E00\u7EA7\u7684\u540C\u578B\u724C\u6216\u66F4\u5927\u7684\u70B8\u5F39"
      );
    if (a.type === "bomb" || a.type === "rocket") {
      if (ddz) v.multiplier = v.multiplier * 2;
      else v.bombs = v.bombs + 1;
    }
    label = a.label;
    v.passCount = 0;
    s.lastPlay = { playerId: p.id, cards: sortCards(cards), analysis: a };
  }
  plays.set(p.id, (plays.get(p.id) ?? 0) + 1);
  put(
    p,
    hand(p).filter((x) => !cards.includes(x))
  );
  if (!p.handCount) return finish(c, p);
  advance(c, p, p.name + " " + label);
}
function pass(c, p) {
  const s = c.state, v = s.variant, all = seated(s);
  if (s.phase !== "playing" || s.variantId === "chameleon" || !s.lastPlay || s.lastPlay.playerId === p.id)
    return;
  v.passCount = (v.passCount ?? 0) + 1;
  if (v.passCount < all.length - 1) return advance(c, p, p.name + " \u4E0D\u51FA");
  const leader = find(s, s.lastPlay.playerId);
  s.lastPlay = null;
  v.passCount = 0;
  if (s.variantId === "gandengyan") {
    const start = all.indexOf(leader);
    for (let i = 0; i < all.length && stock.length; i++) {
      const x = all[(start + i) % all.length];
      put(x, [...hand(x), stock.shift()]);
    }
    v.deckCount = stock.length;
  }
  advance(c, leader, "\u65B0\u4E00\u8F6E", true);
}
function draw(c, p) {
  const s = c.state, v = s.variant;
  if (s.phase !== "playing" || s.variantId !== "chameleon") return;
  const legal = (x2) => isChameleonLegal(x2, v.activeSuit, v.activeRank);
  if (hand(p).some(legal)) return error(c, p.id, "\u6709\u724C\u53EF\u51FA\u65F6\u4E0D\u80FD\u6478\u724C");
  if (!stock.length && discards.length > 1) {
    const top = discards.pop();
    stock = shuffle(discards, () => c.random());
    discards = [top];
  }
  const x = stock.shift();
  if (x) put(p, [...hand(p), x]);
  v.deckCount = stock.length;
  v.drawPending = !!x && legal(x);
  advance(c, p, p.name + (x ? " \u6478\u4E86\u4E00\u5F20" : " \u65E0\u724C\u53EF\u6478"), v.drawPending);
}
function finish(c, winner) {
  const s = c.state, all = seated(s), v = s.variant;
  const result2 = {
    winnerIds: [winner.id],
    title: winner.name + " \u80DC\u5229",
    detail: "",
    deltas: /* @__PURE__ */ Object.create(null)
  };
  if (s.variantId === "doudizhu") {
    const lord = all.find((p) => p.role === "landlord"), won = winner === lord;
    const spring = won ? all.every((p) => p === lord || !plays.has(p.id)) : (plays.get(lord.id) ?? 0) <= 1;
    const factor = v.multiplier * (spring ? 2 : 1);
    result2.title = won ? "\u5730\u4E3B\u80DC\u5229" : "\u519C\u6C11\u80DC\u5229";
    result2.detail = "\u500D\u6570 \xD7" + factor + (spring ? "  \u6625\u5929" : "");
    result2.winnerIds = all.filter((p) => p.role === winner.role).map((p) => p.id);
    for (const p of all)
      p.score = factor * (p === lord ? 2 : -1) * (won ? 1 : -1);
  } else {
    const factor = 2 ** (v.bombs ?? 0);
    for (const p of all)
      if (p !== winner) {
        p.score = s.variantId === "chameleon" ? -hand(p).reduce((n, x) => n + chameleonCardPoints(x), 0) : -p.handCount * factor;
        winner.score -= p.score;
      }
    result2.detail = s.variantId === "chameleon" ? "\u83B7\u5F97 " + winner.score + " \u5206" : "\u70B8\u5F39\u500D\u7387 \xD7" + factor;
  }
  s.currentPlayerId = null;
  s.phase = "settlement";
  s.settlement = result2;
  s.message = result2.title;
  c.clearTimer("auto");
  for (const p of all) {
    result2.deltas[p.id] = p.score;
    sync(c, p);
  }
}
function schedule(c) {
  c.clearTimer("auto");
  const s = c.state, p = find(s, s.currentPlayerId ?? "");
  if (!p || !p.bot && p.connected) return;
  c.setTimer("auto", 650 + Math.floor(c.random() * 550), () => {
    if (s.currentPlayerId !== p.id || !p.bot && p.connected) return;
    const cards = hand(p), v = s.variant;
    if (v.bid) {
      const power = cards.filter((x) => x.rank >= 15).length + cards.filter((x) => cards.filter((y) => x.rank === y.rank).length === 4).length / 4;
      const score2 = power >= 4 ? 3 : power >= 2 ? 2 : power >= 1 ? 1 : 0;
      return bid(c, p, score2 > v.bid.highestScore ? score2 : 0);
    }
    if (s.variantId === "chameleon") {
      const move = chooseChameleon(cards, v.activeSuit, v.activeRank);
      return move ? play(c, p, [move.card], move.choice) : draw(c, p);
    }
    const options = (s.variantId === "doudizhu" ? enumerateDoudizhu : enumerateGandengyan)(cards, s.lastPlay?.analysis ?? null);
    if (options[0]) play(c, p, options[0]);
    else pass(c, p);
  });
}
export default worker_default;
