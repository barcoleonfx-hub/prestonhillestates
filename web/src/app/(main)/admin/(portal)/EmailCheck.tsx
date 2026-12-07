'use client'

import { useEffect, useRef, useState } from 'react'
import type { EditableField, ReviewResult } from '@/lib/email-check'
import { aiReview } from '../ai-actions'

type Ctx = { propertyId?: string | null; enquiryId?: string | null; contactId?: string | null }
type Email = { subject: string; preheader?: string; html: string }
/** The parts of the email staff can edit, and how to put new words into them. */
export type Editable = { fields: EditableField[]; apply: (values: Record<string, string>) => void }

/** The email as the reader sees it, in plain text, and its links (for the check). */
function readable(html: string): { text: string; links: string[] } {
  const links = [...new Set([...html.matchAll(/href="([^"#][^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, '&')))]
  const stripped = html
    .replace(/<(style|head|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|h[1-6]|li|table)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<td[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
  const el = document.createElement('textarea')
  el.innerHTML = stripped
  const text = el.value.split('\n').map((l) => l.replace(/[ \t ]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return { text, links }
}
const hashOf = (e: Email) => { const s = `${e.subject}\u0001${e.preheader ?? ''}\u0001${e.html}`; let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h) }
const typing = () => { const a = document.activeElement as HTMLElement | null; return !!a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes((a as HTMLInputElement).type)) || a.isContentEditable) }

/** At most this many checks start on their own per email (a prefilled template, or one picked from a list). */
const AUTO_MAX = 3

/**
 * The check before an email goes, in one AI read that also makes the corrections:
 * - A prefilled email is checked (and corrected) by itself in the background, so it's ready before Send.
 * - Send on an email that's already been checked sends it straight away (no second check).
 * - Send on an email changed since: one quick check, corrections made, and it waits for you to look. The next Send
 *   sends it, without checking again.
 */
export function useEmailCheck(ctx: Ctx, what: string, edit?: Editable) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<(ReviewResult & { before: Record<string, string> }) | { error: string } | null>(null)
  const checked = useRef('') // the version that's been checked (and corrected): Send sends it as it is
  const latest = useRef<Email | null>(null)
  const accept = useRef(false) // corrections were just put in: the version they make counts as checked
  const reviewedOnSend = useRef(false) // Send already checked once: the next Send sends
  const autoRuns = useRef(0)
  const inFlight = useRef<Promise<boolean> | null>(null)
  const editRef = useRef(edit)
  editRef.current = edit
  const [, setTick] = useState(0)

  async function review(email: Email): Promise<boolean> {
    if (inFlight.current) return inFlight.current
    const go = (async () => {
      setBusy(true)
      const { text, links } = readable(email.html)
      const fields = (editRef.current?.fields ?? []).filter((f) => f.key)
      const r = await aiReview({ what, subject: email.subject, preheader: email.preheader ?? '', text, links, fields, propertyId: ctx.propertyId ?? null, enquiryId: ctx.enquiryId ?? null, contactId: ctx.contactId ?? null })
        .catch(() => ({ error: 'The check couldn’t be reached.' }))
      setBusy(false)
      checked.current = hashOf(email)
      if ('error' in r) { setResult(r); return false }
      const before = Object.fromEntries(fields.filter((f) => r.changes.some((c) => c.key === f.key)).map((f) => [f.key, f.value]))
      if (r.changes.length && editRef.current) { accept.current = true; editRef.current.apply(Object.fromEntries(r.changes.map((c) => [c.key, c.value]))) }
      setResult({ ...r, before })
      return r.ready && !r.changes.length
    })()
    inFlight.current = go
    try { return await go } finally { inFlight.current = null }
  }

  // After each change: corrections just made count as checked; otherwise, once the email has settled (and nobody's
  // typing in it), a prefilled email is checked in the background, a few times at most.
  useEffect(() => {
    const email = latest.current
    if (!email) return
    const h = hashOf(email)
    if (accept.current) { accept.current = false; checked.current = h; return }
    if (h === checked.current || inFlight.current || autoRuns.current >= AUTO_MAX || !editRef.current) return
    const t = setTimeout(() => {
      const now = latest.current
      if (!now || hashOf(now) !== h || h === checked.current || inFlight.current) return
      if (typing()) { setTick((x) => x + 1); return } // a fresh render looks again in a moment, once they've finished
      autoRuns.current++
      void review(now)
    }, 2500)
    return () => clearTimeout(t)
  })

  /** Before sending: true to go ahead. */
  async function ensure(email: Email): Promise<boolean> {
    // A background check is finishing: use it (if it corrected anything, they look first; the next Send sends).
    if (inFlight.current) { const ok = await inFlight.current; reviewedOnSend.current = true; return ok }
    const h = hashOf(email)
    if (h === checked.current || reviewedOnSend.current) return true // checked, or already checked once on Send
    reviewedOnSend.current = true
    return review(email)
  }

  function undo() {
    if (!editRef.current || !result || 'error' in result) return
    accept.current = true
    editRef.current.apply(result.before)
    setResult({ ...result, changes: [], done: [], before: {} })
  }

  const panel = (email: Email) => {
    latest.current = email
    const r = result
    return (
      <div className="ec">
        {busy ? <p className="ec-busy">Checking the email and correcting anything that needs it… (about 15 seconds)</p>
          : !r ? (
            <button type="button" className="ec-run" onClick={() => { autoRuns.current = AUTO_MAX; void review(email) }}>✓ Check this email</button>
          ) : 'error' in r ? (
            <p className="ec-err">{r.error} Press Send to send it without the check.</p>
          ) : (
            <div className={`ec-box${r.ready && !r.changes.length ? ' ok' : r.changes.length ? ' fixed' : ''}`}>
              <p className="ec-sum">
                <b>{r.changes.length ? '✓ Checked and corrected.' : r.ready ? '✓ Checked:' : 'Before it goes:'}</b>{' '}
                {r.changes.length ? 'Have a look at the preview, then press Send. It won’t check again.' : r.summary}
              </p>
              {r.done.length ? <ul className="ec-list done">{r.done.map((d, i) => <li key={i}><span className="ec-tag ok">Done</span> {d}</li>)}</ul> : null}
              {r.left.length ? (
                <>
                  <p className="ec-sub">To do yourself (these come from the listing or how the email is built, not its wording):</p>
                  <ul className="ec-list">{r.left.map((x, i) => <li key={i}><span className="ec-tag consider">To do</span> <b>{x.where}:</b> {x.todo}</li>)}</ul>
                </>
              ) : null}
              {!r.changes.length && !r.left.length && r.issues.length ? (
                <ul className="ec-list">{r.issues.map((x, i) => <li key={i}><span className={`ec-tag ${x.severity}`}>{x.severity === 'fix' ? 'Fix' : 'Consider'}</span> <b>{x.where}:</b> {x.problem} <span className="ec-fix">→ {x.suggestion}</span></li>)}</ul>
              ) : null}
              {r.changes.length ? <p className="ec-actions"><button type="button" className="ec-run" onClick={undo}>↶ Undo the corrections</button></p> : null}
            </div>
          )}
      </div>
    )
  }
  return { ensure, busy, panel }
}
