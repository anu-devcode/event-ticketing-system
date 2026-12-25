import { useEffect, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { api, type Show } from './api'

export default function Door({ events, staffId }: { events: Show[]; staffId: number }) {
  const [selectedEvent, setEvent] = useState<number>()

  const event = selectedEvent ?? events[0]?.id
  const [camera, setCamera] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function check(code: string) {
    if (!event) {
  setError('Please select an event.')
  return
}
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const result = await api<{detail: string}>('tickets/check-in/' + event + '/', {code: code.trim()})
      setMessage(result.detail)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to verify ticket.')
    } finally { setBusy(false) }
  }

  useEffect(() => {
    if (!camera) return
    const scanner = new Html5Qrcode('reader')
    let stopped = false
    const started = scanner.start({ facingMode: 'environment' }, {fps: 8}, code => {
      if (stopped) return
      stopped = true
      setCamera(false)
      void check(code)
    }, () => {})
    started.catch(() => {
      if (stopped) return
      setCamera(false)
      setError('Camera unavailable. Enter the code below.')
    })
    return () => {
      stopped = true
      void started.then(() => scanner.stop()).catch(() => {})
    }
  }, [camera, event])

  return <div className="panel">
    <small>DOOR STAFF · ID {staffId}</small>
    <h1>Check in</h1>
    {!events.length ? <p>No events assigned.</p> : <>
      <label>Event<select disabled={busy || camera} value={event} onChange={e => {
        setEvent(Number(e.target.value))
        setMessage('')
        setError('')
      }}>{events.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">Hold entry · {error}</p>}
      {busy && <p>Checking ticket…</p>}
      <div id="reader" />
      <button disabled={busy} onClick={() => {
        setMessage('')
        setError('')
        setCamera(!camera)
      }}>{camera ? 'Stop camera' : 'Scan QR code'}</button>
      <form onSubmit={e => {
        e.preventDefault()
        const code = String(new FormData(e.currentTarget).get('code'))
        e.currentTarget.reset()
        void check(code)
      }}>
        <label>Ticket code<input name="code" required autoComplete="off" disabled={camera || busy}
          onChange={() => { setMessage(''); setError('') }} /></label>
        <button disabled={busy || camera} className="light">Check ticket</button>
      </form>
    </>}
  </div>
}
