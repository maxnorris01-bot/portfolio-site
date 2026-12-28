import { Link } from 'react-router-dom'
import { HOME_ABOUT, HOME_ABOUT_RELOCATE, HOME_BUILT, HOME_INTRO, HOME_RELOCATE, HOME_TITLE, HOME_TOOLS } from '../content/home'
import './Home.css'

// Read in full here (as in App.tsx) so that with the flag off the build drops (re)Locate's card, sentence and picture address.
const about = import.meta.env.VITE_SHOW_RELOCATE === 'true' ? HOME_ABOUT_RELOCATE : HOME_ABOUT
const tools = import.meta.env.VITE_SHOW_RELOCATE === 'true' ? [HOME_RELOCATE, ...HOME_TOOLS] : HOME_TOOLS

export default function Home() {
  return (
    <main className="page home-page">
      <div className="page-container is-scaled">
        <h1 className="home-title">{HOME_TITLE}</h1>
        <div className="home-intro">
          <p>{HOME_INTRO}</p>
          <p>{about}</p>
        </div>
        <ul className="home-tools">
          {tools.map((t) => (
            <li key={t.id}>
              <Link to={t.to} className="home-tool">
                <span className="home-picture">
                  <img
                    className={t.image.fit ? `home-shot is-${t.image.fit}` : 'home-shot'}
                    src={t.image.src}
                    width={t.image.width}
                    height={t.image.height}
                    alt={t.image.alt}
                  />
                  {t.credit && <span className="home-tool-credit">{t.credit}</span>}
                </span>
                <div className="home-tool-body">
                  <h2 className="home-tool-name">{t.name}</h2>
                  <span className="home-tool-text">{t.text}</span>
                  <span className="home-tool-open">Open {t.name}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
        <dl className="home-built">
          {HOME_BUILT.map((b) => (
            <div key={b.term}>
              <dt>{b.term}</dt>
              <dd>{b.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </main>
  )
}
