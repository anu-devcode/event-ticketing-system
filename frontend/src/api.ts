export type User = { id: number; username: string; role: 'organizer' | 'attendee' | 'staff' }
export type Show = {
  id: number; title: string; description: string; location: string; start_time: string
  ticket_price: string; available_tickets: number; status: string
  capacity: number; tickets_sold: number; checked_in_count: number
}
export type Ticket = {
  event: number
  id: number; event_title: string; location: string; start_time: string
  code: string; checked_in_at: string | null
}

export async function api<T>(path: string, body?: object): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body) {
    const csrf = await api<{ csrfToken: string }>('auth/csrf-token/')
    headers['X-CSRFToken'] = csrf.csrfToken
    headers['Content-Type'] = 'application/json'
  }
  const res = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body),
  })
  if (path === 'auth/me/' && [401, 403].includes(res.status)) return null as T
  const data = await res.json().catch(() => null)
  if (!data) throw new Error('Server unavailable. Please retry.')
  if (!res.ok) {
    const errors = Object.entries(data).map(([key, value]) => key + ': ' + value)
    throw new Error(data.detail || errors.join(' '))
  }
  return data
}
