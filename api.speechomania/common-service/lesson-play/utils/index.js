import { DEFAULT_PLAYER, PAIRS_PER_BOARD } from '../constants/index.js'

export const playerOf = (content) => content?.player ?? DEFAULT_PLAYER

export const stepCount = (content) => content?.steps?.length ?? 0

export function perPlay(content) {
  const pool = stepCount(content)
  const player = playerOf(content)
  if (player === 'story') return pool
  if (player === 'match') {
    const boards = Math.floor(pool / PAIRS_PER_BOARD)
    return Math.min(content.rounds ?? boards, boards) * PAIRS_PER_BOARD
  }
  return Math.min(content.rounds ?? pool, pool)
}

export function stepsTotal(content) {
  const total = perPlay(content)
  return playerOf(content) === 'match' ? total / PAIRS_PER_BOARD : total
}
