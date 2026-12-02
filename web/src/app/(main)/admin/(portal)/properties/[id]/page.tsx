import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { displayAddressFor, staffAddressFor, getProperty, slugFor } from '@/lib/properties'
import { deleteProperty } from '../../../actions'
import { PropertyEditor } from './PropertyEditor'
import { DeleteButton } from './DeleteButton'
import { PropertyMatches } from './PropertyMatches'
import { PropertyEnquiries } from './PropertyEnquiries'
import { ready } from '@/db/client'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Edit property' }

export default async function EditPropertyPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  await ready()
  const { id } = await params
  const p = await getProperty(id)
  if (!p) notFound()
  const address = staffAddressFor(p) || displayAddressFor(p)

  return (
    <>
      <div className="page-head">
        <div>
          <Link href="/admin/properties" style={{ fontSize: '0.84rem', color: 'var(--faint)', textDecoration: 'none' }}>← All properties</Link>
          <h1 style={{ marginTop: 6 }}>{address || 'New property'}</h1>
          <p className="sub">
            {p.ref} · {p.channel === 'let' ? 'To let' : 'For sale'} · Last saved{' '}
            {new Date(p.updatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
            {p.updatedBy ? ` by ${p.updatedBy}` : ''}
          </p>
        </div>
        <div className="actions">
          <a className="btn btn-gold" href={`/admin/window/${p.id}`}>Window display sheet</a>
          {p.published ? (
            <a className="btn btn-ghost" href={`/properties/${slugFor(p)}`} target="_blank" rel="noreferrer">View on website</a>
          ) : null}
          <form action={deleteProperty}>
            <input type="hidden" name="id" value={p.id} />
            <DeleteButton />
          </form>
        </div>
      </div>
      <nav className="pe-jump" aria-label="On this page">
        <a href="#enquiries">Enquiries</a><a href="#matches">Other applicants to call</a><a href="#details">Property details</a>
      </nav>
      <div style={{ marginBottom: 22 }}>
        <PropertyEnquiries property={p} />
      </div>
      <div style={{ marginBottom: 22 }}>
        <PropertyMatches property={p} />
      </div>
      <div id="details" />
      <PropertyEditor property={p} />
    </>
  )
}
