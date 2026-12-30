import test from "node:test";
import assert from "node:assert/strict";
import { createDeck, takeCards } from "../game/rules/cards.ts";
import {
  analyzeDoudizhu as ddz,
  canBeatDoudizhu as beats,
} from "../game/rules/doudizhu.ts";
import {
  analyzeGandengyan as gd,
  canBeatGandengyan as follows,
} from "../game/rules/gandengyan.ts";
import {
  validateChoice,
  chooseChameleon,
  chameleonCardPoints,
} from "../game/rules/chameleon.ts";
const cards = (...values) =>
  values.map((rank, i) => ({
    rank,
    id: String(i),
    suit: rank >= 16 ? "joker" : "clubs",
    label: String(rank),
  }));
test("双副牌的 ID 唯一，拒绝重复和不存在的牌", () => {
  const deck = createDeck({ copies: 2, jokers: true });
  assert.equal(new Set(deck.map((c) => c.id)).size, 108);
  assert.equal(takeCards(deck, [deck[0].id, deck[0].id]), null);
  assert.equal(takeCards(deck, ["fake"]), null);
});
test("斗地主飞机带对、顺子边界及火箭优先级", () => {
  assert.equal(ddz(cards(3, 3, 3, 4, 4, 4, 6, 6, 7, 7)).type, "airplane-pairs");
  assert.equal(ddz(cards(11, 12, 13, 14, 15)), null);
  assert.ok(beats(ddz(cards(16, 17)), ddz(cards(15, 15, 15, 15))));
  assert.ok(!beats(ddz(cards(7, 7)), ddz(cards(6))));
});
test("干瞪眼王只能配牌，2 接 A，不能跳级", () => {
  assert.equal(gd(cards(17)), null);
  assert.equal(gd(cards(8, 16)).type, "pair");
  assert.ok(follows(gd(cards(15)), gd(cards(14))));
  assert.ok(!follows(gd(cards(15)), gd(cards(13))));
});
test("变色龙保留 J，检查变色范围和余牌分", () => {
  assert.equal(chooseChameleon(cards(11, 7), "clubs", 3).card.rank, 7);
  assert.equal(validateChoice({ suit: ["clubs"], rank: 1 }), null);
  assert.equal(validateChoice({ suit: "clubs", rank: 14 }), null);
  assert.equal(
    cards(1, 11, 13).reduce((n, c) => n + chameleonCardPoints(c), 0),
    31,
  );
});
