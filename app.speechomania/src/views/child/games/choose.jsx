import { useState } from 'react'
import { Art } from '@/components/child/art.jsx'
import { cx } from '@/utils/cx'
import { Picture, useShake } from './parts.jsx'
import { useRound } from './use-round.js'
import styles from './games.module.css'

export function ChooseGame(props) {
  const { step, page } = props
  const round = useRound(props)
  const [picked, setPicked] = useState(null)
  const { shaking, shake, stop } = useShake()

  return (
    <div className={styles.stage}>
      <div className={styles.column}>
        {step.show ? <Picture step={{ art: [step.show] }} className={styles.small} /> : null}
        <div
          className={cx(
            styles.versus,
            step.choices.length > 3 && styles.many,
            step.show && styles.shown
          )}
        >
          {step.choices.map((choice, index) => (
            <button
              key={choice}
              type="button"
              aria-label={choice}
              className={cx(
                styles.versusCard,
                picked === choice && styles.right,
                shaking === choice && styles.shake,
                round.hint && round.open && choice === step.answer && styles.hint
              )}
              onAnimationEnd={stop}
              onClick={(event) => {
                if (!round.open) return
                if (choice !== step.answer) {
                  shake(choice)
                  return round.wrong(choice)
                }
                setPicked(choice)
                round.right(event.currentTarget, choice)
              }}
            >
              <Art name={step.art[index]} className={styles.versusArt} />
              {page.labels === false ? null : <span>{choice}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
