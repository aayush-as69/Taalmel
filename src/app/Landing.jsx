import Language from '../Language.jsx'
import { msg } from '../locale.js'
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  CircleCheck,
  Database,
  Github,
  Menu,
  Play,
  X,
} from 'lucide-react'
import { getRun, selectFrame, swapOrder } from '../engine/index.js'
import { actionAt } from '../lessons/ticket.js'
import { Buyer } from '../components/Art.jsx'
import { Brand, ThemeToggle } from '../components/Shared.jsx'
import { HeroArt, ResultArt } from '../components/LandingArt.jsx'
import Experiment from '../components/Experiment.jsx'

const sections = ['how-it-works', 'experiment']

function Navigation() {
  const [expanded, setExpanded] = useState(false)
  const [active, setActive] = useState('')
  const header = useRef(null)
  const trigger = useRef(null)
  useLayoutEffect(() => {
    // The recording loads asynchronously, after the browser's first anchor jump.
    const id = location.hash.slice(1)
    if (sections.includes(id)) document.getElementById(id).scrollIntoView()
    const targets = sections.map((name) => document.getElementById(name))
    const update = () => {
      const section = targets.findLast(
        (el) => el.getBoundingClientRect().top <= header.current.offsetHeight + 85,
      )
      const bottom = Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight
      setActive(bottom && scrollY > 0 ? 'experiment' : section?.id || '')
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  useEffect(() => {
    if (!expanded) return
    const outside = (event) => {
      if (!header.current.contains(event.target)) setExpanded(false)
    }
    const escape = (event) => {
      if (event.key === 'Escape') {
        setExpanded(false)
        trigger.current.focus()
      }
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [expanded])
  return (
    <header
      ref={header}
      className="home-header"
      onClick={(e) => {
        if (e.target.closest('a')) setExpanded(false)
      }}
    >
      <div className="home-width">
        <Brand home />
        <div className="nav-tools">
          <ThemeToggle />
          <button
            ref={trigger}
            aria-expanded={expanded}
            aria-controls="home-nav"
            aria-label={expanded ? msg('Close menu') : msg('Open menu')}
            className="icon menu-toggle"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <X /> : <Menu />}
          </button>
        </div>
        <nav id="home-nav" aria-label={msg('Main')} className={expanded ? 'expanded' : ''}>
          <Language />
          <a href="#how-it-works" aria-current={active === 'how-it-works' ? 'location' : undefined}>
            {msg('How it works')}
          </a>
          <a href="#experiment" aria-current={active === 'experiment' ? 'location' : undefined}>
            {msg('Experiment')}
          </a>
          <a
            href="https://github.com/aayush-as69/Taalmel"
            target="_blank"
            rel="noreferrer"
            className="repo"
          >
            <Github /> {msg('GitHub')} <ArrowUpRight />
          </a>
        </nav>
      </div>
    </header>
  )
}

function Welcome({ openLab }) {
  return (
    <section className="welcome" id="welcome" aria-labelledby="landing-title" tabIndex={-1}>
      <div className="home-width">
        <div className="pitch">
          <span className="kicker">
            <Database /> {msg('PostgreSQL concurrency lab')}
          </span>
          <h1 id="landing-title">
            {msg('Can you sell the')}
            <br /> {msg('last ticket')} <em>{msg('twice?')}</em>
          </h1>
          <p>
            {msg(
              'Two buyers. One ticket. Change the order of their requests and see who gets a receipt.',
            )}
          </p>
          <div className="home-actions">
            <button className="btn primary" onClick={() => openLab('AABB')}>
              {msg('Play the race')} <ArrowRight />
            </button>
            <button className="btn outline" onClick={() => openLab('ABAB', 'plain', 0, true)}>
              <Play /> {msg('Watch replay')}
            </button>
          </div>
          <div className="no-setup">
            <CircleCheck /> {msg('No sign-up')} <span>·</span> {msg('No database setup')}
            <a
              style={{ color: 'var(--accent)' }}
              href={location.protocol === 'file:' ? '?page=labs' : '/labs'}
            >
              {msg('Explore labs')}
            </a>
          </div>
        </div>
        <HeroArt />
      </div>
    </section>
  )
}

function Walkthrough({ db, demo, setDemo, setOrder, openLab }) {
  const frame = selectFrame(getRun(db, 'plain', demo), 4)
  const swapped = demo !== 'AABB'
  return (
    <section id="how-it-works" className="how chapter" aria-labelledby="walk-title" tabIndex={-1}>
      <div className="home-width">
        <span className="kicker">{msg('How it works')}</span>
        <h2 id="walk-title">
          {msg('One swap changes')} <em>{msg('everything.')}</em>
        </h2>
        <p className="lede">
          {msg(
            'Each buyer checks stock, then tries to book. Swap the middle two steps to change the outcome.',
          )}
        </p>
        <div className="walk-order" role="group" aria-label={msg('Request order')}>
          {[...demo].map((id, i) => (
            <Fragment key={i}>
              <div
                key={id}
                className={'walk-step ' + id}
                role="group"
                aria-label={msg('Turn ') + (i + 1) + ', ' + id + ' ' + actionAt(demo, i)}
              >
                <Buyer id={id} />
                {actionAt(demo, i)}
              </div>
              {i === 1 ? (
                <button
                  className="switch"
                  aria-label={swapped ? msg('Swap back to AABB') : msg('Swap steps 2 and 3')}
                  onClick={() => setDemo(swapOrder(demo, 1))}
                >
                  <ArrowRightLeft />
                  <span>{swapped ? msg('Swap back') : msg('Swap')}</span>
                </button>
              ) : (
                i < 3 && <ArrowRight aria-hidden="true" />
              )}
            </Fragment>
          ))}
        </div>
        <div className="demo-result">
          <ResultArt confirmed={frame.confirmed} mode="demo" />
          <div className="demo-details">
            <div aria-live="polite" aria-atomic="true">
              <span className={'kicker' + (frame.conserved ? '' : ' oversale')}>
                {msg('Plain read /')} {demo}
              </span>
              <h3>
                {frame.conserved ? msg('One ticket. One receipt.') : msg('One ticket. Two receipts.')}
              </h3>
              <p>
                {frame.conserved
                  ? msg(
                      'A books the last ticket before B checks. B sees zero tickets left and gets no receipt.',
                    )
                  : msg(
                      'Both buyers saw one ticket left. Each wrote zero and got a receipt. The stock count looks right, but the show is overbooked.',
                    )}
              </p>
            </div>
            <div className="home-actions">
              {swapped ? (
                <a className="btn primary" href="#experiment" onClick={() => setOrder(demo)}>
                  {msg('Compare fixes')} <ArrowRight />
                </a>
              ) : (
                <button className="btn primary" onClick={() => setDemo(swapOrder(demo, 1))}>
                  {msg('Try the swap')} <ArrowRightLeft />
                </button>
              )}
              <button className="link" onClick={() => openLab(demo, 'plain', 0, true)}>
                <Play /> {msg('Replay turns')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default function Landing({ db, openLab, demo, setDemo, order, setOrder }) {
  return (
    <div className="landing" id="home">
      <a className="skip-link" href="#welcome">
        {msg('Skip to puzzle')}
      </a>
      <Navigation />
      <main>
        <Welcome openLab={openLab} />
        <Walkthrough {...{ db, openLab, demo, setDemo, setOrder }} />
        <Experiment {...{ db, openLab, order, setOrder }} />
      </main>
    </div>
  )
}
