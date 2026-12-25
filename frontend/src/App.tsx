import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { api, type Show, type Ticket, type User } from './api'
import Door from './Door'

function date(value: string) {
  return new Date(value).toLocaleString('en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Addis_Ababa',
  }) + ' EAT'
}

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [events, setEvents] = useState<Show[]>([])
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [page, setPage] = useState('events')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const organizer = user?.role === 'organizer'

  async function run(action: () => Promise<void>) {
    setBusy(true)
    window.scrollTo(0, 0)
    setError('')
    setNotice('')
    try { await action() }
    catch (e) { window.scrollTo(0, 0); setError(e instanceof Error ? e.message : 'Please try again.') }
    finally { setBusy(false) }
  }

  async function home(account: User | null) {
    setUser(account)
    setTickets([])
    setEvents([])
    setPage('events')
    const path = account?.role === 'organizer' ? 'mine/' : account?.role === 'staff' ? 'assigned/' : ''
    setEvents(await api<Show[]>('events/' + path))
  }

  useEffect(() => {
    void run(async () => home(await api<User | null>('auth/me/')))
  }, [])

  function go(next: string) {
    setNotice('')
    setError('')
    setPage(next)
    window.scrollTo(0, 0)
  }

  async function wallet() {
    setTickets(await api<Ticket[]>('tickets/mine/'))
    setPage('wallet')
    window.scrollTo(0, 0)
  }

  const register = page === 'register'
  return <>
    <header><nav>
      <strong>◩ tiket</strong>
      {user && <span>{user.username}</span>}
      <button disabled={busy} onClick={() => run(() => home(user))}>
        {organizer ? 'My events' : 'Events'}
      </button>
      {user?.role === 'attendee' && <button disabled={busy} onClick={() => run(wallet)}>My tickets</button>}
      {organizer && <button disabled={busy} onClick={() => go('create')}>+ Create event</button>}
      {user ? <button disabled={busy} onClick={() => run(async () => {
        await api('auth/logout/', {})
        await home(null)
      })}>Log out</button> : <button disabled={busy} onClick={() => go('login')}>Log in</button>}
    </nav></header>
    <main>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {busy && <p aria-live="polite">Loading…</p>}
      <fieldset disabled={busy}>{
        page === 'login' || register ?
        <form key={page} className="panel" onSubmit={e => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.currentTarget))
          run(async () => {
            if (register) {
              await api('auth/register/', data)
              go('login')
              setNotice('Account created. Log in to buy tickets.')
              return
            }
            const result = await api<{user: User}>('auth/login/', data)
            await home(result.user)
          })
        }}>
          <h1>{register ? 'Join Tiket' : 'Welcome back'}</h1>
          <label>Username<input name="username" required /></label>
          {register && <label>Email<input name="email" type="email" required /></label>}
          <label>Password<input name="password" type="password" required /></label>
          <button>{register ? 'Register' : 'Log in'}</button>
          <button className="light" type="button" onClick={() => go(register ? 'login' : 'register')}>
            {register ? 'Already registered? Log in' : 'Create attendee account'}
          </button>
        </form> :
        page === 'wallet' ? <>
          <h1>My tickets</h1>
          {!tickets.length && <p>No tickets yet. Choose an event to get started.</p>}
          <section>{tickets.map(t => <article key={t.id}>
            <b>{t.checked_in_at ? 'Checked in' : 'Show at the door'}</b>
            <h2>{t.event_title}</h2>{date(t.start_time)} · {t.location}
            <QRCodeSVG value={t.code} size={180} marginSize={4} />
            <code>{t.code}</code>
          </article>)}</section>
        </> :
        page === 'create' && organizer ?
        <form key={page} className="panel" onSubmit={e => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.currentTarget))
          run(async () => {
            await api('events/', {...data, start_time: data.start_time + ':00+03:00', end_time: data.end_time + ':00+03:00'})
            setNotice('Draft saved.')
            await home(user)
          })
        }}>
          <h1>Create event</h1>
          <label>Title<input name="title" required /></label>
          <label>Location<input name="location" required /></label>
          <label>Description<textarea name="description" required /></label>
          <label>Start (EAT)<input name="start_time" type="datetime-local" required /></label>
          <label>End (EAT)<input name="end_time" type="datetime-local" required /></label>
          <label>Price (ETB)<input name="ticket_price" type="number" min="0" step=".01" required /></label>
          <label>Capacity<input name="capacity" type="number" min="1" required /></label>
          <button>Save draft</button>
        </form> :
        user?.role === 'staff' ? <Door events={events} staffId={user.id} /> :
        <>
          <small>ADDIS ABABA &nbsp; / &nbsp; ETHIOPIA</small>
          <h1>{organizer ? 'My events' : 'Upcoming events'}</h1>
          {!events.length && <p>No events to show.</p>}
          <section>{events.map(event => <article key={event.id}>
            <div className="poster">{date(event.start_time)}</div>
            <h2>{event.title}</h2>
            <b>{event.location}</b>
            <p>{event.description}</p>
            <footer>{event.ticket_price} ETB · {event.available_tickets} left</footer>
            {organizer ? <>
              <p>{event.status} · {event.tickets_sold}/{event.capacity} sold · {event.checked_in_count} checked in</p>
              {event.status === 'draft' && <button onClick={() => run(async () => {
                await api('events/' + event.id + '/publish/', {})
                setNotice('Event published.')
                await home(user)
              })}>Publish</button>}
              <form onSubmit={e => {
                e.preventDefault()
                const staff = Number(new FormData(e.currentTarget).get('staff'))
                run(async () => {
                  await api('events/' + event.id + '/staff/', {staff})
                  setNotice('Staff assigned to ' + event.title)
                })
              }}>
                <label>Door staff ID<input name="staff" type="number" min="1" required /></label>
                <button className="light">Assign staff</button>
              </form>
            </> : !user ? <button onClick={() => go('login')}>Log in to buy →</button> :
            <form onSubmit={e => {
              e.preventDefault()
              const data = Object.fromEntries(new FormData(e.currentTarget))
              run(async () => {
                await api('tickets/purchase/' + event.id + '/', data)
                setNotice('Ticket purchased.')
                await wallet()
              })
            }}>
              <label>Simulated payment<select name="payment_status">
                <option value="success">Success</option><option value="failed">Failure</option>
              </select></label>
              <button disabled={!event.available_tickets}>{event.available_tickets ? 'Buy one ticket →' : 'Sold out'}</button>
            </form>}
          </article>)}</section>
        </>}
      </fieldset>
    </main>
  </>
}
