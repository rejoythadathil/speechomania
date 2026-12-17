import styles from './picture-panel.module.css'

export function PicturePanel({ picture, tone, title, text }) {
  return (
    <aside className={styles.panel} style={{ '--tone': tone }} aria-label="About Speechomania">
      <div className={styles.copy}>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      <img className={styles.picture} src={picture} alt="" draggable="false" />
    </aside>
  )
}
