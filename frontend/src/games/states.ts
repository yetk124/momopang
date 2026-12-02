// 게임별 상태 타입 모음 (게임 id → 상태)
import type { AppleState } from './apple/engine'
import type { BalanceState } from './balance/engine'
import type { BlockState } from './block/engine'
import type { BombState } from './bomb/engine'
import type { DrawState } from './draw/engine'
import type { HalliState } from './halli/engine'
import type { MemState } from './memory/engine'
import type { MergeState } from './merge/engine'
import type { OmokState } from './omok/engine'
import type { PairsState } from './pairs/engine'
import type { QuizState } from './quiz/engine'
import type { RushState } from './rush/engine'
import type { SpotState } from './spot/engine'
import type { SuikaState } from './suika/engine'
import type { WordState } from './word/engine'

export interface GameStates {
  apple: AppleState; halli: HalliState; draw: DrawState; rush: RushState; block: BlockState
  spot: SpotState; word: WordState; quiz: QuizState; bomb: BombState; memory: MemState
  pairs: PairsState; merge: MergeState; suika: SuikaState; omok: OmokState; balance: BalanceState
}
