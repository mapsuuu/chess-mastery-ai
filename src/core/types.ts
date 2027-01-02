// Shared shapes used by the opponent, the coach and the training system.
import type { Color, PieceSymbol, Square } from 'chess.js'
export type { Color, PieceSymbol, Square }

/** Engine score, always from White's point of view. Exactly one of cp / mate is set. */
export interface Score { cp?: number; mate?: number }

/** One engine line. `uci` moves look like "e2e4"; `san` moves look like "e4". */
export interface Line { score: Score; depth: number; uci: string[]; san: string[] }

export interface Analysis { fen: string; depth: number; lines: Line[] }

/** Where a coach statement comes from. The UI shows this label next to the text. */
export type ClaimKind = 'fact' | 'engine' | 'idea' | 'tip'
export interface Arrow { from: Square; to: Square; tone?: 'good' | 'bad' | 'info' }
export interface Mark { square: Square; tone?: 'good' | 'bad' | 'info' }
export interface Claim {
  kind: ClaimKind
  text: string
  arrows?: Arrow[]
  marks?: Mark[]
  /** A replayable line: start position plus moves. */
  line?: { fen: string; san: string[] }
  /** Positional lesson that teaches this, for example "backward". */
  lesson?: string
}

export type Motif =
  | 'checkmate' | 'fork' | 'pin' | 'skewer' | 'discovered attack' | 'double check'
  | 'hanging piece' | 'removing the defender' | 'back-rank mate' | 'promotion' | 'king exposure'

export type Quality = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'
