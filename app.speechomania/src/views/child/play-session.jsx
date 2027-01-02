import { useCallback, useEffect, useRef, useState } from 'react'
import { ART } from '@/components/child/art.jsx'
import { NextIcon } from '@/components/child/child-icons.jsx'
import { BottomBar, TopBar } from '@/components/child/chrome.jsx'
import { LeaveGameSheet } from '@/components/child/sheets.jsx'
import { ReadAlong } from '@/components/child/read-along.jsx'
import { audioUrls, preloadAudio } from '@/components/child/use-voice.js'
import { sceneFor } from '@/components/child/scenes.js'
import { Scenery } from '@/components/child/scenery.jsx'
import child from '@/components/child/child.module.css'
import { cx } from '@/utils/cx'
import { GAMES, shuffle } from './games/index.js'
import { sample, tallyOf } from './games/use-round.js'
import styles from './lesson-player.module.css'
import { RewardReveal } from './reward-reveal.jsx'
import { checkpointOf, restoreLesson } from './checkpoint.js'
import { inSets, upcoming } from './sets.js'

const PAIRS_PER_BOARD = 3

export const LINES = {
  intro: null,
  quiz: { text: 'Now, show me.' },
  retry: { text: 'Let’s look again.' },
  skip: { text: 'Let’s try another.' },
  yes: { text: 'Yes!' },
  outro: { text: 'You did it!' },
  reward: { text: 'You earned a trophy!' },
  medal: { text: 'You earned a medal!' },
  sticker: { text: 'You earned a star! Let’s play again.' },
  rest: { text: 'Well done! Take a little rest.' }
}

export function prizeOf(got, total) {
  if (!total) return { art: 'trophy', title: 'You did it!', line: 'reward', big: true }
  const share = got / total
  if (share >= 0.9) return { art: 'trophy', title: 'Super star!', line: 'reward', big: true }
  if (share >= 0.6) return { art: 'medal', title: 'Well done!', line: 'medal', big: false }
  return { art: 'star', title: 'Good try!', line: 'sticker', big: false }
}

function balancedSides(count) {
  for (;;) {
    const sides = shuffle(
      Array.from({ length: count }, (_, index) => (index % 2 ? 'left' : 'right'))
    )
    if (
      !sides.some(
        (side, index) => index >= 2 && sides[index - 1] === side && sides[index - 2] === side
      )
    )
      return sides
  }
}

function quizPages(content, check) {
  const player = content.player ?? 'story'
  if (!check || ['story', 'cards'].includes(player)) return []
  const order = shuffle(content.steps.map((_, index) => index))
  if (player === 'match') {
    const group = order.slice(0, PAIRS_PER_BOARD)
    return group.length === PAIRS_PER_BOARD ? [{ step: 'quiz', index: group[0], group }] : []
  }
  const picked = order.slice(0, check.questions)
  const sides = balancedSides(picked.length)
  return picked.map((index, position) => ({ step: 'quiz', index, side: sides[position] }))
}

export function lessonPages(content, lines, { cards = [], check = null } = {}, order) {
  const player = content.player ?? 'story'
  const indexes = content.steps.map((_, index) => index)
  const data = (index) => ({
    step_data: content.steps[index],
    steps: content.steps,
    contrast: content.contrast,
    labels: content.labels,
    lines
  })
  const cardIndexes = order
    ? order.filter((page) => page.step === 'card').map((page) => page.index)
    : sample(
        cards.map((_, i) => i),
        content.rounds,
        true
      )
  const learning = cardIndexes.map((index) => ({
    step: 'card',
    index,
    player: 'card',
    step_data: cards[index],
    steps: [],
    lines
  }))
  if (order) return restoreLesson(order, inSets(learning), player, data, lines.intro)
  let pages
  if (player === 'cards') {
    pages = []
  } else if (player === 'story') {
    pages = indexes.map((index) => ({ step: 'story', index }))
  } else if (player === 'pick') {
    const round = (step) => {
      const order = sample(indexes, content.rounds)
      const sides = balancedSides(order.length)
      return order.map((index, position) => ({ step, index, side: sides[position] }))
    }
    pages = round('play')
  } else if (player === 'match') {
    const order = shuffle(indexes)
    const boards = Math.floor(order.length / PAIRS_PER_BOARD)
    pages = Array.from({ length: Math.min(content.rounds ?? boards, boards) }, (_, board) => {
      const group = order.slice(board * PAIRS_PER_BOARD, (board + 1) * PAIRS_PER_BOARD)
      return { step: 'play', index: group[0], group }
    })
  } else {
    pages = sample(indexes, content.rounds, content.ordered).map((index) => ({
      step: 'play',
      index
    }))
  }
  if (pages.length && lines.intro) pages[0] = { ...pages[0], intro: lines.intro }
  const playing = [...inSets(pages), ...quizPages(content, check)].map((page) =>
    page.step === 'break' ? page : { ...page, player, ...data(page.index) }
  )
  return [...inSets(learning), ...playing]
}

const kindOf = (page) => (['card', 'quiz', 'break'].includes(page.step) ? page.step : 'game')
const answered = (pages) => pages.filter((page) => page.step !== 'break').length

export function assessmentPages(items, settings, saved) {
  const order = items.map((_, index) => index)
  return (saved?.map((page) => page.index) ?? (settings.shuffle ? shuffle(order) : order)).map(
    (index, i) => {
      const item = items[index]
      return {
        step: 'assess',
        index,
        player: item.player,
        side: saved?.[i].side ?? (Math.random() < 0.5 ? 'left' : 'right'),
        tries: settings.tries,
        hints: settings.hints,
        step_data: item.step,
        steps: [item.step, ...(item.context ?? [])],
        contrast: item.contrast,
        labels: item.labels,
        lines: { ...LINES, ...item.lines }
      }
    }
  )
}

function Progress({ pages: all, at: position, answers }) {
  const current = all[position]
  const kind = kindOf(current)
  const sameSet = (page) => kindOf(page) === kind && page.set === current.set
  const pages = all.filter(sameSet)
  const at = all.slice(0, position).filter(sameSet).length
  const before = all.filter(
    (page, index) => kindOf(page) === kind && !sameSet(page) && index < position
  )
  const results = answers.filter((answer) => kindOf(answer) === kind).slice(before.length)
  const cards = kind === 'card'
  return (
    <ol
      className={cx(styles.progress, cards && styles.dots)}
      aria-label={`${cards ? 'Card' : 'Round'} ${at + 1} of ${pages.length}${current.sets > 1 ? `, set ${current.set} of ${current.sets}` : ''}`}
    >
      {pages.map((page, index) => {
        const result = results[index]
        return (
          <li
            key={index}
            className={cx(
              index < at && !result?.skipped && styles.done,
              index < at &&
                result &&
                !result.skipped &&
                (!result.correct || result.wrongs) &&
                styles.missed,
              index === at && styles.now,
              page.step === 'check' && styles.check
            )}
          >
            {cards ? null : <img src={ART.star} alt="" draggable="false" />}
          </li>
        )
      })}
    </ol>
  )
}

function SetBreak({ page, lines, voice, celebrate, onNext }) {
  const star = useRef(null)
  const { speak } = voice
  useEffect(() => {
    celebrate.finale(star.current, false)
    if (lines.rest) speak(lines.rest)
  }, [celebrate, lines.rest, speak])
  return (
    <section className={cx(child.card, styles.panel)}>
      <img ref={star} className={styles.setStar} src={ART.medal} alt="" draggable="false" />
      <h1>
        Set {page.set} of {page.sets} done!
      </h1>
      <p className={styles.setRest}>Take a little rest.</p>
      <button type="button" className={child.go} onClick={onNext} autoFocus>
        Keep going
        <NextIcon size={28} />
      </button>
    </section>
  )
}

export function PlaySession({
  title,
  kicker,
  cover,
  lines,
  plan,
  start,
  send,
  summarise,
  onLeave,
  leaveLabel,
  voice,
  bar,
  celebrate
}) {
  const [pages, setPages] = useState(null)
  const [at, setAt] = useState(0)
  const [waiting, setWaiting] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [starting, setStarting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [settled, setSettled] = useState(-1)
  const opening = useRef(false)
  const answers = useRef([])
  const scored = useRef(new Set())
  const live = useRef({ at: 0, pages: null })
  const finishing = useRef(false)
  const { speak, stop } = voice

  useEffect(() => {
    live.current = { at, pages }
  }, [at, pages])
  useEffect(() => {
    if (pages) preloadAudio(audioUrls(upcoming(pages, at)))
  }, [at, pages])
  useEffect(
    () => () => {
      live.current = { at: -1, pages: null }
    },
    []
  )

  const gone = () => live.current.at === -1

  function leave() {
    stop()
    onLeave()
  }

  async function open() {
    if (opening.current) return
    opening.current = true
    setStarting(true)
    setError(null)
    celebrate.reset()
    try {
      const checkpoint = await start()
      const restored = plan(checkpoint?.order)
      answers.current = checkpoint?.answers ?? []
      scored.current = new Set(checkpoint?.scored)
      finishing.current = false
      setResult(null)
      setWaiting(false)
      setSettled(-1)
      setAt(checkpoint?.at ?? 0)
      setPages(restored)
    } catch (caught) {
      setError(caught.message)
      return
    } finally {
      opening.current = false
      setStarting(false)
    }
  }

  const finish = useCallback(
    async (total) => {
      if (finishing.current) return
      finishing.current = true
      setSaving(true)
      setWaiting(false)
      const saved = await send({ events: [], steps_completed: total, completed: true })
      if (gone()) return
      const summary = summarise(saved, answers.current)
      const prize = prizeOf(summary.got, summary.total)
      setResult({ ...summary, prize, unsaved: saved === false, pending: saved?.pending })
      setSaving(false)
      setPages(null)
      if (lines.outro) await speak(lines.outro)
      const reward = lines[prize.line] ?? lines.reward
      if (reward && !gone()) speak(reward)
    },
    [lines, send, speak, summarise]
  )

  const record = useCallback(
    (outcome) => {
      const page = pages[at]
      if (scored.current.has(at)) return
      scored.current.add(at)
      const event = { step: page.step, index: page.index, ...outcome }
      answers.current = [...answers.current, event]
      send(
        { events: [event], steps_completed: answers.current.length },
        checkpointOf(pages, at, answers.current, scored.current)
      )
    },
    [at, pages, send]
  )

  const done = useCallback(
    (outcome) => {
      if (live.current.pages !== pages || live.current.at !== at) return
      const page = pages[at]
      if (page.step === 'card') return setWaiting(true)
      record(outcome)
      if (page.step === 'story') return setWaiting(true)
      if (at + 1 < pages.length) return setAt(at + 1)
      finish(answered(pages))
    },
    [at, finish, pages, record]
  )

  function next() {
    stop()
    setWaiting(false)
    if (at + 1 < pages.length) {
      if (pages[at].step === 'card')
        send(
          { events: [], steps_completed: answers.current.length },
          checkpointOf(pages, at, answers.current, scored.current)
        )
      return setAt(at + 1)
    }
    finish(answered(pages))
  }

  function skip() {
    if (finishing.current || settled === at) return
    record({ correct: false, wrongs: 0, skipped: true, latency_ms: 0 })
    next()
  }

  function back() {
    stop()
    setWaiting(false)
    setSettled(-1)
    setAt(at - 1)
  }

  const page = pages?.[at]
  const step = page?.step_data ?? null
  const scene = sceneFor(page?.player ?? cover.player)
  const resting = page?.step === 'break'
  const Game = page && !resting ? (GAMES[page.player] ?? GAMES.story) : null

  return (
    <div className={styles.root} style={{ background: scene.background }}>
      <Scenery player={page?.player ?? cover.player} />
      {resting ? (
        <SetBreak
          key={at}
          page={page}
          lines={lines}
          voice={voice}
          celebrate={celebrate}
          onNext={next}
        />
      ) : null}
      {Game ? (
        <Game
          key={at}
          page={page}
          step={step}
          steps={page.steps}
          contrast={page.contrast}
          lines={page.lines}
          voice={voice}
          celebrate={celebrate}
          tally={tallyOf(answers.current)}
          onDone={done}
          onSettled={() => setSettled(at)}
        />
      ) : null}
      <TopBar
        {...bar}
        onBack={() => {
          celebrate.reset()
          if (pages && !result) setLeaving(true)
          else leave()
        }}
        centre={
          page && !resting ? <Progress pages={pages} at={at} answers={answers.current} /> : null
        }
      />

      {page && page.step !== 'card' && !['train', 'say'].includes(page.player) && !resting ? (
        <section className={cx(child.card, child.caption)} aria-live="polite">
          <span className={child.kicker}>
            {page.step === 'learn'
              ? 'Learn'
              : page.step === 'check'
                ? 'Show me'
                : page.step === 'quiz'
                  ? 'Quick check'
                  : kicker}
          </span>
          <ReadAlong
            text={voice.text || (page.group ? (page.lines.quiz?.text ?? '') : step.text)}
            wordIndex={voice.wordIndex}
            contrast={page.contrast}
          />
        </section>
      ) : null}

      {!page && !result ? (
        <section className={styles.cover}>
          <div className={styles.hero} aria-hidden="true">
            {cover.scene ? (
              <img className={styles.heroScene} src={cover.scene} alt="" draggable="false" />
            ) : (
              cover.art.map((name) => <img key={name} src={ART[name]} alt="" draggable="false" />)
            )}
          </div>
          <div className={cx(child.card, styles.intro)}>
            <h1>{title}</h1>
            {cover.intro ? <p>{cover.intro}</p> : null}
            <ol className={styles.how} aria-label="How to play">
              {cover.how.map(([name, label]) => (
                <li key={label}>
                  <img src={ART[name]} alt="" draggable="false" />
                  {label}
                </li>
              ))}
            </ol>
            {error ? (
              <p className={child.error} role="alert">
                {error}
              </p>
            ) : null}
            <button type="button" className={child.go} onClick={open} disabled={starting} autoFocus>
              Play
              <NextIcon size={28} />
            </button>
          </div>
        </section>
      ) : null}

      {result ? (
        <section className={cx(child.card, styles.panel)}>
          <RewardReveal result={result} player={cover.player} celebrate={celebrate} />
          {result.check ? (
            <p className={styles.check}>
              Quick check: {result.check.right} of {result.check.total}
            </p>
          ) : null}
          {result.pending ? (
            <p role="status">
              Saved on this device. We’ll try to sync when you reconnect or reopen the app.
            </p>
          ) : null}
          {result.unsaved ? (
            <p className={child.error} role="alert">
              This play was not saved. Check the internet, then play again.
            </p>
          ) : null}
          {error ? (
            <p className={child.error} role="alert">
              {error}
            </p>
          ) : null}
          <span className={styles.actions}>
            <button type="button" className={child.pill} onClick={leave}>
              {leaveLabel}
            </button>
            {result.again === false ? null : (
              <button
                type="button"
                className={child.go}
                onClick={open}
                disabled={starting}
                autoFocus
              >
                Play again
                <NextIcon size={28} />
              </button>
            )}
          </span>
        </section>
      ) : null}

      <BottomBar
        onSayAgain={page && !resting ? voice.replay : null}
        onBack={
          !saving && ['card', 'play'].includes(page?.step) && pages[at - 1]?.step === page.step
            ? back
            : null
        }
        backLabel={page?.step === 'play' ? 'Previous round' : 'Previous card'}
        next={
          saving ? null : page?.step === 'play' && settled !== at ? (
            <button type="button" className={child.pill} onClick={skip} aria-label="Skip this one">
              <span className={child.label}>Skip</span>
              <NextIcon size={34} />
            </button>
          ) : page?.step === 'story' || page?.step === 'card' ? (
            <button
              type="button"
              className={cx(child.go, !waiting && child.hidden)}
              onClick={next}
              disabled={!waiting}
              aria-hidden={!waiting}
            >
              Next
              <NextIcon size={28} />
            </button>
          ) : null
        }
      />
      {leaving ? (
        <LeaveGameSheet
          onStay={() => setLeaving(false)}
          onLeave={() => {
            setLeaving(false)
            leave()
          }}
        />
      ) : null}
    </div>
  )
}
