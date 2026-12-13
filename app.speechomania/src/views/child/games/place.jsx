import { useMemo } from 'react'
import { Art } from '@/components/child/art.jsx'
import { cx } from '@/utils/cx'
import { useChoice } from './parts.jsx'
import { shuffle, useRound } from './use-round.js'
import styles from './games.module.css'

const spotClass = (choice) => styles[`at-${choice.replace(/\s+/g, '-')}`]

export function PlaceGame(props) {
  const { step } = props
  const round = useRound(props)
  const [thing, spot] = step.art
  const order = useMemo(() => shuffle(step.choices), [step.choices])
  const tap = useChoice(round, styles.taken)
  const placed = tap.picked

  return (
    <div className={styles.stage}>
      <div className={styles.column}>
        <div className={styles.placeScene} data-spot={spot}>
          <Art name={spot} className={styles.placeSpot} />
          {order.map((choice) => (
            <button
              key={choice}
              type="button"
              className={cx(
                styles.target,
                spotClass(choice),
                tap.classFor(choice, choice === step.answer)
              )}
              onAnimationEnd={tap.stop}
              onClick={(event) => tap.pick(event, choice, choice === step.answer)}
            >
              {choice}
            </button>
          ))}
          <Art
            name={thing}
            className={cx(styles.thing, placed && spotClass(placed), placed && styles.placed)}
          />
        </div>
      </div>
    </div>
  )
}
