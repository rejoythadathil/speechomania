import { ART } from '@/components/child/art.jsx'
import { cx } from '@/utils/cx'
import { Picture, useChoice } from './parts.jsx'
import { useRound } from './use-round.js'
import styles from './games.module.css'

const BUTTONS = [
  [true, 'thumbs-up', 'Yes'],
  [false, 'thumbs-down', 'No']
]

export function YesNoGame(props) {
  const { step } = props
  const round = useRound(props)
  const tap = useChoice(round)
  return (
    <div className={styles.stage}>
      <div className={styles.column}>
        <Picture step={step} />
        <div className={styles.thumbs}>
          {BUTTONS.map(([value, art, label]) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              className={cx(styles.thumb, tap.classFor(value, value === step.answer))}
              onAnimationEnd={tap.stop}
              onClick={(event) =>
                tap.pick(event, value, value === step.answer, value ? 'yes' : 'no')
              }
            >
              <img src={ART[art]} alt="" draggable="false" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
