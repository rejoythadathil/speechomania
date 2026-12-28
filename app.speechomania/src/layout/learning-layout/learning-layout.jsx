import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Outlet, useLocation, useNavigate, useParams } from 'react-router'
import { BreakSheet, GrownUpSheet, NudgeSheet, RestSheet } from '@/components/child/sheets.jsx'
import { useCelebrate } from '@/components/child/use-celebrate.js'
import { useScreenTime } from '@/components/child/use-screen-time.js'
import { useVoice } from '@/components/child/use-voice.js'
import { useResource } from '@/hooks/use-resource.js'
import { api } from '@/services/api.js'
import styles from './learning-layout.module.css'

const REDUCED = '(prefers-reduced-motion: reduce)'
const subscribe = (notify) => {
  const query = window.matchMedia(REDUCED)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}
const prefersReduced = () => window.matchMedia(REDUCED).matches

export function LearningLayout() {
  const { childId } = useParams()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const learner = useResource(`/learning/children/${childId}`)
  const [kept, setKept] = useState(null)
  if (learner.data && learner.data !== kept) setKept(learner.data)
  const data = learner.data ?? (kept?.id === childId && learner.error?.status !== 404 ? kept : null)
  const reduced = useSyncExternalStore(subscribe, prefersReduced)
  const [muted, setMuted] = useState(false)
  const [sheet, setSheet] = useState(null)
  const sensory = data?.sensory_settings ?? {}
  const motion = reduced ? 'off' : sensory.motion === 'normal' ? 'full' : 'gentle'
  const voice = useVoice({ sound: sensory.sound, muted })
  const celebrate = useCelebrate({ motion, sound: sensory.sound, muted })
  const { stop } = voice
  const time = useScreenTime(childId)
  const interrupted = time.resting || time.nudge
  const resting = time.resting && sheet !== 'grown-up'
  const nudging = time.nudge && !sheet && !resting
  const covered = Boolean(sheet) || resting || nudging

  useEffect(() => {
    if (interrupted) stop()
  }, [interrupted, stop])

  const { reset } = celebrate
  useEffect(() => {
    reset()
  }, [pathname, sheet, interrupted, reset])

  const closeSheet = useCallback(() => setSheet(null), [])
  const leave = useCallback(
    async (pin) => {
      await api(`/learning/children/${childId}/exit`, { method: 'POST', body: { pin } })
      stop()
      navigate(`/children/${childId}`)
    },
    [childId, navigate, stop]
  )

  const bar = useMemo(
    () => ({
      muted,
      onMute: () => setMuted((current) => !current),
      onBreak: () => {
        stop()
        setSheet('break')
      },
      onGrownUp: () => setSheet('grown-up')
    }),
    [muted, stop]
  )

  return (
    <div className={styles.root} data-motion={motion} data-colour={sensory.colour ?? 'normal'}>
      {data ? (
        <div className={styles.page} inert={covered}>
          <Outlet
            context={{
              learner: data,
              reloadLearner: learner.reload,
              voice,
              bar,
              motion,
              celebrate
            }}
          />
        </div>
      ) : (
        <div className={styles.state} role={learner.error ? 'alert' : 'status'}>
          {learner.error ? (
            <>
              <p>
                {learner.error.status === 404
                  ? 'This learner isn’t available.'
                  : learner.error.message}
              </p>
              {learner.error.status === 404 ? (
                <button type="button" className={styles.back} onClick={() => navigate('/children')}>
                  Back to my children
                </button>
              ) : (
                <button type="button" className={styles.back} onClick={learner.reload}>
                  Try again
                </button>
              )}
            </>
          ) : (
            <p>Getting ready…</p>
          )}
        </div>
      )}
      {sheet === 'break' && !resting ? <BreakSheet onClose={closeSheet} /> : null}
      {resting ? <RestSheet left={time.restLeft} onGrownUp={() => setSheet('grown-up')} /> : null}
      {nudging ? (
        <NudgeSheet
          onKeepPlaying={time.keepPlaying}
          onStop={() => {
            time.keepPlaying()
            setSheet('grown-up')
          }}
        />
      ) : null}
      {sheet === 'grown-up' ? (
        <GrownUpSheet
          name={data?.display_name}
          hasPin={data?.has_pin}
          onUnlock={leave}
          onClose={closeSheet}
        />
      ) : null}
    </div>
  )
}
