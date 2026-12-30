// 依据 docs/parti 的公开协议声明。运行时由 Parti 注入，无需安装 SDK。
type GameState = import('./shared').RoomState
type GameActions = import('./shared').Actions

declare const parti: {
  readonly playerId: string | null
  getState(): GameState | null
  onState(handler: (state: GameState) => void): () => void
  onEvent(event: string, handler: (payload: unknown) => void): () => void
  action<K extends keyof GameActions>(name: K, ...args: GameActions[K] extends null
    ? [payload?: null] : [payload: GameActions[K]]): Promise<{ ok: true }>
  ready(): void
  leave(): void
  log(...args: unknown[]): void
  exposeToAgent(describe: (state: GameState) => unknown): void
}

declare module '@parti/worker-sdk' {
  interface RoomPlayer {
    id: string
    name: string
    role: 'host' | 'player' | 'spectator'
  }
  interface RoomContext {
    state: GameState
    players: RoomPlayer[]
    host: RoomPlayer
    now(): number
    random(): number
    broadcast(event: string, payload?: unknown): void
    send(playerId: string, event: string, payload?: unknown): void
    kick(playerId: string, reason?: string): void
    log(...args: unknown[]): void
    setTimer(name: string, ms: number, callback: () => void): void
    clearTimer(name: string): void
  }
  type PlayerHook = (ctx: RoomContext, player: RoomPlayer) => void
  interface Definition {
    meta?: { name?: string; minPlayers?: number; maxPlayers?: number }
    initialState(ctx: { meta?: Definition['meta']; manifest?: unknown }): GameState
    onCreate?(ctx: RoomContext): void
    onRestore?(ctx: RoomContext): void
    onJoin?: PlayerHook
    onLeave?: PlayerHook
    onReady?: PlayerHook
    onReconnect?: PlayerHook
    actions: { [K in keyof GameActions]: (ctx: RoomContext, event: {
      player: RoomPlayer
      payload: unknown
      actionId: string
    }) => void }
  }
  export function defineRoom(definition: Definition): Definition
}
