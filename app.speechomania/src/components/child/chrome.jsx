import { cx } from '@/utils/cx'
import { BackIcon, BreakIcon, GrownUpIcon, MuteIcon, SayAgainIcon } from './child-icons.jsx'
import styles from './child.module.css'

export function TopBar({ centre, onBack, onGrownUp, onBreak, muted, onMute }) {
  return (
    <header className={cx(styles.chrome, styles.top)}>
      {onBack ? (
        <button type="button" className={styles.pill} onClick={onBack} aria-label="Back">
          <BackIcon size={30} />
          <span className={styles.label}>Back</span>
        </button>
      ) : null}
      <button type="button" className={styles.pill} onClick={onGrownUp} aria-label="Parent">
        <GrownUpIcon size={34} />
        <span className={styles.label}>Parent</span>
      </button>
      <div className={styles.spacer} />
      {centre ? <div className={styles.centre}>{centre}</div> : null}
      <div className={styles.spacer} />
      <button
        type="button"
        className={styles.round}
        onClick={onMute}
        aria-pressed={muted}
        aria-label={muted ? 'Sound is off' : 'Sound is on'}
      >
        {muted ? <MuteIcon size={34} /> : <SayAgainIcon size={34} />}
      </button>
      <button type="button" className={styles.pill} onClick={onBreak} aria-label="Break">
        <BreakIcon size={30} />
        <span className={styles.label}>Break</span>
      </button>
    </header>
  )
}

export function BottomBar({ onSayAgain, onBack, backLabel = 'Previous card', next }) {
  return (
    <footer className={cx(styles.chrome, styles.bottom)}>
      {onSayAgain ? (
        <button
          type="button"
          className={styles.pill}
          onClick={onSayAgain}
          aria-label="Say it again"
        >
          <SayAgainIcon size={34} />
          <span className={styles.label}>Say it again</span>
        </button>
      ) : (
        <span />
      )}
      <span className={styles.spacer} />
      {onBack ? (
        <button type="button" className={styles.pill} onClick={onBack} aria-label={backLabel}>
          <BackIcon size={34} />
          <span className={styles.label}>Previous</span>
        </button>
      ) : null}
      {next}
    </footer>
  )
}
