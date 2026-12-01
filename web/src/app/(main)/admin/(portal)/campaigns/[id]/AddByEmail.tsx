'use client'

import { useEffect, useState, useTransition } from 'react'
import { addPeopleByEmail, loadAdded, type Added } from '../../../campaign-actions'

/** "Add someone by email": people put on this campaign by hand, whatever the filters above say. */
export function AddByEmail({ ids, onChange, ro }: { ids: string[]; onChange: (ids: string[]) => void; ro: boolean }) {
  const [people, setPeople] = useState<Added[]>([])
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null)
  const [pending, start] = useTransition()

  useEffect(() => {
    if (!ids.length) { setPeople([]); return }
    if (ids.every((id) => people.some((p) => p.id === id)) && people.length === ids.length) return
    loadAdded(ids).then(setPeople).catch(() => {})
  }, [ids]) // eslint-disable-line react-hooks/exhaustive-deps

  function add() {
    if (!email.trim()) { setMsg({ error: 'Type an email address first.' }); return }
    start(async () => {
      const r = await addPeopleByEmail(email, name).catch(() => ({ added: [] as Added[], errors: ['Couldn’t reach the portal.'] }))
      const fresh = r.added.filter((p) => !ids.includes(p.id))
      if (fresh.length) {
        setPeople((cur) => [...cur, ...fresh])
        onChange([...ids, ...fresh.map((p) => p.id)])
      }
      const dup = r.added.length - fresh.length
      setMsg(r.errors.length ? { error: r.errors.join(' ') } : { ok: fresh.length ? `Added ${fresh.map((p) => p.email).join(', ')}.` : dup ? 'Already added.' : '' })
      if (!r.errors.length) { setEmail(''); setName('') }
    })
  }
  const remove = (id: string) => { setPeople((cur) => cur.filter((p) => p.id !== id)); onChange(ids.filter((x) => x !== id)) }

  return (
    <div className="cmp-addmail">
      <span className="flabel">Add someone by email</span>
      {!ro ? (
        <div className="cmp-addmail-row">
          <input className="input" type="text" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} placeholder="name@example.com" aria-label="Email address" />
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (optional)" aria-label="Their name" maxLength={120} />
          <button type="button" className="btn btn-gold btn-sm" disabled={pending} onClick={add}>{pending ? 'Adding…' : 'Add'}</button>
        </div>
      ) : null}
      {msg?.error ? <p className="cmp-addmail-err" role="alert">{msg.error}</p> : msg?.ok ? <p className="cmp-addmail-ok" role="status">{msg.ok}</p> : null}
      {people.length ? (
        <ul className="cmp-addmail-list">
          {people.map((p) => (
            <li key={p.id} className={p.blocked ? 'blocked' : ''}>
              <span><b>{p.name}</b> {p.email}{p.blocked ? <em> · {p.blocked}</em> : null}</span>
              {!ro ? <button type="button" aria-label={`Take ${p.email} off`} onClick={() => remove(p.id)}>✕</button> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="cmp-addmail-hint">You can paste several addresses at once. They get it whatever the boxes above say. Someone new is added to your contacts. Only add people who’d expect to hear from you; anyone who unsubscribed or is marked do not contact can’t be added.</p>
    </div>
  )
}
