'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { PendingViewing } from '@/lib/viewing-agent'
import { confirmViewingAction, otherTimeAction } from '../viewing-actions'

/** A buyer's chosen viewing time, waiting for staff: confirm it (after checking with the owner) or ask for another. */
export function ViewingRequestCard({ v, staff, defaultStaff, compact = false }: { v: PendingViewing; staff: { id: string; name: string }[]; defaultStaff: string; compact?: boolean }) {
  const router = useRouter()
  const [who, setWho] = useState(defaultStaff)
  const [other, setOther] = useState(false)
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null)
  const [busy, start] = useTransition()

  const confirm = () => start(async () => {
    const r = await confirmViewingAction(v.id, who)
    if (r.error) setMsg({ error: r.error })
    else { setMsg({ ok: 'Confirmed and in the diary. The confirmation email goes to them automatically, and a reminder the day before.' }); router.refresh() }
  })
  const ask = () => start(async () => {
    const r = await otherTimeAction(v.id, note)
    if (r.error) setMsg({ error: r.error })
    else { setMsg({ ok: 'Emailed them a link to choose another time.' }); router.refresh() }
  })

  return (
    <section className={`card card-pad vr${compact ? ' vr-compact' : ''}`}>
      <div className="vr-head">
        <span className="pill gold">Viewing request</span>
        <h2>{compact ? <a href={`/admin/enquiries/${v.enquiryId}`}>{v.name}</a> : v.name} wants to view {v.home}</h2>
      </div>
      <p className="vr-when"><b>{v.when}</b>{v.phone ? <> · <a href={`tel:${v.phone.replace(/\s/g, '')}`}>{v.phone}</a></> : null}</p>
      <p className="vr-said">{v.said}{v.note ? <> · “{v.note}”</> : null}</p>
      {v.sells ? <p className="vr-flag">They have a home to sell: offer them a valuation.</p> : null}
      {msg?.ok ? <p className="vr-ok" role="status">{msg.ok}</p> : (
        <>
          <div className="vr-acts">
            <label className="vr-who">Who’s going <select className="select" value={who} onChange={(e) => setWho(e.target.value)}>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <button type="button" className="btn btn-gold btn-sm" disabled={busy} onClick={confirm}>{busy && !other ? 'Confirming…' : 'Confirm this time'}</button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setOther(!other)} aria-expanded={other}>Ask for another time</button>
          </div>
          <p className="vr-hint">Check the owner can do this time first.</p>
          {other ? (
            <div className="vr-other">
              <textarea className="textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional message, e.g. The owner can do weekday evenings after 5pm." maxLength={400} />
              <button type="button" className="btn btn-dark btn-sm" disabled={busy} onClick={ask}>{busy ? 'Sending…' : 'Email them to choose another time'}</button>
            </div>
          ) : null}
          {msg?.error ? <p className="vr-err" role="alert">{msg.error}</p> : null}
        </>
      )}
    </section>
  )
}
