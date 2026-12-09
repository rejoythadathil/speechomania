import { useEffect, useRef, useState } from 'react'
import { ART } from '@/components/child/art.jsx'
import { Picture } from './parts.jsx'
import styles from './games.module.css'

const TRIES = 2

export function SayGame({ page, step, voice, celebrate, onDone, onSettled }) {
  const { speak } = voice
  const [tries, setTries] = useState(0)
  const [said, setSaid] = useState(false)
  const closed = useRef(false)
  const shownAt = useRef(0)

  useEffect(() => {
    let active = true
    shownAt.current = performance.now()
    ;(async () => {
      if (page.intro) await speak(page.intro)
      if (active && !closed.current) speak(step)
    })()
    return () => {
      active = false
    }
  }, [page, speak, step])

  async function finish(correct, line, wrongs) {
    closed.current = true
    onSettled?.()
    const latency = Math.round(performance.now() - shownAt.current)
    if (line) await speak(line)
    setTimeout(() => onDone({ correct, wrongs, latency_ms: latency }), 500)
  }

  return (
    <div className={styles.stage}>
      <div className={styles.column}>
        <Picture step={step} />
        <p className={styles.sayWord}>{step.word}</p>
        <div className={styles.grownUp} aria-label="For the grown-up">
          <button
            type="button"
            className={said ? styles.saidIt : undefined}
            onClick={(event) => {
              if (closed.current) return
              setSaid(true)
              celebrate.cheer(event.currentTarget)
              finish(true, step.praise, tries)
            }}
          >
            <img src={ART['check-mark']} alt="" draggable="false" />
            Said it
          </button>
          <button
            type="button"
            onClick={() => {
              if (closed.current) return
              const next = tries + 1
              setTries(next)
              if (next >= TRIES) return finish(false, step.teach, next)
              speak(step)
            }}
          >
            <img src={ART['try-again']} alt="" draggable="false" />
            Try again
          </button>
        </div>
      </div>
    </div>
  )
}
