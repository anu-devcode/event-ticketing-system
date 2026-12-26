import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Clock, Copy, Landmark, MapPin, Smartphone } from 'lucide-react'
import { api, type Show, type Ticket } from './api'
import './ticket-pages.css'

function date(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Addis_Ababa'}) + ' EAT'
}

export function History() {
  const [rows,setRows] = useState<{event_id:number; title:string; username:string; checked_in_at:string}[]>([])
  const [state,setState] = useState('loading')
  const [refresh,setRefresh] = useState(0)
  useEffect(() => {
    let active = true
    api<typeof rows>('tickets/my-check-ins/').then(data => {
      if(active){setRows(data); setState('ready')}
    }).catch(() => {if(active) setState('failed')})
    return () => {active=false}
  },[refresh])
  const groups = new Map<number,typeof rows>()
  for(const row of rows){
    if(!groups.has(row.event_id)) groups.set(row.event_id,[])
    groups.get(row.event_id)!.push(row)
  }
  return <div className="history">
    <div className="pair"><h1>My check-ins</h1><button className="light" disabled={state==='loading'} onClick={()=>{setState('loading'); setRefresh(refresh+1)}}>Refresh</button></div>
    {state==='loading' ? <Skeleton/> : state==='failed' ? <p role="alert">Couldn’t load your check-ins. Try Refresh.</p> :
    !rows.length ? <p>No check-ins recorded for your account yet.</p> : <>
      <p className="hint">Entries you approved, newest first. Times shown in EAT.</p>
      {Array.from(groups,([id,items])=><article key={id}>
        <div className="pair"><h2>{items[0].title} · #{id}</h2><b>{items.length} {items.length===1?'entry':'entries'}</b></div>
        {items.map((row,i)=><div className="pair" key={i}><span>@{row.username}</span><time dateTime={row.checked_in_at}>{date(row.checked_in_at)}</time></div>)}
      </article>)}
    </>}
  </div>
}

export function Wallet({tickets}:{tickets:Ticket[]}) {
  const groups = new Map<number,Ticket[]>()
  for(const ticket of tickets){
    const id = ticket.event ?? ticket.id
    if(!groups.has(id)) groups.set(id,[])
    groups.get(id)!.push(ticket)
  }
  return <section>{Array.from(groups,([id,items])=><Pass key={id} items={items}/>)}</section>
}

function Pass({items}:{items:Ticket[]}) {
  const [index,setIndex]=useState(0)
  const sorted=[...items].sort((a,b)=>Number(!!a.checked_in_at)-Number(!!b.checked_in_at))
  const n=Math.min(index,items.length-1)
  const t=sorted[n]
  return <article className="pass">
    <div className="pass-info">
      <div className="pair"><span className={t.checked_in_at?'used':'ready'}>{t.checked_in_at?<><CheckCircle2 size={14}/> Checked in</>:'Show at the door'}</span>
      <b>{items.length} {items.length===1?'ticket':'tickets'}</b></div>
      <h2>{t.event_title}</h2>
      <p><Clock size={15}/>{date(t.start_time)}</p><p><MapPin size={15}/>{t.location}</p>
    </div>
    <div className="qr">
      {items.length>1 && <div className="pager">
        <button aria-label="Previous ticket" disabled={!n} onClick={()=>setIndex(n-1)}><ChevronLeft size={18}/></button>
        <span aria-live="polite">Ticket {n+1} of {items.length}</span>
        <button aria-label="Next ticket" disabled={n===items.length-1} onClick={()=>setIndex(n+1)}><ChevronRight size={18}/></button>
      </div>}
      <QRCodeSVG value={t.code} size={180} marginSize={4}/>
      <code>{t.code}</code><CopyCode key={t.code} code={t.code}/>
    </div>
  </article>
}

function CopyCode({code}:{code:string}) {
  const [label,setLabel]=useState('Copy code')
  useEffect(()=>{
    if(label==='Copy code')return
    const timer=setTimeout(()=>setLabel('Copy code'),3000)
    return ()=>clearTimeout(timer)
  },[label])
  return <button className="light" aria-live="polite" onClick={async()=>{
    try{await navigator.clipboard.writeText(code);setLabel('Copied')}
    catch{setLabel('Select the code to copy manually')}
  }}>{label==='Copied'?<CheckCircle2 size={16}/>:<Copy size={16}/>}{label}</button>
}

function Skeleton(){
  return <div aria-label="Loading" aria-busy="true" className="shimmer"><div/><div/><div/><div/></div>
}

export function Checkout({show,back,wallet,pay,pending}:{
  show:Show;back:()=>void;wallet:()=>void;pay:(outcome:string)=>Promise<void>;pending:boolean
}){
  const [method,setMethod]=useState('telebirr')
  const [decline,setDecline]=useState(false)
  const [phase,setPhase]=useState('loading')
  const [message,setMessage]=useState('')
  useEffect(()=>{
    const timer=setTimeout(()=>setPhase('ready'),520)
    return ()=>clearTimeout(timer)
  },[])
  async function submit(){
    if(pending||phase!=='ready')return
    setPhase('paying')
    try{
      await pay(decline?'failed':'success')
      setPhase('paid')
    }catch(e){
      const reason=e instanceof Error?e.message:''
      const declined=/payment failed|declined/i.test(reason)
      setMessage(declined?'The simulated payment was declined. No ticket was issued.':reason || 'Check My tickets before trying again.')
      setPhase(declined?'declined':'unknown')
      setDecline(false)
    }
  }
  const paid=phase==='paid'
  return <div className="checkout panel">
    {phase==='loading'?<Skeleton/>:phase==='ready'||phase==='paying'?<>
      <h1>Checkout</h1><p className="hint">Simulated payment · No real money will be charged.</p>
      <div className="order"><h2>{show.title}</h2><p>{date(show.start_time)}</p><p>{show.location}</p>
        <div className="pair"><span>1 ticket</span><b>{show.ticket_price} ETB</b></div>
      </div>
      <h2>Payment method</h2>
      {['telebirr','Bank transfer'].map((m,i)=><label className="method" key={m}>
        {i?<Landmark size={19}/>:<Smartphone size={19}/>}{m}
        <input type="radio" name="method" checked={method===m} onChange={()=>setMethod(m)}/>
      </label>)}
      <label className="decline"><input type="checkbox" checked={decline} onChange={e=>setDecline(e.target.checked)}/>Simulate a declined payment</label>
      <button disabled={phase==='paying'} onClick={submit}>{phase==='paying'?'Processing…':'Pay '+show.ticket_price+' ETB'}</button>
    </>:<div className={'result '+(paid?'ok':'bad')}>
      {paid?<CheckCircle2 size={40}/>:<AlertCircle size={40}/>}
      <h1>{paid?'Payment successful':phase==='declined'?'Payment declined':'Purchase not confirmed'}</h1>
      <p aria-live="polite">{paid?'Your ticket for '+show.title+' is ready.':message}</p>
      {paid&&<p>{method} · {show.ticket_price} ETB · Simulation</p>}
      {phase==='declined'?<button onClick={()=>setPhase('ready')}>Try again</button>:<button onClick={wallet}>View my tickets</button>}
    </div>}
    {phase!=='paying' && <button className="light" onClick={back}>Back to events</button>}
  </div>
}
