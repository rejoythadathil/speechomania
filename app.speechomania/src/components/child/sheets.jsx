import { useEffect, useRef, useState } from 'react'
import { useSubmit } from '@/hooks/use-submit.js'
import { cx } from '@/utils/cx'
import { NextIcon } from './child-icons.jsx'
import styles from './child.module.css'

function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const close = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onClose])
  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="child-sheet-title"
    >
      <div className={cx(styles.card, styles.sheet)}>
        <h2 id="child-sheet-title">{title}</h2>
        {children}
      </div>
    </div>
  )
}

export function BreakSheet({ onClose }) {
  return (
    <Sheet title="Break time" onClose={onClose}>
      <div className={styles.breath} aria-hidden="true">
        <span className={styles.orb} />
        <b className={styles.breathWord} />
      </div>
      <p>Follow the circle. Big when you breathe in, small when you breathe out.</p>
      <button type="button" className={styles.go} onClick={onClose} autoFocus>
        I’m ready
        <NextIcon size={26} />
      </button>
    </Sheet>
  )
}

export function NudgeSheet({ onKeepPlaying, onStop }) {
  return (
    <Sheet title="Time for a rest?" onClose={onKeepPlaying}>
      <p>You have played for a while. Rest your eyes, or play a little more.</p>
      <span className={styles.sheetActions}>
        <button type="button" className={styles.pill} onClick={onStop}>
          Stop for now
        </button>
        <button type="button" className={styles.go} onClick={onKeepPlaying} autoFocus>
          Keep playing
          <NextIcon size={26} />
        </button>
      </span>
    </Sheet>
  )
}

const clock = (ms) => {
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function RestSheet({ left, onGrownUp }) {
  return (
    <Sheet title="Rest time" onClose={() => null}>
      <div className={styles.breath} aria-hidden="true">
        <span className={styles.orb} />
        <b className={styles.breathWord} />
      </div>
      <p>You played for an hour. Let’s rest our eyes and move our body.</p>
      <p className={styles.restClock} role="timer" aria-live="off">
        Back in {clock(left)}
      </p>
      <button type="button" className={styles.pill} onClick={onGrownUp} autoFocus>
        Parent
      </button>
    </Sheet>
  )
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫']

function PinPad({ onUnlock }) {
  const [pin, setPin] = useState('')
  const unlock = useSubmit(async (next) => {
    try {
      await onUnlock(next)
    } catch (caught) {
      setPin('')
      throw caught
    }
  })

  function press(key) {
    if (unlock.pending || !key) return
    if (key === '⌫') return setPin((value) => value.slice(0, -1))
    const next = `${pin}${key}`.slice(0, 4)
    setPin(next)
    unlock.setError(null)
    if (next.length < 4) return
    unlock.run(next)
  }

  return (
    <>
      <p>Type your 4-digit PIN.</p>
      <div className={styles.pinDots} aria-label={`${pin.length} of 4 digits`}>
        {[0, 1, 2, 3].map((index) => (
          <span key={index} className={cx(styles.pinDot, index < pin.length && styles.pinDotOn)} />
        ))}
      </div>
      <div className={styles.pinPad}>
        {DIGITS.map((key, index) =>
          key ? (
            <button
              key={key}
              type="button"
              className={styles.digit}
              onClick={() => press(key)}
              aria-label={key === '⌫' ? 'Delete' : key}
            >
              {key}
            </button>
          ) : (
            <span key={`gap-${index}`} />
          )
        )}
      </div>
      <span className={styles.error} role="alert">
        {unlock.error?.message}
      </span>
    </>
  )
}

function HoldButton({ onUnlock }) {
  const [holding, setHolding] = useState(false)
  const [error, setError] = useState(null)
  const timer = useRef(null)
  const start = () => {
    setHolding(true)
    setError(null)
    timer.current = setTimeout(async () => {
      try {
        await onUnlock(null)
      } catch (caught) {
        setHolding(false)
        setError(caught.message)
      }
    }, 2000)
  }
  const cancel = () => {
    setHolding(false)
    clearTimeout(timer.current)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <>
      <p>Parent: press and hold the button.</p>
      <button
        type="button"
        className={cx(styles.go, styles.hold, holding && styles.holding)}
        onPointerDown={start}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && !holding && start()}
        onKeyUp={cancel}
      >
        <span className={styles.holdFill} />
        Hold to open
      </button>
      <span className={styles.error} role="alert">
        {error}
      </span>
    </>
  )
}

export function LeaveGameSheet({ onStay, onLeave }) {
  return (
    <Sheet title="Leave this game?" onClose={onStay}>
      <p>You can play it again later.</p>
      <span className={styles.sheetActions}>
        <button type="button" className={styles.pill} onClick={onLeave}>
          Go to my games
        </button>
        <button type="button" className={styles.go} onClick={onStay} autoFocus>
          Keep playing
          <NextIcon size={26} />
        </button>
      </span>
    </Sheet>
  )
}

export function GrownUpSheet({ name, hasPin, onUnlock, onClose }) {
  return (
    <Sheet title="Open the Parent area?" onClose={onClose}>
      <p>
        It shows {name ? `${name}’s` : 'your child’s'} lessons, notes and settings. You can come
        back to the games any time.
      </p>
      {hasPin ? <PinPad onUnlock={onUnlock} /> : <HoldButton onUnlock={onUnlock} />}
      <button type="button" className={styles.pill} onClick={onClose} autoFocus>
        Keep learning
      </button>
    </Sheet>
  )
}
