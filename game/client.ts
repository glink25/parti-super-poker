import "./style.css";
import { mountTable } from "./table";
import { enumerateDoudizhu } from "./rules/doudizhu";
import { enumerateGandengyan } from "./rules/gandengyan";

mountTable(document.querySelector("canvas")!);
import type {
  Card,
  Pocket,
  RoomState,
  SeatState,
  Suit,
  VariantId,
} from "./shared";
import { variantList, VARIANTS } from "./rules/registry";
import { SUITS } from "./rules/cards";
import { isChameleonLegal } from "./rules/chameleon";

const el = (id: string) => document.getElementById(id)!;
const button = (id: string) => el(id) as HTMLButtonElement;
const select = (id: string) => el(id) as HTMLSelectElement;
const marks = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
  joker: "★",
};
const ranks = [
  "",
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];
let state: RoomState,
  me: string | null = null,
  pocket: Pocket = { round: -1, hand: [] },
  timeout = 0;
const selected = new Set<string>();
function notice(text: string) {
  el("notice").textContent = text;
  el("notice").hidden = false;
  clearTimeout(timeout);
  timeout = window.setTimeout(() => (el("notice").hidden = true), 2200);
}
function send(task: Promise<unknown>) {
  task.catch(() => notice("操作未送达，请重试"));
}
function make(parent: string, click: (event: MouseEvent) => void) {
  const b = document.createElement("button");
  b.onclick = click;
  el(parent).append(b);
  return b;
}
const mine = () => state.seats.find((p) => p?.id === me);
const menu = el("menu") as HTMLDialogElement;
let preview: VariantId | null = null;
function openMenu(settings: boolean) {
  preview = settings ? state.variantId : null;
  renderMenu();
  menu.showModal();
}
button("showRules").onclick = () => openMenu(false);
button("showSettings").onclick = () => openMenu(true);
button("closeMenu").onclick = () => menu.close();
button("apply").onclick = () => {
  if (!preview || preview === state.variantId || state.hostId !== me) return;
  send(parti.action("selectVariant", { variantId: preview }));
  menu.close();
};
const modes = variantList().map((m) => {
  const b = make("modes", () => {
    preview = m.id;
    renderMenu();
  });
  b.textContent =
    m.name +
    "\n" +
    m.minPlayers +
    (m.minPlayers === m.maxPlayers ? "" : "–" + m.maxPlayers) +
    " 人";
  return { b, id: m.id };
});
const seats = Array.from({ length: 8 }, (_, seat) =>
  make("seats", () =>
    send(
      state.seats[seat]
        ? parti.action("removeBot", { seat })
        : parti.action("addBot", { seat }),
    ),
  ),
);
const bids = [0, 1, 2, 3].map((score) => {
  const b = make("bids", () =>
    send(parti.action("playCards", { choice: { score } })),
  );
  b.textContent = score ? score + " 分" : "不叫";
  return b;
});
for (const suit of SUITS) select("suit").add(new Option(marks[suit], suit));
ranks.forEach((r, i) => {
  if (i) select("rank").add(new Option(r, String(i)));
});
button("ready").onclick = () =>
  send(parti.action("setReady", { ready: !mine()?.ready }));
button("start").onclick = () => send(parti.action("startGame"));
button("draw").onclick = () => send(parti.action("drawCard"));
button("pass").onclick = () => send(parti.action("pass"));
button("clear").onclick = () => {
  selected.clear();
  renderHand();
};
button("hint").onclick = () => {
  const enumerate =
    state.variantId === "doudizhu" ? enumerateDoudizhu : enumerateGandengyan;
  const plays = enumerate(pocket.hand, state.lastPlay?.analysis ?? null);
  if (!plays.length) return notice("暂无推荐牌型");
  const index = plays.findIndex(
    (play) =>
      play.length === selected.size &&
      play.every((card) => selected.has(card.id)),
  );
  selected.clear();
  for (const card of plays[(index + 1) % plays.length]!) selected.add(card.id);
  renderHand();
};
button("back").onclick = () => send(parti.action("returnToLobby"));
button("send").onclick = () =>
  send(
    parti.action("playCards", {
      cardIds: [...selected],
      choice: {
        suit: select("suit").value as Suit,
        rank: Number(select("rank").value),
      },
    }),
  );
function name(p: SeatState) {
  return p.name + (p.id === me ? "（我）" : "");
}
function renderMenu() {
  const id = preview ?? state.variantId;
  const meta = VARIANTS[id].meta;
  const host = state.hostId === me;
  el("menuTitle").textContent = preview ? "牌桌设置" : meta.name + "规则";
  el("settings").hidden = !preview;
  for (const mode of modes) {
    mode.b.classList.toggle("active", mode.id === id);
    mode.b.setAttribute("aria-pressed", String(mode.id === id));
  }
  el("rules").replaceChildren(
    ...meta.rules.map((line) => {
      const item = document.createElement("li");
      item.textContent = line;
      return item;
    }),
  );
  const over = state.seats.filter((p) => p && !p.bot).length > meta.maxPlayers;
  el("settingNote").hidden = !preview;
  el("settingNote").textContent = !host
    ? "仅房主可切换玩法"
    : over
      ? "真人数量已超过该玩法上限"
      : id === state.variantId
        ? "当前玩法"
        : "切换后需重新准备，超出席位上限的 AI 将离桌";
  button("apply").hidden = !preview || !host;
  button("apply").disabled = over || id === state.variantId;
  button("apply").textContent =
    id === state.variantId ? "已选用" : "切换到" + meta.name;
}

// Seat zero in each layout is the local player, facing the far rail.
const layouts: Record<VariantId, number[][]> = {
  doudizhu: [
    [50, 88],
    [16, 26],
    [84, 26],
  ],
  gandengyan: [
    [50, 88],
    [15, 66],
    [15, 30],
    [50, 12],
    [85, 30],
    [85, 66],
  ],
  chameleon: [
    [50, 88],
    [15, 72],
    [15, 42],
    [20, 12],
    [50, 12],
    [80, 12],
    [85, 42],
    [85, 72],
  ],
};
function lobby(s: RoomState, host: boolean, all: SeatState[]) {
  const meta = VARIANTS[s.variantId].meta;
  if (menu.open) renderMenu();
  el("lobbyMode").textContent = meta.name;
  el("occupancy").textContent =
    all.length + " / " + meta.maxPlayers + " 人入座";
  const local = mine()?.seat ?? 0;
  seats.forEach((b, i) => {
    const p = s.seats[i];
    b.hidden = i >= meta.maxPlayers;
    if (b.hidden) return;
    const pos = (i - local + meta.maxPlayers) % meta.maxPlayers;
    const point = layouts[s.variantId][pos]!;
    b.style.left = point[0] + "%";
    b.style.top = point[1] + "%";
    b.disabled = !host || !!(p && !p.bot);
    b.textContent = p
      ? (p.id === me ? "我" : p.name) +
        "\n" +
        (p.bot
          ? host
            ? "AI  移除"
            : "AI 已准备"
          : (p.id === s.hostId ? "房主 " : "") +
            (p.ready ? "已准备" : "未准备"))
      : host
        ? "＋ 添加 AI"
        : "等待入座";
    b.classList.toggle("empty", !p);
    b.classList.toggle("local", p?.id === me);
    b.classList.toggle("prepared", !!p?.ready);
  });
  const missing = meta.minPlayers - all.length,
    waiting = all.filter((x) => !x.ready).length;
  const ready = mine()?.ready;
  el("lobbyInfo").textContent =
    missing > 0
      ? "还差 " + missing + " 人" + (host ? "，可添加 AI" : "")
      : !ready
        ? "已入座，等待你准备"
        : waiting
          ? "等待 " + waiting + " 人准备"
          : host
            ? "全员已准备"
            : "等待房主开始";
  if (s.message.includes("恢复") && !mine()?.ready)
    el("lobbyInfo").textContent = s.message;
  button("ready").textContent = mine()?.ready ? "取消准备" : "准备";
  button("ready").disabled = !mine();
  button("ready").classList.toggle("gold", !mine()?.ready);
  button("start").hidden = !host || !ready;
  button("start").disabled = missing > 0 || waiting > 0;
}
function face(node: HTMLElement, x: Card) {
  node.className =
    "card" +
    (x.suit === "hearts" || x.suit === "diamonds" || x.rank === 17
      ? " red"
      : "");
  node.textContent =
    x.suit === "joker"
      ? (x.rank === 17 ? "大" : "小") + "\n王"
      : x.label + "\n" + marks[x.suit];
  node.dataset.mark = marks[x.suit];
  node.dataset.rank = x.label;
  node.setAttribute(
    "aria-label",
    x.suit === "joker" ? x.label : marks[x.suit] + x.label,
  );
}
function pile(cards: Card[]) {
  const box = el("pile"),
    key = cards.map((x) => x.id).join();
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.replaceChildren();

  for (const x of cards) {
    const node = document.createElement("span");
    face(node, x);
    box.append(node);
  }
  layoutCards(box);
}
// Keep rank and suit inside each exposed strip, even when only one card is raised.
function layoutCards(box: HTMLElement) {
  const width = box.clientWidth,
    count = box.childElementCount;
  if (!width || !count) return;
  const hand = box.id === "hand";
  const height = parseFloat(getComputedStyle(box).getPropertyValue("height"));
  const cardWidth = Math.round(height * 0.68);
  const columns = Math.max(
    1,
    1 + Math.floor((width - cardWidth) / (hand ? 14 : 13)),
  );
  const rows = Math.ceil(count / columns);
  const perRow = Math.ceil(count / rows);
  const step = Math.min(
    cardWidth * (hand ? 0.52 : 0.58),
    (width - cardWidth) / Math.max(1, perRow - 1),
  );
  box.style.setProperty("--card", cardWidth + "px");
  box.style.setProperty("--strip", Math.min(step, cardWidth * 0.43) + "px");
  const offset = hand ? height * 0.65 : Math.min(height * 0.61, 58);
  box.style.marginTop = (rows - 1) * offset + "px";
  Array.from(box.children).forEach((node, i) => {
    const row = Math.floor(i / perRow),
      n = Math.min(perRow, count - row * perRow);
    const center = (i % perRow) - (n - 1) / 2;
    const arc = hand ? Math.min(10, n * 0.7) * ((2 * center) / n) ** 2 : 0;
    const b = node as HTMLElement;
    b.style.left = width / 2 - cardWidth / 2 + center * step + "px";
    b.style.top = arc - (rows - row - 1) * offset + "px";
  });
}
const nodes = new Map<string, HTMLButtonElement>();
function renderHand() {
  const s = state,
    v = s.variant,
    ch = s.variantId === "chameleon",
    active = s.currentPlayerId === me && s.phase === "playing";
  const cards = pocket.round === s.round ? pocket.hand : [];
  const legal = (x: Card) =>
    !ch || isChameleonLegal(x, v.activeSuit!, v.activeRank!);
  const box = el("hand");
  for (const [id, b] of nodes)
    if (!cards.some((x) => x.id === id)) {
      b.remove();
      nodes.delete(id);
      selected.delete(id);
    }
  cards.forEach((x, i) => {
    let b = nodes.get(x.id);
    if (!b) {
      b = make("hand", (event) => {
        if (event.detail && state.variantId !== "chameleon") return;
        if (selected.has(x.id)) selected.delete(x.id);
        else {
          if (state.variantId === "chameleon") selected.clear();
          selected.add(x.id);
        }
        renderHand();
      });
      b.dataset.id = x.id;
      face(b, x);
      nodes.set(x.id, b);
    }
    if (box.children[i] !== b) box.insertBefore(b, box.children[i] ?? null);
    b.disabled = s.phase !== "playing" || (active && !legal(x));
    b.setAttribute("aria-pressed", String(selected.has(x.id)));
    b.classList.toggle("dim", active && !legal(x));
  });
  if (!drag) layoutCards(box);
  el("hint").hidden = ch;
  button("send").textContent =
    selected.size > 1 ? "出牌 (" + selected.size + ")" : "出牌";
  const draw = ch && !cards.some(legal);
  const choice = ch && cards.some((x) => selected.has(x.id) && x.rank === 11);
  el("play").hidden = !active || cards.length !== mine()?.handCount;
  el("pass").hidden = ch || !s.lastPlay;
  el("clear").hidden = ch;
  button("clear").disabled = !selected.size;
  el("send").hidden = draw;
  el("draw").hidden = !draw;
  button("send").disabled = !selected.size;
  el("rank").hidden = el("suit").hidden = !choice;
}
function render() {
  const s = state,
    host = s.hostId === me,
    all = s.seats.filter((x): x is SeatState => !!x);
  el("waiting").hidden = true;
  el("lobby").hidden = s.phase !== "lobby";
  el("result").hidden = !s.settlement;
  el("table").hidden = !["playing", "bidding"].includes(s.phase);
  if (s.phase === "lobby") return lobby(s, host, all);
  if (menu.open) menu.close();
  if (s.settlement) {
    el("title").textContent = s.settlement.title;
    el("detail").textContent = s.settlement.detail;
    el("scores").replaceChildren(
      ...all
        .sort((a, b) => b.score - a.score)
        .map((p) => {
          const row = document.createElement("p"),
            value = document.createElement("b");
          row.textContent = name(p) + (p.role === "landlord" ? "  地主" : "");
          value.textContent = (p.score > 0 ? "+" : "") + p.score;
          row.append(value);
          return row;
        }),
    );
    el("back").hidden = !host;
    el("waitHost").hidden = host;
    return;
  }
  const v = s.variant,
    current = all.find((x) => x.id === s.currentPlayerId),
    myTurn = current?.id === me;
  el("mode").textContent = VARIANTS[s.variantId].meta.name;
  el("stats").textContent = v.bid
    ? "最高 " + v.bid.highestScore + " 分"
    : v.multiplier
      ? "倍数 ×" + v.multiplier
      : "牌堆 " +
        v.deckCount +
        (v.bombs !== undefined ? "　炸弹 " + v.bombs : "");
  const self = mine();
  el("self").textContent = self
    ? (self.role === "landlord" ? "地主" : self.role ? "农民" : "我") +
      "  " +
      self.handCount +
      " 张"
    : "";
  el("self").classList.toggle("up", myTurn);
  const index = all.findIndex((p) => p.id === me);
  const others = [...all.slice(index + 1), ...all.slice(0, Math.max(0, index))];
  const sides = others.length >= 5 ? 2 : others.length >= 2 ? 1 : 0;
  const top = others.length - 2 * sides;
  const players = el("players");
  while (players.childElementCount > others.length)
    players.lastElementChild!.remove();
  others.forEach((p, i) => {
    let item = players.children[i] as HTMLElement | undefined;
    if (!item) {
      item = document.createElement("div");
      item.append(document.createElement("b"), document.createElement("span"));
      players.append(item);
    }
    const pos = Math.min(i, others.length - 1 - i);
    const side = pos < sides;
    item.className =
      (side ? (i < sides ? "left" : "right") : "north") +
      (p === current ? " active" : "");
    item.style.setProperty("--x", 50 + (i - sides - (top - 1) / 2) * 29 + "%");
    item.style.setProperty("--y", (sides === 1 ? 49 : pos ? 32 : 69) + "%");
    item.firstElementChild!.textContent = p.name;
    item.lastElementChild!.textContent =
      (!p.connected ? "托管 " : p.bot ? "AI " : "") +
      (p.role === "landlord" ? "地主 " : p.role ? "农民 " : "") +
      p.handCount +
      "张";
  });
  el("bottom").textContent = v.landlordCards
    ? "底牌　" + v.landlordCards.map((x) => marks[x.suit] + x.label).join("  ")
    : v.activeSuit
      ? "接 " + marks[v.activeSuit] + " 或 " + ranks[v.activeRank!] + " 或 J"
      : "";
  el("message").textContent = s.message;
  pile(s.lastPlay?.cards ?? []);
  el("turn").textContent =
    (myTurn ? "轮到你" : (current?.name ?? "")) +
    (v.bid
      ? "叫分"
      : v.drawPending
        ? "打出摸到的牌"
        : s.lastPlay
          ? "接牌"
          : "先出牌");
  el("bids").hidden = !v.bid || !myTurn;
  bids.forEach(
    (b, i) => (b.disabled = i !== 0 && i <= (v.bid?.highestScore ?? 0)),
  );
  renderHand();
}
const rack = el("hand");
let drag:
  | {
      pointer: number;
      start: number;
      initial: Set<string>;
      last: number;
      bounds: DOMRect[];
    }
  | undefined;
const resize = new ResizeObserver((entries) => {
  cancelDrag();
  for (const entry of entries) layoutCards(entry.target as HTMLElement);
});
resize.observe(rack);
resize.observe(el("pile"));
function extend(index: number) {
  if (!drag || index < 0 || drag.last === index) return;
  drag.last = index;
  const { initial, start } = drag;
  const add = !initial.has(pocket.hand[start]!.id);
  pocket.hand.forEach(({ id }, i) => {
    const inRange = i >= Math.min(index, start) && i <= Math.max(index, start);
    if (inRange ? add : initial.has(id)) selected.add(id);
    else selected.delete(id);
  });
  renderHand();
}
function cancelDrag() {
  if (!drag) return;
  selected.clear();
  for (const id of drag.initial) selected.add(id);
  drag = undefined;
  renderHand();
}
rack.onpointerdown = (e) => {
  if (
    drag ||
    e.button !== 0 ||
    state.variantId === "chameleon" ||
    state.phase !== "playing"
  )
    return;
  const start = Array.from(rack.children).indexOf(e.target as Element);
  if (start < 0) return;
  rack.setPointerCapture(e.pointerId);
  drag = {
    pointer: e.pointerId,
    start,
    last: -1,
    initial: new Set(selected),
    bounds: Array.from(rack.children, (x) => x.getBoundingClientRect()),
  };
  extend(start);
};
rack.onpointermove = (e) => {
  if (drag?.pointer !== e.pointerId) return;
  // Last painted card wins. Only expand the hit area outside the rack.
  for (const tolerance of [0, 26]) {
    for (let i = drag.bounds.length - 1; i >= 0; i--) {
      const r = drag.bounds[i]!;
      if (
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top - tolerance &&
        e.clientY <= r.bottom + tolerance
      ) {
        extend(i);
        return;
      }
    }
  }
};
rack.onpointerup = (e) => {
  if (drag?.pointer === e.pointerId) drag = undefined;
};
rack.onlostpointercapture = rack.onpointercancel = (e) => {
  if (drag?.pointer === e.pointerId) cancelDrag();
};
window.addEventListener("blur", cancelDrag);
parti.onEvent("notice", (x) => notice(String(x)));
parti.onEvent("pocket", (x) => {
  if (drag && JSON.stringify(pocket) !== JSON.stringify(x)) cancelDrag();
  pocket = x as Pocket;
  if (state && state.round === pocket.round) render();
});
parti.onState((s) => {
  const changed =
    !state ||
    s.round !== state.round ||
    s.currentPlayerId !== state.currentPlayerId ||
    s.phase !== state.phase;
  if (changed) {
    cancelDrag();
    if (
      !state ||
      s.round !== state.round ||
      s.phase !== state.phase ||
      state.currentPlayerId === me ||
      s.variantId === "chameleon"
    )
      selected.clear();
  }
  if (menu.open && state.variantId !== s.variantId) menu.close();
  state = s;
  me = parti.playerId;
  render();
  if (
    mine()?.handCount &&
    (pocket.round !== s.round || pocket.hand.length !== mine()?.handCount)
  )
    send(parti.action("syncPrivate"));
});
parti.exposeToAgent((s) => ({
  state: s,
  playerId: parti.playerId,
  hand: pocket.round === s.round ? pocket.hand : [],
  rules: VARIANTS[s.variantId].meta.rules,
  instructions:
    "房主 selectVariant {variantId}、addBot 或 removeBot {seat}，真人 setReady {ready} 后房主 startGame。叫分 playCards {choice:{score:0到3}}，出牌 playCards {cardIds}，J 变色另带 choice:{suit,rank}。跟牌可 pass，变色龙无牌可出 drawCard。结算后房主 returnToLobby。",
}));
parti.ready();
