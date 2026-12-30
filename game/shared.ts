export type Suit = "spades" | "hearts" | "clubs" | "diamonds" | "joker";
export type VariantId = "doudizhu" | "gandengyan" | "chameleon";
export type Card = { id: string; suit: Suit; rank: number; label: string };
export type Phase = "lobby" | "dealing" | "bidding" | "playing" | "settlement";
export type SeatState = {
  id: string;
  name: string;
  seat: number;
  bot: boolean;
  connected: boolean;
  ready: boolean;
  handCount: number;
  score: number;
  role: "landlord" | "farmer" | null;
};
export type PlayAnalysis = {
  type: string;
  rank: number;
  length: number;
  label: string;
  chainLength?: number;
};
export type TablePlay = {
  playerId: string;
  cards: Card[];
  analysis?: PlayAnalysis;
  choice?: { suit?: Suit; rank?: number };
};
export type Settlement = {
  winnerIds: string[];
  deltas: Record<string, number>;
  title: string;
  detail: string;
};
export type VariantMeta = {
  id: VariantId;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  rules: string[];
};
export type VariantPublicState = {
  bid?: {
    currentPlayerId: string;
    highestScore: number;
    highestPlayerId: string | null;
    turns: number;
  };
  landlordCards?: Card[];
  multiplier?: number;
  passCount?: number;
  bombs?: number;
  deckCount?: number;
  activeSuit?: Suit;
  activeRank?: number;
  drawPending?: boolean;
};
export type RoomState = {
  schema: 1;
  phase: Phase;
  variantId: VariantId;
  hostId: string | null;
  seats: Array<SeatState | null>;
  currentPlayerId: string | null;
  lastPlay: TablePlay | null;
  variant: VariantPublicState;
  settlement: Settlement | null;
  message: string;
  round: number;
};
export type Actions = {
  selectVariant: { variantId: VariantId };
  addBot: { seat: number };
  removeBot: { seat: number };
  setReady: { ready: boolean };
  startGame: null;
  playCards:
    | { choice: { score: number } }
    | { cardIds: string[]; choice?: { suit: Suit; rank: number } };
  pass: null;
  drawCard: null;
  syncPrivate: null;
  returnToLobby: null;
};
export type Pocket = { round: number; hand: Card[] };
