import { useMemo } from 'react'
import { ART, StepArt } from '@/components/child/art.jsx'
import { cx } from '@/utils/cx'
import { useChoice } from './parts.jsx'
import { shuffle, useRound } from './use-round.js'
import styles from './games.module.css'

export function BalloonsGame(props) {
  const { step, steps } = props
  const round = useRound(props)
  const options = useMemo(
    () =>
      shuffle([step, ...shuffle(steps.filter((other) => other.word !== step.word)).slice(0, 1)]),
    [step, steps]
  )
  const tap = useChoice(round, styles.popped)

  return (
    <div className={styles.stage}>
      <div className={styles.balloons}>
        {options.map((option, index) => (
          <button
            key={option.word}
            type="button"
            aria-label={option.word}
            className={cx(
              styles.balloon,
              styles[`float${index}`],
              tap.classFor(index, option === step)
            )}
            onAnimationEnd={tap.stop}
            onClick={(event) => tap.pick(event, index, option === step, option.word)}
          >
            <img
              className={styles.balloonBody}
              src={ART[tap.picked === index ? 'pop' : 'balloon']}
              alt=""
              draggable="false"
            />
            <StepArt step={option} className={styles.badge} artClassName={styles.badgeArt} />
          </button>
        ))}
      </div>
    </div>
  )
}
