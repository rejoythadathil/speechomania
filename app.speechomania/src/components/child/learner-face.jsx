import { cx } from '@/utils/cx'
import styles from './learner-face.module.css'

export function LearnerFace({ learner, className }) {
  return learner.photo_url ? (
    <img className={cx(styles.face, className)} src={learner.photo_url} alt="" draggable="false" />
  ) : (
    <span className={cx(styles.face, styles.letter, className)} aria-hidden="true">
      {learner.display_name.trim().charAt(0).toUpperCase()}
    </span>
  )
}
