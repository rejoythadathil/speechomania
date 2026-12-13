import { ACTION_ART, ART } from '@/components/child/art.jsx'
import { cx } from '@/utils/cx'
import { useChoice } from './parts.jsx'
import { useRound } from './use-round.js'
import styles from './games.module.css'

const NAMES = { swimmer: 'big boy' }

export function PickGame(props) {
  const { page, step, contrast } = props
  const round = useRound(props)
  const tap = useChoice(round)
  const other = step.choices.find((id) => id !== step.answer)
  const order = page.side === 'left' ? [step.answer, other] : [other, step.answer]
  const revealed = round.phase !== 'asking'

  return (
    <div className={styles.stage}>
      <div className={styles.pair}>
        {order.map((id) => (
          <button
            key={id}
            type="button"
            aria-label={`The ${id}`}
            className={cx(styles.animal, tap.classFor(id, id === step.answer))}
            onAnimationEnd={tap.stop}
            onClick={(event) => tap.pick(event, id, id === step.answer)}
          >
            <img src={ART[id]} alt="" draggable="false" />
            <span className={styles.animalName}>{NAMES[id] ?? id}</span>
            {revealed && id === step.actor ? (
              <img
                className={styles.prop}
                src={ART[ACTION_ART[step.act]]}
                alt=""
                draggable="false"
              />
            ) : null}
            {revealed && id === step.answer ? (
              <span className={styles.tag}>{contrast ?? 'Yes'}</span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  )
}
