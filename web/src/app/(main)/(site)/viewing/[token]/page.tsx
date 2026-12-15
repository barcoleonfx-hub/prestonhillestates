import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { viewingPage } from '@/lib/viewing-agent'
import { ViewingPicker } from './ViewingPicker'
import { sized } from '@/lib/media-size'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Book a viewing · Preston Hill Estates', robots: { index: false, follow: false } }

/** The private page a buyer reaches from our email: pick a viewing time and tell us a little about their position. */
export default async function ViewingBookingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const v = await viewingPage(token)
  if (!v) notFound()
  return (
    <div className="wrap vb">
      <div className="vb-home">
        {v.home.photo ? <img src={sized(v.home.photo, 800)} alt="" /> : null}
        <div>
          <div className="vb-kicker">Book a viewing</div>
          <h1>{v.home.label}</h1>
          <p className="vb-price">{v.home.price}</p>
          <a href={v.home.url}>See the full details</a>
        </div>
      </div>
      {v.status === 'unavailable' ? (
        <div className="vb-card"><h2>This home isn’t available to view any more</h2><p>Call us on <a href="tel:+442089049005">020 8904 9005</a> and we’ll help you find another.</p></div>
      ) : v.status === 'confirmed' ? (
        <div className="vb-card"><h2>Your viewing is confirmed{v.picked ? ` for ${v.picked.when}` : ''}</h2><p>We’ve emailed you the details. To change it, reply to that email or call us on <a href="tel:+442089049005">020 8904 9005</a>.</p></div>
      ) : (
        <ViewingPicker token={token} first={v.first} phone={v.phone ?? ''} days={v.days} pending={v.status === 'requested' ? v.picked?.when ?? null : null} />
      )}
    </div>
  )
}
