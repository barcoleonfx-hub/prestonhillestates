'use client'

import { useRef, useState } from 'react'

// Zoopla's Valuation Tool (free with our Zoopla membership). Leads it collects come to us by email as Zoopla
// valuation enquiries, which the portal already turns into valuation leads.
//
// Zoopla's code is only loaded when someone clicks, so nothing from Zoopla runs (and no Zoopla cookie is set) for
// visitors who don't use it. Zoopla's loader opens its widget from any element with the `zt-ovt-button` class, and
// asks that nothing else is attached to that element, so the class sits on a hidden button of its own: our button
// loads the code, then presses that one.
const ZOOPLA_KEY = '9e502cbc-4f47-4b60-94bf-c6ecf9eaf1ee'
const SRC = `https://www.zoopla.co.uk/resource/widgetiframeloader/?key=${ZOOPLA_KEY}`

export function ZooplaEstimate() {
  const hidden = useRef<HTMLButtonElement>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle')

  function open() {
    const press = () => hidden.current?.click()
    if (document.querySelector(`script[data-zoopla-ovt]`)) { press(); return }
    setState('loading')
    const s = document.createElement('script')
    s.src = SRC
    s.type = 'text/javascript'
    s.dataset.zooplaOvt = '1'
    s.onload = () => { setState('idle'); setTimeout(press, 50) }
    s.onerror = () => { s.remove(); setState('failed') }
    document.head.appendChild(s)
  }

  return (
    <div className="vx-zoopla">
      <p>Just want a quick number first?</p>
      <button type="button" className="btn ghost" onClick={open} disabled={state === 'loading'}>{state === 'loading' ? 'Opening…' : 'Zoopla’s instant online estimate'}</button>
      <button ref={hidden} type="button" title="Get your instant online valuation" className="zt-ovt-button vx-zoopla-hook" aria-hidden="true" tabIndex={-1}>Instant Online Valuation</button>
      {state === 'failed' ? <p className="vx-zoopla-note" role="alert">Zoopla’s tool didn’t load. Book your free valuation above, or call us on 020 8904 9005.</p> : <p className="vx-zoopla-note">Provided by Zoopla. For a figure you can plan around, book a free visit.</p>}
    </div>
  )
}
