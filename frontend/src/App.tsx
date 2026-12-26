import './event-actions.css'
import { Ticket as TicketIcon, UserRound, ScanLine, CalendarDays, LockKeyhole, UserPlus } from 'lucide-react'
import './public-events/roles.css'
import PublicEvents, { EventCover } from './PublicEvents'
import { useEffect, useState } from 'react'
import { Wallet, Checkout, History } from './TicketPages'
import { api, type Show, type Ticket, type User } from './api'
import Door from './Door'



type EditableEvent = Show & {end_time?:string}
function eatInput(value?:string){
  if(!value)return ''
  return new Date(Date.parse(value)+3*3600000).toISOString().slice(0,16)
}

export default function App() {
  const [editing,setEditing]=useState<EditableEvent|null>(null)
  const [confirmAction,setConfirmAction]=useState<{id:number;kind:'delete'|'unpublish'}|null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [events, setEvents] = useState<Show[]>([])
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [page, setPage] = useState('events')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [directory, setDirectory] = useState<Directory | null>(null)
  const [staffError, setStaffError] = useState(false)
  const [order,setOrder] = useState<Show | null>(null)
  const [issues,setIssues] = useState<Record<string,string>>({})
  const organizer = user?.role === 'organizer'

  function field(name:string) {
    return {
      'aria-invalid': !!issues[name],
      'aria-describedby': issues[name] ? 'issue-'+name : undefined,
      onChange: () => setIssues(prev => ({...prev,[name]:''}))
    }
  }

  function issue(name:string) {
    return issues[name] && <span className="issue" id={'issue-'+name} role="alert">{issues[name]}</span>
  }

  async function run(action: () => Promise<void>) {
    setBusy(true)
    window.scrollTo(0, 0)
    setIssues({})
    setError('')
    setNotice('')
    try { await action() }
    catch (e) {
      const message=e instanceof Error ? e.message : 'Please try again.'
      const fields:Record<string,string>={}
      const general:string[]=[]
      for(const part of message.split(/ (?=[a-z_]+: )/)){
        const match=part.match(/^([a-z_]+): (.+)$/)
        if(match && document.querySelector('.panel [name="'+match[1]+'"]')){
          fields[match[1]]=match[2]
        } else general.push(part.replace(/^non_field_errors: /,'').replace(/^([a-z_]+): /,(_,key:string)=>key.replaceAll('_',' ')+': '))
      }
      setIssues(fields)
      setError(general.join(' '))
      if(Object.keys(fields).length)requestAnimationFrame(()=>document.querySelector<HTMLElement>('.panel [aria-invalid=true]')?.focus())
    }
    finally { setBusy(false) }
  }

  async function home(account: User | null) {
    setConfirmAction(null)
    setEditing(null)
    setUser(account)
    setTickets([])
    setEvents([])
    setPage('events')
    const path = account?.role === 'organizer' ? 'mine/' : account?.role === 'staff' ? 'assigned/' : ''
    setDirectory(null)
    setStaffError(false)
    setEvents(await api<Show[]>('events/' + path))
    if (account?.role === 'organizer') {
      try { setDirectory(await api<Directory>('events/staff-options/')) }
      catch { setStaffError(true) }
    }
  }

  useEffect(() => {
    void run(async () => home(await api<User | null>('auth/me/')))
  }, [])

  function go(next: string) {
    setNotice('')
    setIssues({})
    setError('')
    setConfirmAction(null)
    if(next!=='edit')setEditing(null)
    setPage(next)
    window.scrollTo(0, 0)
  }

  async function wallet() {
    setTickets(await api<Ticket[]>('tickets/mine/'))
    setPage('wallet')
    window.scrollTo(0, 0)
  }

  if (!user && page === 'events') {
    return <PublicEvents events={events} busy={busy} error={error} login={() => go('login')} register={() => go('register')} refresh={() => run(() => home(null))} />
  }
  const register = page === 'register'
  return <div className="discover workspace">
    <nav aria-label="Main navigation">
      <strong><i><TicketIcon size={21} /></i>Tiket</strong>
      {user ? <>
        <div className="tabs">
          <button aria-current={page === 'events' ? 'page' : undefined} disabled={busy} onClick={() => run(() => home(user))}>
            {organizer ? 'My events' : user.role === 'staff' ? 'Check in' : 'Events'}
          </button>
          {user.role === 'attendee' && <button aria-current={page === 'wallet' ? 'page' : undefined} disabled={busy} onClick={() => run(wallet)}>My tickets</button>}
          {user.role==='staff' && <button aria-current={page==='history'?'page':undefined} disabled={busy} onClick={()=>go('history')}>My check-ins</button>}
          {organizer && <button aria-current={page === 'create' ? 'page' : undefined} disabled={busy} onClick={() => go('create')}>+ Create event</button>}
        </div>
        <div className="identity">
          <span title={user.username}>{user.username}</span>
          <button disabled={busy} onClick={() => run(async () => {
            await api('auth/logout/', {})
            await home(null)
          })}>Log out</button>
        </div>
      </> : <>
        <button className="back-events" disabled={busy} onClick={() => run(() => home(null))}>Events</button>
        <div className="account-actions">
          <button onClick={() => go('login')} disabled={busy}><UserRound size={17} />Log in</button>
          <button onClick={() => go('register')} disabled={busy}>Register</button>
        </div>
      </>}
    </nav>
    <main className={!user ? "auth" : (page === "create" || page === "edit") ? "editor" : user.role === "staff" && page !== "history" ? "gate" : "catalog"}>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {busy && page!=="checkout" && <p aria-live="polite">Loading…</p>}
      <fieldset disabled={busy}>{
        page === 'login' || register ?
        <form key={page} className="panel" onSubmit={e => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.currentTarget))
          run(async () => {
            if (register) await api('auth/register/', data)
            let result: {user: User}
            try {
              result = await api<{user: User}>('auth/login/', {
                username: String(data.username).trim(),
                password: data.password,
              })
            } catch (err) {
              if (!register) throw err
              go('login')
              setError('Your account was created, but automatic sign-in failed. Please log in.')
              return
            }
            await home(result.user)
            if (register) setNotice('Welcome to Tiket! You’re signed in.')
          })
        }}>
          <div className="mark">{register ? <UserPlus /> : <LockKeyhole />}</div>
          <h1>{register ? 'Join Tiket' : 'Welcome back'}</h1>
          <p className="hint">{register ? 'Create an attendee account to buy and manage tickets.' : 'Log in to your Tiket account.'}</p>
          <label>Username<input autoComplete="username" name="username" required {...field("username")} />{issue("username")}</label>
          {register && <label>Email<input name="email" type="email" required {...field("email")} />{issue("email")}</label>}
          <label>Password<input autoComplete={register ? "new-password" : "current-password"} name="password" type="password" required {...field("password")} />{issue("password")}</label>
          <button>{register ? 'Register' : 'Log in'}</button>
          <button className="light" type="button" onClick={() => go(register ? 'login' : 'register')}>
            {register ? 'Already registered? Log in' : 'Create attendee account'}
          </button>
        </form> :
        page==='history' && user?.role==='staff' ? <History/> :
        page==='checkout' && order && user?.role==='attendee' ?
        <Checkout show={order} pending={busy} wallet={()=>run(wallet)} back={()=>run(()=>home(user))}
          pay={async outcome=>{
            setBusy(true)
            try {await api('tickets/purchase/'+order.id+'/',{payment_status:outcome})}
            finally {setBusy(false)}
          }}/> :
        page === 'wallet' ? <>
          <h1>My tickets</h1>
          {!tickets.length && <p>No tickets yet. Choose an event to get started.</p>}
          <Wallet tickets={tickets}/>
        </> :
        (page === 'create' || page === 'edit') && organizer ?
        <form key={page} className="panel" onSubmit={e => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.currentTarget))
          run(async () => {
            const payload:Record<string,unknown>={...data}
            for(const key of ['start_time','end_time'] as const){
              payload[key]=editing?.[key] && eatInput(editing[key])===data[key] ? editing[key] : data[key]+':00+03:00'
            }
            await api(editing ? 'events/'+editing.id+'/manage/edit/' : 'events/',payload)
            setNotice(editing ? 'Changes saved.' : 'Draft saved.')
            await home(user)
          })
        }}>
          <h1><CalendarDays size={23}/> {editing?'Edit event':'Create event'}</h1>
          <label>Title<input name="title" defaultValue={editing?.title} required {...field("title")} />{issue("title")}</label>
          <label>Location<input name="location" defaultValue={editing?.location} required {...field("location")} />{issue("location")}</label>
          <label>Description<textarea name="description" defaultValue={editing?.description} required {...field("description")} />{issue("description")}</label>
          <label>Start (EAT)<input name="start_time" defaultValue={eatInput(editing?.start_time)} type="datetime-local" required {...field("start_time")} />{issue("start_time")}</label>
          <label>End (EAT)<input name="end_time" defaultValue={eatInput(editing?.end_time)} type="datetime-local" required {...field("end_time")} />{issue("end_time")}</label>
          <label>Price (ETB)<input name="ticket_price" defaultValue={editing?.ticket_price} type="number" min="0" step=".01" required {...field("ticket_price")} />{issue("ticket_price")}</label>
          <label>Capacity<input name="capacity" defaultValue={editing?.capacity} type="number" min="1" required {...field("capacity")} />{issue("capacity")}</label>
          <div className="edit-controls">
            <button type="button" className="light" onClick={()=>go('events')}>Cancel</button>
            <button>{editing?'Save changes':'Save draft'}</button>
          </div>
        </form> :
        user?.role === 'staff' ? <div className="checkin"><div className="mark"><ScanLine /></div><Door key={events[0]?.id} events={events} staffId={user.id} /></div> :
        <>
          
          <h1>{organizer ? 'My events' : 'Upcoming events'}</h1>
          {organizer && staffError && <p role="alert">Could not load door staff. Select My events to retry.</p>}
          {!events.length && <p>No events to show.</p>}
          <section>{events.map(event => <article key={event.id}>
            <EventCover event={event} status={organizer ? event.status : 'Upcoming'} />
            <div className="listing">
              <h2>{event.title}</h2>
              <p>{event.description}</p>
            </div>
            <footer>
              <div>{event.ticket_price} ETB</div>
              <small>{event.available_tickets} {event.available_tickets === 1 ? 'ticket' : 'tickets'} left</small>
            </footer>
            {organizer ? <>
              <div className="counts"><span>{event.tickets_sold}/{event.capacity} sold</span><span>{event.checked_in_count} checked in</span></div>
              <div className="event-actions">
                {confirmAction?.id===event.id ? <>
                  <p role="alert" className="confirm">{confirmAction.kind==='delete'
                    ? 'Permanently delete “'+event.title+'” and its staff assignments?'
                    : 'Hide “'+event.title+'” from attendees and return it to drafts?'}</p>
                  <button onClick={()=>setConfirmAction(null)}>Cancel</button>
                  <button className="danger" onClick={()=>run(async()=>{
                    const result=await api<{detail:string}>('events/'+event.id+'/manage/'+confirmAction.kind+'/',{})
                    setNotice(result.detail)
                    await home(user)
                  })}>{confirmAction.kind==='delete'?'Delete event':'Unpublish'}</button>
                </> : <>
                  <button onClick={()=>{setEditing(event);go('edit')}}>Edit</button>
                  {event.status==='draft' ? <button className="publish" onClick={()=>run(async()=>{
                    await api('events/'+event.id+'/publish/',{})
                    setNotice('Event published.')
                    await home(user)
                  })}>Publish</button> :
                  <button disabled={event.tickets_sold>0} onClick={()=>setConfirmAction({id:event.id,kind:'unpublish'})}>Unpublish</button>}
                  <button className="danger" disabled={event.tickets_sold>0} onClick={()=>setConfirmAction({id:event.id,kind:'delete'})}>Delete</button>
                  {event.tickets_sold>0 && <small>Tickets sold. Unpublish and delete are locked.</small>}
                </>}
              </div>
              <StaffPicker eventId={event.id} directory={directory} assign={staff => {
                run(async () => {
                  await api('events/' + event.id + '/staff/', {staff})
                  setDirectory(previous => previous && ({
                    ...previous, assignments: [...previous.assignments, [event.id, staff]]
                  }))
                  setNotice('Staff assigned to ' + event.title)
                })
              }} />
            </> : !user ? <button onClick={() => go('login')}>Log in to buy →</button> :
            <button className={event.available_tickets?'buy':'sold'} disabled={!event.available_tickets}
              onClick={()=>{setOrder(event); go('checkout')}}>{event.available_tickets?'Buy ticket':'Sold out'}</button>}
          </article>)}</section>
        </>}
      </fieldset>
    </main>
  </div>
}

type Person = { id: number; username: string; first_name: string; last_name: string }
type Directory = { staff: Person[]; assignments: [number, number][] }

function StaffPicker({ eventId, directory, assign }: {
  eventId: number
  directory: Directory | null
  assign: (staff: number) => void
}) {
  const [selected, setSelected] = useState('')
  if (!directory) return null
  const assigned = new Set(directory.assignments.filter(([id]) => id === eventId).map(([, staff]) => staff))
  const choices = directory.staff.filter(person => !assigned.has(person.id))
  const current = directory.staff.filter(person => assigned.has(person.id))
  const valid = choices.some(person => person.id === Number(selected))
  return <div className="staff-picker">
    {current.length > 0 && <p>Assigned: {current.map(person => '@' + person.username).join(', ')}</p>}
    {choices.length ? <form onSubmit={e => {
      e.preventDefault()
      if (valid) assign(Number(selected))
    }}>
      <label>Door staff
        <select name="staff" required value={valid ? selected : ''} onChange={e => setSelected(e.target.value)}>
          <option value="" disabled>Select staff</option>
          {choices.map(person => {
            const name = [person.first_name, person.last_name].filter(Boolean).join(' ')
            return <option key={person.id} value={person.id}>
              {name ? name + ' (@' + person.username + ')' : '@' + person.username}
            </option>
          })}
        </select>
      </label>
      <button className="light" disabled={!valid}>Assign staff</button>
    </form> : <p>{current.length ? 'All active door staff assigned.' : 'No active door staff available.'}</p>}
  </div>
}
