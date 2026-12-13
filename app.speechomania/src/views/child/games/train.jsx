import { useMemo } from 'react'
import { ART } from '@/components/child/art.jsx'
import { cx } from '@/utils/cx'
import { Picture, useChoice } from './parts.jsx'
import { shuffle, useRound } from './use-round.js'
import styles from './games.module.css'

export function TrainGame(props) {
  const { step } = props
  const round = useRound(props)
  const wagons = useMemo(() => shuffle(step.choices), [step.choices])
  const tap = useChoice(round, styles.empty)
  const loaded = tap.picked
  const [before, after] = step.text.split('…')
  const word = loaded && !before.trim() ? `${loaded[0].toUpperCase()}${loaded.slice(1)}` : loaded

  return (
    <div className={styles.stage}>
      <div className={styles.column}>
        <Picture step={step} className={styles.small} />
        <p className={styles.sentence}>
          {before}
          <span className={cx(styles.gap, loaded && styles.filled)}>{word ?? ' '}</span>
          {after}
        </p>
        <div className={cx(styles.train, loaded && styles.leaving)}>
          <img className={styles.engine} src={ART.engine} alt="" draggable="false" />
          {wagons.map((choice) => (
            <button
              key={choice}
              type="button"
              className={cx(styles.wagon, tap.classFor(choice, choice === step.answer))}
              onAnimationEnd={tap.stop}
              onClick={(event) => tap.pick(event, choice, choice === step.answer)}
            >
              <img src={ART.wagon} alt="" draggable="false" />
              <span>{choice}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
