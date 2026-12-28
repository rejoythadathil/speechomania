import { lessonPicture } from './art.jsx'
import styles from './child.module.css'

export function GameThumb({ player, slug }) {
  return (
    <span className={styles.thumb} aria-hidden="true">
      <img
        className={styles.thumbScene}
        src={lessonPicture(slug, player)}
        alt=""
        draggable="false"
        loading="lazy"
        decoding="async"
      />
    </span>
  )
}
