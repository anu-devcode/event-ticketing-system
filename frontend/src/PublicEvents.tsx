import { CalendarDays, Clock, MapPin, Ticket, UserRound } from 'lucide-react'
import type { Show } from './api'
import './public-events/style.css'

type Props = {
  events: Show[]
  busy: boolean
  error: string
  register: () => void
  login: () => void
  refresh: () => void
}

// Illustrative photos until event uploads are available.
function thumbnail(title: string) {
  const name = /jazz|music|concert/i.test(title) ? 'music'
    : /meetup/i.test(title) ? 'meetup'
    : /expo/i.test(title) ? 'expo'
    : /developer/i.test(title) ? 'dev'
    : /summit/i.test(title) ? 'summit' : 'conference'
  return new URL(`./public-events/${name}.jpg`, import.meta.url).href
}

export default function PublicEvents({ events, busy, error, login, register, refresh }: Props) {
  return <div className="discover">
    <div className="frame">
      <nav>
        <strong><i><Ticket size={21} /></i>Tiket</strong>
        <button aria-current="page" onClick={refresh} disabled={busy}>Events</button>
        <div className="account-actions">
          <button onClick={login} disabled={busy}><UserRound size={17} />Log in</button>
          <button onClick={register} disabled={busy}>Register</button>
        </div>
      </nav>
      <main aria-label="Upcoming events">
        {busy ? <p role="status">Loading events…</p> :
          error ? <p role="alert">{error} <button onClick={refresh}>Retry</button></p> :
          !events.length && <p>No upcoming events.</p>}
        <section>{events.map(event => {
          return <article key={event.id}>
            <EventCover event={event} />
            <div className="listing">
              <h2>{event.title}</h2>
              <p>{event.description}</p>
            </div>
            <footer>
              <div>{event.ticket_price} ETB
                <small>{event.available_tickets} {event.available_tickets === 1 ? 'ticket' : 'tickets'} left</small>
              </div>
              <button className={event.available_tickets ? 'buy' : 'sold'} disabled={busy || !event.available_tickets} onClick={login}>
                {event.available_tickets ? 'Log in to buy' : 'Sold out'}
              </button>
            </footer>
          </article>
        })}</section>
      </main>
    </div>
  </div>
}

export function EventCover({event, status = "Upcoming"}: {event: Show; status?: string}) {
  const zone = { timeZone: "Africa/Addis_Ababa" }
  const date = new Date(event.start_time)
  return (
    <div className="cover">
      <img src={thumbnail(event.title)} alt="" />
      <div className="summary">
        <span>Event ID #{event.id}</span>
        <span>{status}</span>
      </div>
      <div className="details">
        <time dateTime={event.start_time}>
          <CalendarDays />{date.toLocaleDateString('en-GB', {...zone, dateStyle:'medium'})}
          <Clock />{date.toLocaleTimeString('en-GB', {...zone, timeStyle:'short'})} EAT
        </time>
        <span><MapPin />{event.location}</span>
      </div>
    </div>
  )
}
