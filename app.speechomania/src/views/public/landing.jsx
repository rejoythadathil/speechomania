import { Link } from 'react-router'
import centres from '@/assets/people/centres.webp'
import ctaHug from '@/assets/people/cta-hug.webp'
import families from '@/assets/people/families.webp'
import heroTogether from '@/assets/people/hero-together.webp'
import mentors from '@/assets/people/mentors.webp'
import { ART, GAME_SCENES } from '@/components/child/art.jsx'
import { SCENES } from '@/components/child/scenes.js'
import { NUDGE_EVERY, PLAY_LIMIT, REST } from '@/components/child/use-screen-time.js'
import { useResource } from '@/hooks/use-resource.js'
import { cx } from '@/utils/cx'
import { LEVELS } from '@/utils/levels'
import styles from './landing.module.css'
import { PublicFooter } from './public-footer.jsx'
import { PublicHeader } from './public-header.jsx'

const PLAYERS = [
  'shark',
  'balloons',
  'place',
  'compare',
  'bubbles',
  'train',
  'pick',
  'yesno'
].filter((player) => GAME_SCENES[player])
const MINUTES = 60000
const bare = (word) => word.toLowerCase().replace(/[^a-z’']/g, '')

function Sentence({ example }) {
  const keys = example.keys.map((key) => key.toLowerCase())
  return example.text.split(' ').map((word, index) => (
    <span key={index} className={cx(keys.includes(bare(word)) && styles.key)}>
      {index ? ' ' : ''}
      {word}
    </span>
  ))
}

function Flashcard({ example }) {
  const [thing, spot] = example.art
  const placed = example.layout !== 'row' && spot
  return (
    <div className={styles.flashcard}>
      {placed ? (
        <span className={styles.place}>
          <img className={styles.spot} src={ART[spot]} alt="" />
          <img
            className={cx(styles.thing, styles[`at-${example.layout.replace(/\s+/g, '-')}`])}
            src={ART[thing]}
            alt=""
          />
        </span>
      ) : (
        <span className={styles.row}>
          {example.art.map((name) =>
            ART[name] ? <img key={name} src={ART[name]} alt="" /> : null
          )}
        </span>
      )}
      <span className={styles.cardText}>
        <Sentence example={example} />
      </span>
    </div>
  )
}

function GameCard({ game }) {
  return (
    <Link
      className={styles.game}
      to="/login"
      aria-label={`${SCENES[game.player].tag}, ${game.skill}`}
    >
      <span className={styles.media}>
        <img src={GAME_SCENES[game.player]} alt="" loading="lazy" />
      </span>
      <span className={styles.gameBody}>
        <span className={styles.skill}>{game.skill}</span>
        <span className={styles.gameName}>{SCENES[game.player].tag}</span>
        {game.example ? <span className={styles.example}>“{game.example.text}”</span> : null}
      </span>
    </Link>
  )
}

export function LandingView() {
  const summary = useResource('/showcase')
  const games = useResource('/showcase/games', {
    players: PLAYERS.join(','),
    page_size: PLAYERS.length
  })
  const list = games.data?.items ?? []
  const card = list.find((game) => game.example?.layout !== 'row')?.example ?? list[0]?.example
  const more = summary.data && games.data ? summary.data.games - list.length : 0

  return (
    <div className={styles.page}>
      <PublicHeader />

      <main>
        <section className={styles.hero}>
          <div className={styles.wrap}>
            <div className={styles.feature} style={{ '--tone': '#f5ead4' }}>
              <div className={styles.featureCopy}>
                <span className={styles.label}>Play. Learn. Communicate.</span>
                <h1>Every little word is a big step.</h1>
                <p className={styles.sub}>
                  Short picture games that help your child understand and use new words. A few calm
                  minutes a day at home, with their therapist guiding each step.
                </p>
                <div className={styles.ctas}>
                  <a className={cx(styles.btn, styles.primary)} href="#games">
                    Discover the games
                  </a>
                  <a className={cx(styles.btn, styles.ghost)} href="#how">
                    How it works
                  </a>
                </div>
              </div>
              <img className={styles.featurePicture} src={heroTogether} alt="" />
            </div>
          </div>
        </section>

        <section className={styles.games} id="games" aria-busy={games.loading}>
          <div className={styles.wrap}>
            <div className={styles.grid}>
              {games.loading
                ? PLAYERS.map((player) => <span key={player} className={styles.ghostCard} />)
                : list.map((game) => <GameCard key={game.slug} game={game} />)}
            </div>
            {more > 0 ? (
              <p className={styles.more}>
                And {more} more {more === 1 ? 'lesson' : 'lessons'} inside.
              </p>
            ) : null}
          </div>
        </section>

        <section className={styles.section} id="how">
          <div className={styles.wrap}>
            <div className={styles.head}>
              <span className={styles.label}>How it works</span>
              <h2>Know what to teach. Know what comes next.</h2>
              <p className={styles.sub}>
                Three simple steps, for parents at home and therapists at the centre.
              </p>
            </div>
            <div className={styles.steps}>
              <article className={styles.step}>
                <div className={styles.vis}>
                  <span className={styles.levels}>
                    {LEVELS.map((level) => (
                      <span key={level.id} style={{ '--level': level.colour }}>
                        {level.name}
                      </span>
                    ))}
                  </span>
                </div>
                <div className={styles.stepBody}>
                  <span className={styles.label}>Step 1</span>
                  <h3>Lessons that fit your child</h3>
                  <p>
                    The therapist picks lessons for what your child can do now. Seven colour levels,
                    from Violet to Red, so every child starts in the right place.
                  </p>
                </div>
              </article>
              <article className={styles.step}>
                <div className={styles.vis}>{card ? <Flashcard example={card} /> : null}</div>
                <div className={styles.stepBody}>
                  <span className={styles.label}>Step 2</span>
                  <h3>Play at home, a few minutes a day</h3>
                  <p>
                    Picture cards read each word aloud. Then a game uses the same words. A wrong tap
                    gets gentle help and another try.
                  </p>
                </div>
              </article>
              <article className={styles.step}>
                <div className={styles.vis}>
                  <span className={styles.prizes}>
                    {['star', 'medal', 'trophy'].map((name) => (
                      <img key={name} src={ART[name]} alt={name} />
                    ))}
                  </span>
                </div>
                <div className={styles.stepBody}>
                  <span className={styles.label}>Step 3</span>
                  <h3>See how it went</h3>
                  <p>
                    Your child earns stars. The therapist sees every answer and sends you notes, and
                    the next lesson opens.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className={styles.section} id="made">
          <div className={styles.wrap}>
            <div className={styles.head}>
              <span className={styles.label}>Made for children</span>
              <h2>Calm, predictable and fun.</h2>
              <p className={styles.sub}>Designed with autistic children in mind.</p>
            </div>
            <div className={styles.points}>
              <article className={styles.point}>
                <h3>The same pattern every time</h3>
                <p>Cards first, then a game, so your child always knows what comes next.</p>
              </article>
              <article className={styles.point}>
                <h3>Gentle help</h3>
                <p>A wrong tap gets a hint and another try, never a telling-off.</p>
              </article>
              <article className={styles.point}>
                <h3>Breaks built in</h3>
                <p>
                  A check-in every {NUDGE_EVERY / MINUTES} minutes, and a {REST / MINUTES} minute
                  rest after {PLAY_LIMIT / MINUTES} minutes of play.
                </p>
              </article>
              <article className={styles.point}>
                <h3>Rewards they earn</h3>
                <p>A star for each first-try answer, then medals and trophies.</p>
              </article>
            </div>
            {summary.data ? (
              <div className={styles.friends}>
                <div>
                  <h3>A new animal friend every {summary.data.stars_per_friend} stars</h3>
                  <p>{summary.data.friends.length} friends to collect across every game.</p>
                </div>
                <div className={styles.friendRow}>
                  {summary.data.friends
                    .slice(0, 10)
                    .map((name, index) =>
                      ART[name] ? (
                        <img
                          key={name}
                          className={cx(index >= 5 && styles.rest)}
                          src={ART[name]}
                          alt={name}
                          title={name}
                        />
                      ) : null
                    )}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <section className={styles.section} id="who">
          <div className={styles.wrap}>
            <div className={styles.head}>
              <span className={styles.label}>Who it is for</span>
              <h2>For every hand that helps a child grow.</h2>
            </div>
            <div className={styles.roles}>
              <article className={styles.role}>
                <img className={styles.rolePicture} src={families} alt="" loading="lazy" />
                <h3>Parents and families</h3>
                <ul>
                  <li>Your child’s games open as soon as you sign in.</li>
                  <li>Play together at home, at your child’s own pace.</li>
                  <li>Read notes from your child’s therapist.</li>
                </ul>
              </article>
              <article className={styles.role}>
                <img className={styles.rolePicture} src={mentors} alt="" loading="lazy" />
                <h3>Therapists and teachers</h3>
                <ul>
                  <li>See every game a child plays: right answers, tries and time.</li>
                  <li>Write notes for the family or for your team.</li>
                  <li>Give assessments and suggest new lessons.</li>
                </ul>
              </article>
              <article className={styles.role}>
                <img className={styles.rolePicture} src={centres} alt="" loading="lazy" />
                <h3>Clinics and centres</h3>
                <ul>
                  <li>Enrol children and give each one a therapist.</li>
                  <li>Choose the lessons each child gets.</li>
                  <li>Build assessments and preview every game.</li>
                </ul>
              </article>
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.wrap}>
            <div className={cx(styles.feature, styles.cta)} style={{ '--tone': '#eedab7' }}>
              <div className={styles.featureCopy}>
                <h2>Bring Speechomania to your child or centre.</h2>
                <p>
                  Play our free games, no account needed. Families get a full account from their
                  centre.
                </p>
                <div className={styles.ctas}>
                  <Link className={cx(styles.btn, styles.primary)} to="/try">
                    Try for free
                  </Link>
                  <Link className={cx(styles.btn, styles.ghost)} to="/login">
                    Sign in
                  </Link>
                </div>
              </div>
              <img className={styles.featurePicture} src={ctaHug} alt="" loading="lazy" />
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  )
}
