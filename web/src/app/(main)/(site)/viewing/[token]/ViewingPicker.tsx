'use client'

import { useState, useTransition } from 'react'
import { AIP, BUYING, POSITIONS } from '@/lib/viewing-rules'
import { requestViewingAction } from './actions'

type Day = { date: string; label: string; times: string[] }
const nice = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h >= 12 ? 'pm' : 'am'}` }

/** Pick a day, then a time, then two quick questions about their position, and send it to us to confirm. */
export function ViewingPicker({ token, first, phone: phone0, days, pending }: { token: string; first: string; phone: string; days: Day[]; pending: string | null }) {
  const [date, setDate] = useState(days[0]?.date ?? '')
  const [time, setTime] = useState('')
  const [position, setPosition] = useState('')
  const [buying, setBuying] = useState('')
  const [aip, setAip] = useState('')
  const [phone, setPhone] = useState(phone0)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [busy, start] = useTransition()
  const day = days.find((d) => d.date === date)

  if (done) return (
    <div className="vb-card vb-done" role="status">
      <h2>Thank you{first ? `, ${first}` : ''}. We’ve got your request for {done}.</h2>
      <p>We’ll check with the owner and confirm your viewing by email, usually the same day. If that time doesn’t work for them, we’ll ask you to pick another.</p>
      <p>Any questions? Call us on <a href="tel:+442089049005">020 8904 9005</a>.</p>
    </div>
  )
  if (!days.length) return <div className="vb-card"><h2>No times are free online just now</h2><p>Call us on <a href="tel:+442089049005">020 8904 9005</a> and we’ll find a time that works.</p></div>

  function send() {
    setError(null)
    if (!time) { setError('Please choose a time.'); return }
    if (!position || !buying) { setError('Please answer the two questions about your position.'); return }
    start(async () => {
      const r = await requestViewingAction(token, { date, time, position, buying, aip, phone, note })
      if (r.error) setError(r.error)
      else setDone(r.when ?? `${day?.label} at ${nice(time)}`)
    })
  }

  return (
    <div className="vb-card">
      {pending ? <p className="vb-pending">You’ve asked for {pending}. We’ll confirm it soon, or choose a different time below.</p> : null}
      <h2>1. Choose a day</h2>
      <div className="vb-days" role="radiogroup" aria-label="Day">
        {days.map((d) => (
          <button key={d.date} type="button" role="radio" aria-checked={d.date === date} className={d.date === date ? 'on' : ''} onClick={() => { setDate(d.date); setTime('') }}>
            <b>{d.label.split(' ')[0]}</b><span>{d.label.split(' ').slice(1).join(' ')}</span>
          </button>
        ))}
      </div>
      <h2>2. Choose a time</h2>
      <div className="vb-times" role="radiogroup" aria-label="Time">
        {day?.times.map((t) => <button key={t} type="button" role="radio" aria-checked={t === time} className={t === time ? 'on' : ''} onClick={() => setTime(t)}>{nice(t)}</button>)}
      </div>
      <h2>3. A little about you</h2>
      <fieldset className="vb-q"><legend>Your position</legend>
        <div className="vb-opts">{POSITIONS.map((o) => <label key={o.value} className={position === o.value ? 'on' : ''}><input type="radio" name="position" checked={position === o.value} onChange={() => setPosition(o.value)} />{o.label}</label>)}</div>
      </fieldset>
      <fieldset className="vb-q"><legend>How are you buying?</legend>
        <div className="vb-opts">{BUYING.map((o) => <label key={o.value} className={buying === o.value ? 'on' : ''}><input type="radio" name="buying" checked={buying === o.value} onChange={() => setBuying(o.value)} />{o.label}</label>)}</div>
      </fieldset>
      {buying === 'mortgage' ? (
        <fieldset className="vb-q"><legend>Do you have a mortgage agreement in principle?</legend>
          <div className="vb-opts">{AIP.map((o) => <label key={o.value} className={aip === o.value ? 'on' : ''}><input type="radio" name="aip" checked={aip === o.value} onChange={() => setAip(o.value)} />{o.label}</label>)}</div>
        </fieldset>
      ) : null}
      <label className="vb-field"><span>Your phone number</span><input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></label>
      <label className="vb-field"><span>Anything we should know? <small>(optional)</small></span><textarea className="textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></label>
      {error ? <p className="vb-error" role="alert">{error}</p> : null}
      <button type="button" className="btn btn-gold vb-send" disabled={busy} onClick={send}>{busy ? 'Sending…' : time ? `Request ${day?.label} at ${nice(time)}` : 'Request this viewing'}</button>
      <p className="vb-small">We’ll confirm with the owner before it’s booked. Your details are used only to arrange the viewing and help with your search. <a href="/privacy">Privacy</a></p>
    </div>
  )
}
