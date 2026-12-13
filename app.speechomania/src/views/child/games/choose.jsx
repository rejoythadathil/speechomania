import { ART, Art } from '@/components/child/art.jsx'
import { cx } from '@/utils/cx'
import { Picture, useChoice } from './parts.jsx'
import { useRound } from './use-round.js'
import styles from './games.module.css'

export function ChooseGame(props) {
  const { step, page, scale = false } = props
  const round = useRound(props)
  const tap = useChoice(round)
  const side = step.choices.indexOf(step.answer)

  return (
    <div className={styles.stage}>
      <div className={styles.column}>
        {scale ? (
          <img
            className={cx(
              styles.scale,
              tap.picked && (side === 0 ? styles.tipLeft : styles.tipRight)
            )}
            src={ART.scale}
            alt=""
            draggable="false"
          />
        ) : null}
        {!scale && step.show ? (
          <Picture step={{ art: [step.show] }} className={styles.small} />
        ) : null}
        <div
          className={cx(
            styles.versus,
            !scale && step.choices.length > 3 && styles.many,
            !scale && step.show && styles.shown
          )}
        >
          {step.choices.map((choice, index) => (
            <button
              key={choice}
              type="button"
              aria-label={scale ? `The ${choice}` : choice}
              className={cx(styles.versusCard, tap.classFor(choice, choice === step.answer))}
              onAnimationEnd={tap.stop}
              onClick={(event) => tap.pick(event, choice, choice === step.answer)}
            >
              <Art name={step.art[index]} className={styles.versusArt} />
              {!scale && page.labels === false ? null : <span>{choice}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export const CompareGame = (props) => <ChooseGame {...props} scale />
