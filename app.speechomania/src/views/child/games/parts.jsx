import { useMemo, useState } from 'react'
import { StepArt } from '@/components/child/art.jsx'
import { cx } from '@/utils/cx'
import { shuffle } from './use-round.js'
import styles from './games.module.css'

export function Picture({ step, className }) {
  return (
    <StepArt
      step={step}
      className={cx(styles.picture, className)}
      artClassName={styles.pictureArt}
    />
  )
}

export function useShake() {
  const [shaking, setShaking] = useState(null)
  return { shaking, shake: setShaking, stop: () => setShaking(null) }
}

export function useChoice(round, rightClass = styles.right) {
  const [picked, setPicked] = useState(null)
  const { shaking, shake, stop } = useShake()
  return {
    picked,
    stop,
    classFor: (id, isAnswer) =>
      cx(
        picked === id && rightClass,
        shaking === id && styles.shake,
        round.hint && round.open && isAnswer && styles.hint
      ),
    pick(event, id, isAnswer, spoken = id) {
      if (!round.open) return
      if (!isAnswer) {
        shake(id)
        return round.wrong(spoken)
      }
      setPicked(id)
      round.right(event.currentTarget, spoken)
    }
  }
}

export function WordChoices({ choices, answer, round, className, label = (choice) => choice }) {
  const order = useMemo(() => shuffle(choices), [choices])
  const tap = useChoice(round)
  return (
    <div className={cx(styles.choices, className)}>
      {order.map((choice) => (
        <button
          key={choice}
          type="button"
          className={cx(styles.chip, tap.classFor(choice, choice === answer))}
          disabled={!round.open && tap.picked !== choice}
          onAnimationEnd={tap.stop}
          onClick={(event) => tap.pick(event, choice, choice === answer)}
        >
          {label(choice)}
        </button>
      ))}
    </div>
  )
}
