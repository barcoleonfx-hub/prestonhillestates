'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { ConfirmDraft } from '@/lib/booking-confirm'
import { textToHtml } from '@/lib/booking-confirm-rules'
import { quietEnds, quietReason, waLink } from '@/lib/whatsapp'
import { logBookingWhatsApp, sendBookingConfirmation } from '../../../appointment-actions'
import { useEmailCheck } from '../../EmailCheck'
import { WaIcon } from '../../WhatsAppButton'

/**
 * "Let them know": where the client's confirmation stands, and a ready-written email (checked before it goes) or
 * WhatsApp message to confirm the visit. Opens by itself straight after booking when they haven't been told.
 */
export function ConfirmPanel({ id, draft, open: startOpen }: { id: string; draft: ConfirmDraft; open: boolean }) {
  const router = useRouter()
  const [mode, setMode] = useState<'email' | 'whatsapp' | null>(startOpen ? (draft.emailBlocked ? (draft.waBlocked ? null : 'whatsapp') : 'email') : null)
  const [subject, setSubject] = useState(draft.subject)
  const [text, setText] = useState(draft.text)
  const [wa, setWa] = useState(draft.whatsapp)
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null)
  const [quiet, setQuiet] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const who = draft.name || 'them'

  const check = useEmailCheck({ enquiryId: draft.enquiryId, contactId: draft.contactId, propertyId: draft.propertyId }, 'an email confirming the visit we’ve booked with them (the time, the address and who is going come from the booking)', {
    fields: [{ key: 'subject', label: 'Subject line', value: subject }, { key: 'message', label: 'Message', value: text }],
    apply: (v) => { if (v.subject != null) setSubject(v.subject); if (v.message != null) setText(v.message) },
  })
  const html = useMemo(() => textToHtml(text), [text])
  useEffect(() => { if (mode === 'whatsapp') { const r = quietReason(); setQuiet(r ? `${r}. Unless they asked you to message now, it’s kinder to send this ${quietEnds()}.` : null) } }, [mode])

  const sendEmail = () => {
    setMsg(null)
    start(async () => {
      if (!(await check.ensure({ subject, html }))) return
      const r = await sendBookingConfirmation({ id, subject, text })
      if (r.error) setMsg({ error: r.error })
      else { setMsg({ ok: `Sent to ${draft.to}. It’s in the Sent folder and on their timeline.` }); setMode(null); router.refresh() }
    })
  }
  const openedWa = () => {
    start(async () => {
      const r = await logBookingWhatsApp({ id, text: wa })
      if (r.error) setMsg({ error: r.error })
      else { setMsg({ ok: 'Noted on their timeline. Press send in WhatsApp.' }); router.refresh() }
    })
  }

  const s = draft.state
  return (
    <section className="card card-pad confirm-panel">
      <div className="cp-head">
        <h2>Let {who} know</h2>
        <div className="cp-buttons">
          <button type="button" className={`btn ${mode === 'email' ? 'btn-dark' : 'btn-ghost'}`} disabled={!!draft.emailBlocked} title={draft.emailBlocked ?? undefined} onClick={() => { setMode(mode === 'email' ? null : 'email'); setMsg(null) }}>✉ Email confirmation</button>
          <button type="button" className={`btn ${mode === 'whatsapp' ? 'btn-wa' : 'btn-ghost'}`} disabled={!!draft.waBlocked} title={draft.waBlocked ?? undefined} onClick={() => { setMode(mode === 'whatsapp' ? null : 'whatsapp'); setMsg(null) }}><WaIcon /> WhatsApp confirmation</button>
        </div>
      </div>
      <p className={`cp-state ${s.tone}`}>{s.text}{s.link ? <> <a href={s.link.href}>{s.link.label}</a></> : null}</p>
      {draft.emailBlocked || draft.waBlocked ? (
        <p className="cp-hint">{[draft.emailBlocked ? `Email: ${draft.emailBlocked}` : null, draft.waBlocked ? `WhatsApp: ${draft.waBlocked}` : null].filter(Boolean).join(' ')}</p>
      ) : null}
      {msg?.ok ? <p className="notice ok" role="status">{msg.ok}</p> : null}
      {msg?.error ? <p className="notice err" role="alert">{msg.error}</p> : null}

      {mode === 'email' ? (
        <div className="cp-body">
          <p className="cp-to">To <b>{draft.to}</b></p>
          <label className="field">Subject
            <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </label>
          <label className="field">Message
            <textarea className="textarea" rows={14} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          {check.panel({ subject, html })}
          <div className="cp-actions">
            <button type="button" className="btn btn-gold" onClick={sendEmail} disabled={pending || check.busy || !subject.trim() || !text.trim()}>{pending || check.busy ? 'Checking…' : 'Send email'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setMode(null)}>Close</button>
          </div>
        </div>
      ) : null}

      {mode === 'whatsapp' && draft.e164 ? (
        <div className="cp-body">
          <p className="cp-to">To <b>{draft.e164}</b></p>
          {quiet ? <p className="notice warn">{quiet}</p> : null}
          <label className="field">Message
            <textarea className="textarea" rows={9} value={wa} onChange={(e) => setWa(e.target.value)} />
          </label>
          <p className="cp-hint">This opens WhatsApp with the message filled in. Check it and press send there (words between *stars* show in bold). Use the office phone (07745 203146) or WhatsApp on this computer.</p>
          <div className="cp-actions">
            {wa.trim()
              ? <a className="btn btn-wa" href={waLink(draft.e164, wa.trim())} target="_blank" rel="noopener noreferrer" onClick={openedWa}><WaIcon /> Open WhatsApp</a>
              : <button type="button" className="btn btn-wa" disabled><WaIcon /> Open WhatsApp</button>}
            <button type="button" className="btn btn-ghost" onClick={() => setMode(null)}>Close</button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
