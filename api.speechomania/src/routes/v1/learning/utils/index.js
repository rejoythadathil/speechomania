import { PAIRS_PER_BOARD } from '../../lessons/constants/index.js'
import { perPlay } from '../../lessons/utils/index.js'
import {
  BADGE_SHARE,
  CHOICE_LENGTH,
  FRIENDS,
  MEDAL_SHARE,
  STARS_PER_FRIEND,
  WORD_PLAYERS
} from '../constants/index.js'

export function stepsTotal(content) {
  const total = perPlay(content)
  return content.player === 'match' ? total / PAIRS_PER_BOARD : total
}

export function starsFor(events) {
  const scored = events.filter((event) => event.step === 'check' || event.step === 'play')
  return scored.length ? scored.filter((event) => event.correct && !event.wrongs).length : 1
}

export const badgeStars = (maxStars) => Math.max(1, Math.ceil(maxStars * BADGE_SHARE))

export function maxStars(content) {
  if (!content.player || ['story', 'cards'].includes(content.player)) return 1
  return stepsTotal(content)
}

export const coverOf = (content) => {
  if (content.player === 'pick') return content.steps?.[0]?.choices ?? null
  if (content.player === 'cards') return content.steps?.[0]?.art?.slice(0, 2) ?? null
  return null
}

export const firstStep = (content, field) =>
  content.steps?.find((step) => step[field] !== undefined)?.[field] ?? null

export function bestBySlug(groups, slugOf) {
  const best = new Map()
  for (const group of groups) {
    const slug = slugOf.get(group.lesson_id)?.toLowerCase()
    const current = best.get(slug) ?? { times: 0, stars: null }
    best.set(slug, {
      times: current.times + group._count._all,
      stars: Math.max(current.stars ?? 0, group._max.stars ?? 0)
    })
  }
  return best
}

export function prizeOf(best, max) {
  if (best === null) return null
  const share = best / Math.max(max, 1)
  return share >= BADGE_SHARE ? 'trophy' : share >= MEDAL_SHARE ? 'medal' : 'star'
}

export function friendsFor(stars) {
  const count = Math.min(Math.floor(stars / STARS_PER_FRIEND), FRIENDS.length)
  return {
    earned: FRIENDS.slice(0, count),
    next: FRIENDS[count] ?? null,
    stars_to_next: count < FRIENDS.length ? (count + 1) * STARS_PER_FRIEND - stars : 0,
    total: FRIENDS.length
  }
}

export function newFriend(before, gained) {
  const had = friendsFor(before).earned.length
  const now = friendsFor(before + gained).earned
  return now.length > had ? now[now.length - 1] : null
}

export function rewardOf(stars, before, max) {
  const badge = badgeStars(max)
  return {
    new_best: before.times > 0 && stars > before.best,
    new_badge: stars >= badge && (before.times === 0 || before.best < badge)
  }
}

export function lockedAfter(content, assigned, best, slug) {
  const after = content.after
  if (!after || !assigned.includes(after)) return null
  if (slug && best.get(slug)?.times) return null
  return best.get(after)?.times ? null : after
}

export function quizResult(events) {
  const quiz = events.filter((event) => event.step === 'quiz')
  if (!quiz.length) return null
  return {
    right: quiz.filter((event) => event.correct && !event.wrongs).length,
    total: quiz.length
  }
}

export function shelfSlugs(assigned, show, played, cards) {
  const keep = {
    new: (slug) => !played.has(slug.toLowerCase()),
    played: (slug) => played.has(slug.toLowerCase()),
    cards: (slug) => cards.has(slug),
    games: (slug) => !cards.has(slug)
  }[show]
  return keep ? assigned.filter(keep) : assigned
}

export function levelsOf(games, order) {
  return order
    .map((level) => {
      const mine = games.filter((game) => game.level === level)
      return {
        level,
        total: mine.length,
        played: mine.filter((game) => game.best !== null).length
      }
    })
    .filter((row) => row.total)
}

const eventKey = (event) => [event.step, event.index, event.latency_ms, event.correct].join('|')

export function unseenEvents(saved, incoming) {
  const seen = new Set(saved.map(eventKey))
  return incoming.filter((event) => !seen.has(eventKey(event)))
}

export function answerOf(item) {
  if (WORD_PLAYERS.includes(item.player)) return item.step.word
  if (item.player === 'yesno') return item.step.answer ? 'yes' : 'no'
  return item.step.answer
}

export const isRight = (event, item) =>
  event.choice !== undefined && event.choice === String(answerOf(item)).slice(0, CHOICE_LENGTH)

export function firstAnswers(saved, incoming) {
  const seen = new Set(saved.map((event) => event.index))
  return incoming.filter((event) => !seen.has(event.index) && seen.add(event.index))
}
