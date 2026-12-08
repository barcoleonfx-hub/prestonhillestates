import { sqliteTable, text, integer, real, index, primaryKey } from 'drizzle-orm/sqlite-core'

export const admins = sqliteTable('admins', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('admin'),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  phone: text('phone'),
  createdAt: text('created_at').notNull(),
  lastLoginAt: text('last_login_at'),
})

export const properties = sqliteTable(
  'properties',
  {
    id: text('id').primaryKey(),
    ref: text('ref').notNull().unique(),
    channel: text('channel').notNull().default('sale'),
    status: text('status').notNull().default('available'),
    published: integer('published', { mode: 'boolean' }).notNull().default(false),
    featured: integer('featured', { mode: 'boolean' }).notNull().default(false),
    headline: text('headline'),

    addressLine1: text('address_line1'),
    street: text('street'),
    locality: text('locality'),
    town: text('town'),
    postcode: text('postcode'),
    displayAddress: text('display_address'),
    latitude: real('latitude'),
    longitude: real('longitude'),

    price: integer('price'),
    priceQualifier: text('price_qualifier'),
    rentFrequency: text('rent_frequency'),
    deposit: integer('deposit'),
    availableFrom: text('available_from'),
    furnishing: text('furnishing'),
    letType: text('let_type'),
    minTenancyMonths: integer('min_tenancy_months'),

    propertyType: text('property_type'),
    newBuild: integer('new_build', { mode: 'boolean' }).notNull().default(false),
    tenure: text('tenure'),
    leaseYearsRemaining: integer('lease_years_remaining'),
    groundRent: integer('ground_rent'),
    serviceCharge: integer('service_charge'),
    sharedOwnership: integer('shared_ownership', { mode: 'boolean' }).notNull().default(false),

    bedrooms: integer('bedrooms'),
    bathrooms: integer('bathrooms'),
    receptions: integer('receptions'),
    floorAreaSqft: integer('floor_area_sqft'),

    councilTaxBand: text('council_tax_band'),
    epcCurrent: text('epc_current'),
    epcPotential: text('epc_potential'),

    parking: text('parking'),
    outsideSpace: text('outside_space'),
    heating: text('heating'),
    electricity: text('electricity'),
    water: text('water'),
    sewerage: text('sewerage'),
    broadband: text('broadband'),
    mobileSignal: text('mobile_signal'),
    construction: text('construction'),
    buildingSafety: text('building_safety'),
    restrictions: text('restrictions'),
    rightsEasements: text('rights_easements'),
    floodRisk: text('flood_risk'),
    planning: text('planning'),
    accessibility: text('accessibility'),

    summary: text('summary'),
    description: text('description'),
    keyFeatures: text('key_features', { mode: 'json' }).$type<string[]>(),

    videoUrl: text('video_url'),
    virtualTourUrl: text('virtual_tour_url'),

    negotiator: text('negotiator'),
    internalNotes: text('internal_notes'),

    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    publishedAt: text('published_at'),
    updatedBy: text('updated_by'),
  },
  (t) => [index('properties_published_idx').on(t.published, t.channel)],
)

export const rooms = sqliteTable(
  'rooms',
  {
    id: text('id').primaryKey(),
    propertyId: text('property_id').notNull().references(() => properties.id, { onDelete: 'cascade' }),
    position: integer('position').notNull().default(0),
    name: text('name').notNull(),
    dimensions: text('dimensions'),
    description: text('description'),
  },
  (t) => [index('rooms_property_idx').on(t.propertyId)],
)

export const media = sqliteTable(
  'media',
  {
    id: text('id').primaryKey(),
    propertyId: text('property_id').notNull().references(() => properties.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    storageKey: text('storage_key').notNull(),
    originalName: text('original_name'),
    contentType: text('content_type').notNull(),
    sizeBytes: integer('size_bytes'),
    caption: text('caption'),
    position: integer('position').notNull().default(0),
    isCover: integer('is_cover', { mode: 'boolean' }).notNull().default(false),
    status: text('status').notNull().default('pending'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('media_property_idx').on(t.propertyId, t.kind)],
)

export const enquiries = sqliteTable('enquiries', {
  id: text('id').primaryKey(),
  propertyId: text('property_id').references(() => properties.id, { onDelete: 'set null' }),
  kind: text('kind').notNull().default('viewing'),
  name: text('name').notNull(),
  phone: text('phone'),
  email: text('email'),
  message: text('message'),
  postcode: text('postcode'),
  intent: text('intent'),
  handled: integer('handled', { mode: 'boolean' }).notNull().default(false),
  contactId: text('contact_id'),
  source: text('source').notNull().default('website'),
  externalId: text('external_id'),
  outcome: text('outcome'),
  outcomeAt: text('outcome_at'),
  outcomeBy: text('outcome_by'),
  /** 'sales' or 'lettings' when set by hand; otherwise see enquirySide(). */
  side: text('side'),
  /** Sales or lettings read from the original email in the background (lib/enquiry-sort), and why. */
  autoSide: text('auto_side'),
  sideWhy: text('side_why'),
  sideCheckedAt: text('side_checked_at'),
  /** The valuation check: comparables staff found and the figure they settled on (JSON, see lib/valuation-check). */
  valuation: text('valuation'),
  /** When they last replied to an email we sent (see enquiryMessages). */
  lastReplyAt: text('last_reply_at'),
  createdAt: text('created_at').notNull(),
  /** The pipeline: new, contacted, engaged, viewing, offer, won, lost, dormant (see lib/lead-rules). */
  status: text('status').notNull().default('new'),
  ownerId: text('owner_id'),
  firstContactedAt: text('first_contacted_at'),
  lastInboundAt: text('last_inbound_at'),
  lastOutboundAt: text('last_outbound_at'),
  /** Where it came from: the advert or link (UTM), the page that sent them, the page they landed on, which form. */
  utmSource: text('utm_source'),
  utmMedium: text('utm_medium'),
  utmCampaign: text('utm_campaign'),
  referrer: text('referrer'),
  landingPage: text('landing_page'),
  leadMagnet: text('lead_magnet'),
  /** Automatic follow-ups (see lib/followup-rules): active, paused, stopped or done; the next step and when. */
  followupState: text('followup_state'),
  followupStep: integer('followup_step').notNull().default(0),
  /** The follow-up plan: null (standard), 'valuation' or 'after-visit' (lib/followup-rules). */
  followupPlan: text('followup_plan'),
  followupStartedAt: text('followup_started_at'),
  followupNextAt: text('followup_next_at'),
  followupNote: text('followup_note'),
})

/** The email conversation on an enquiry: what we sent ('out') and what they replied ('in'). */
export const enquiryMessages = sqliteTable(
  'enquiry_messages',
  {
    id: text('id').primaryKey(),
    enquiryId: text('enquiry_id').notNull().references(() => enquiries.id, { onDelete: 'cascade' }),
    messageId: text('message_id'),
    direction: text('direction').notNull(), // in | out
    subject: text('subject'),
    body: text('body'),
    fromAddr: text('from_addr'),
    via: text('via'), // portal | mailbox (sent from Apple Mail) | email
    sentBy: text('sent_by'),
    sentAt: text('sent_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('enquiry_messages_enquiry_idx').on(t.enquiryId, t.sentAt)],
)
export type EnquiryMessage = typeof enquiryMessages.$inferSelect

/** Our own copy of places buyers care about across the patch (OpenStreetMap), filled square by square. */
export const areaPlaces = sqliteTable('area_places', {
  id: text('id').primaryKey(),
  square: text('square').notNull(),
  kind: text('kind').notNull(),
  name: text('name').notNull(),
  lat: real('lat').notNull(),
  lon: real('lon').notNull(),
  tags: text('tags'),
})

/** Answers from outside services (places near a postcode, sale history, energy certificates), kept for a while. */
export const lookupCache = sqliteTable('lookup_cache', {
  key: text('key').primaryKey(),
  data: text('data').notNull(),
  fetchedAt: text('fetched_at').notNull(),
})

/** A private link to a valuation booklet for its owner, and when they opened it. */
export const bookletShares = sqliteTable('booklet_shares', {
  token: text('token').primaryKey(),
  bookletId: text('booklet_id').notNull(),
  createdAt: text('created_at').notNull(),
  views: integer('views').notNull().default(0),
  firstViewAt: text('first_view_at'),
  lastViewAt: text('last_view_at'),
})

/** What staff changed on a valuation booklet (JSON of the changed fields only). */
export const booklets = sqliteTable('booklets', {
  id: text('id').primaryKey(),
  data: text('data').notNull(),
  updatedBy: text('updated_by'),
  updatedAt: text('updated_at').notNull(),
})

/**
 * The OnTheMarket Market Appraisal Guide uploaded for a report (lib/otm-guide), the facts read from it (with staff's
 * corrections), the guide price staff set, and when the report was finalised: only a finalised report is sent.
 */
export const reportGuides = sqliteTable('report_guides', {
  bookletId: text('booklet_id').primaryKey(),
  fileName: text('file_name').notNull(),
  data: text('data').notNull(),
  asking: integer('asking'),
  low: integer('low'),
  high: integer('high'),
  /** 'sales' or 'lettings': a price set for a sale isn't a rent. */
  priceFor: text('price_for'),
  uploadedBy: text('uploaded_by'),
  uploadedAt: text('uploaded_at').notNull(),
  finalisedBy: text('finalised_by'),
  finalisedAt: text('finalised_at'),
})

/**
 * Everything an agent does or decides (lib/agents): a letter prepared, a message sent or held, a prompt raised, with
 * what the sense-check found. The Director's daily email and each agent's page are built from it.
 */
export const agentActions = sqliteTable('agent_actions', {
  id: text('id').primaryKey(),
  agent: text('agent').notNull(),
  enquiryId: text('enquiry_id'),
  kind: text('kind').notNull(),
  status: text('status').notNull(),
  title: text('title').notNull(),
  detail: text('detail'),
  checks: text('checks'),
  createdAt: text('created_at').notNull(),
  doneAt: text('done_at'),
  doneBy: text('done_by'),
  /** For a held action: what it would send (JSON), so staff can approve, edit or reject it. */
  payload: text('payload'),
})

export const aiUsage = sqliteTable('ai_usage', {
  id: text('id').primaryKey(),
  at: text('at').notNull(),
  model: text('model').notNull(),
  purpose: text('purpose').notNull(),
  /** 1 when an agent made the call (counts against the agents' monthly budget); 0 for staff tools. */
  agent: integer('agent').notNull().default(0),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  costUsd: real('cost_usd').notNull().default(0),
})

export const enquiryNotes = sqliteTable(
  'enquiry_notes',
  {
    id: text('id').primaryKey(),
    enquiryId: text('enquiry_id').notNull().references(() => enquiries.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdBy: text('created_by').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('enquiry_notes_enquiry_idx').on(t.enquiryId, t.createdAt)],
)

export const appointments = sqliteTable(
  'appointments',
  {
    id: text('id').primaryKey(),
    kind: text('kind').notNull().default('viewing'),
    propertyId: text('property_id').references(() => properties.id, { onDelete: 'set null' }),
    address: text('address'),
    startsAt: text('starts_at').notNull(),
    durationMin: integer('duration_min').notNull().default(30),
    staffId: text('staff_id').notNull().references(() => admins.id),
    contactName: text('contact_name'),
    contactPhone: text('contact_phone'),
    contactEmail: text('contact_email'),
    notes: text('notes'),
    status: text('status').notNull().default('scheduled'),
    reminderMin: integer('reminder_min').notNull().default(30),
    /** When the Valuation agent emailed the client to confirm, and the day before. */
    clientConfirmedAt: text('client_confirmed_at'),
    clientRemindedAt: text('client_reminded_at'),
    /** How the confirmation went: 'auto' (the agent emailed it), 'held' (the agent's waiting for approval), 'email' or 'whatsapp' (staff, by hand). */
    clientConfirmedVia: text('client_confirmed_via'),
    remindedAt: text('reminded_at'),
    cancelReason: text('cancel_reason'),
    outcome: text('outcome'),
    outcomeInterest: text('outcome_interest'),
    outcomeNotes: text('outcome_notes'),
    outcomeNext: text('outcome_next'),
    outcomeAt: text('outcome_at'),
    outcomeBy: text('outcome_by'),
    enquiryId: text('enquiry_id').references(() => enquiries.id, { onDelete: 'set null' }),
    contactId: text('contact_id'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('appointments_start_idx').on(t.startsAt), index('appointments_staff_idx').on(t.staffId, t.status)],
)

export const notifications = sqliteTable('notifications', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  appointmentId: text('appointment_id').references(() => appointments.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  body: text('body'),
  createdBy: text('created_by'),
  createdAt: text('created_at').notNull(),
  targetAdminId: text('target_admin_id'),
  taskId: text('task_id'),
  enquiryId: text('enquiry_id'),
})

export const notificationReads = sqliteTable('notification_reads', {
  notificationId: text('notification_id').notNull(),
  adminId: text('admin_id').notNull(),
  readAt: text('read_at').notNull(),
})

export const emailLog = sqliteTable('email_log', {
  id: text('id').primaryKey(),
  toAddr: text('to_addr').notNull(),
  subject: text('subject').notNull(),
  status: text('status').notNull(),
  error: text('error'),
  appointmentId: text('appointment_id'),
  createdAt: text('created_at').notNull(),
})

export const contacts = sqliteTable(
  'contacts',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    phone: text('phone'),
    phoneNorm: text('phone_norm'),
    phone2: text('phone2'),
    email: text('email'),
    emailNorm: text('email_norm'),
    roles: text('roles').notNull().default(''),
    source: text('source'),
    areas: text('areas'),
    minBeds: integer('min_beds'),
    maxPrice: integer('max_price'),
    position: text('position'),
    address: text('address'),
    notes: text('notes'),
    ownerId: text('owner_id').references(() => admins.id, { onDelete: 'set null' }),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    doNotContact: integer('do_not_contact', { mode: 'boolean' }).notNull().default(false),
    marketingOptOut: integer('marketing_opt_out', { mode: 'boolean' }).notNull().default(false),
    wantedType: text('wanted_type'),
    lastContactAt: text('last_contact_at'),
    /** +447700900123: worked out from their phone number. */
    phoneE164: text('phone_e164'),
    /** When they ticked "email me" / "WhatsApp me", and on which form. Null: not given (or withdrawn). */
    emailOptInAt: text('email_opt_in_at'),
    whatsappOptInAt: text('whatsapp_opt_in_at'),
    consentSource: text('consent_source'),
    /** They said STOP on WhatsApp (or asked us not to message them there): no WhatsApp until they opt in again. */
    whatsappStoppedAt: text('whatsapp_stopped_at'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('contacts_phone_idx').on(t.phoneNorm), index('contacts_email_idx').on(t.emailNorm), index('contacts_last_idx').on(t.lastContactAt)],
)

/** Client reviews copied from Google, for the website. category: 'sales' | 'lettings' | 'general'. */
export const reviews = sqliteTable('reviews', {
  id: text('id').primaryKey(),
  author: text('author').notNull(),
  rating: integer('rating').notNull(),
  text: text('text').notNull(),
  reviewedOn: text('reviewed_on'),
  category: text('category').notNull().default('general'),
  source: text('source').notNull().default('google'),
  shown: integer('shown', { mode: 'boolean' }).notNull().default(true),
  createdBy: text('created_by'),
  createdAt: text('created_at').notNull(),
})
export type ReviewRow = typeof reviews.$inferSelect

/** What a registered tenant is looking for; matching new lets are emailed to them automatically. */
export const tenantAlerts = sqliteTable('tenant_alerts', {
  contactId: text('contact_id').primaryKey().references(() => contacts.id, { onDelete: 'cascade' }),
  maxRent: integer('max_rent'),
  minBeds: integer('min_beds'),
  areas: text('areas'), // JSON list of places, e.g. ["Kenton","Wembley"]
  moveBy: text('move_by'),
  pets: integer('pets', { mode: 'boolean' }).notNull().default(false),
  furnishing: text('furnishing'),
  notes: text('notes'),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  lastSentAt: text('last_sent_at'),
})
export type TenantAlert = typeof tenantAlerts.$inferSelect

export const propertyEmails = sqliteTable(
  'property_emails',
  {
    id: text('id').primaryKey(),
    propertyId: text('property_id').notNull().references(() => properties.id, { onDelete: 'cascade' }),
    contactId: text('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    email: text('email').notNull(),
    subject: text('subject').notNull(),
    status: text('status').notNull(),
    error: text('error'),
    sentBy: text('sent_by'),
    sentAt: text('sent_at').notNull(),
  },
  (t) => [index('property_emails_property_idx').on(t.propertyId, t.contactId)],
)

export const campaigns = sqliteTable('campaigns', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  template: text('template'),
  audience: text('audience').notNull(),
  content: text('content').notNull(),
  status: text('status').notNull().default('draft'), // draft, sending, paused, sent, cancelled
  total: integer('total').notNull().default(0),
  sent: integer('sent').notNull().default(0),
  failed: integer('failed').notNull().default(0),
  lastError: text('last_error'),
  createdBy: text('created_by'),
  startedBy: text('started_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  startedAt: text('started_at'),
  finishedAt: text('finished_at'),
})
export type Campaign = typeof campaigns.$inferSelect

export const campaignRecipients = sqliteTable(
  'campaign_recipients',
  {
    campaignId: text('campaign_id').notNull().references(() => campaigns.id, { onDelete: 'cascade' }),
    contactId: text('contact_id').notNull(),
    email: text('email').notNull(),
    status: text('status').notNull().default('queued'), // queued, sent, failed, skipped
    error: text('error'),
    sentAt: text('sent_at'),
  },
  (t) => [primaryKey({ columns: [t.campaignId, t.contactId] }), index('campaign_recipients_status_idx').on(t.status, t.campaignId)],
)

export const calls = sqliteTable(
  'calls',
  {
    id: text('id').primaryKey(),
    contactId: text('contact_id').notNull().references(() => contacts.id, { onDelete: 'cascade' }),
    direction: text('direction').notNull().default('in'),
    callerType: text('caller_type').notNull(),
    propertyId: text('property_id').references(() => properties.id, { onDelete: 'set null' }),
    notes: text('notes'),
    nextStep: text('next_step').notNull(),
    createdBy: text('created_by').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('calls_contact_idx').on(t.contactId, t.createdAt), index('calls_created_idx').on(t.createdAt)],
)

export const tasks = sqliteTable(
  'tasks',
  {
    id: text('id').primaryKey(),
    contactId: text('contact_id').references(() => contacts.id, { onDelete: 'cascade' }),
    callId: text('call_id').references(() => calls.id, { onDelete: 'set null' }),
    kind: text('kind').notNull().default('callback'),
    title: text('title').notNull(),
    dueAt: text('due_at').notNull(),
    assignedTo: text('assigned_to').notNull().references(() => admins.id),
    doneAt: text('done_at'),
    doneBy: text('done_by'),
    doneNote: text('done_note'),
    notifiedAt: text('notified_at'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('tasks_open_idx').on(t.assignedTo, t.doneAt, t.dueAt), index('tasks_contact_idx').on(t.contactId)],
)

export const auditLog = sqliteTable('audit_log', {
  id: text('id').primaryKey(),
  adminId: text('admin_id').notNull(),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: text('entity_id').notNull(),
  detail: text('detail'),
  at: text('at').notNull(),
})

export const jobs = sqliteTable('jobs', {
  name: text('name').primaryKey(),
  lastRunAt: text('last_run_at').notNull(),
  detail: text('detail'),
})

export type Contact = typeof contacts.$inferSelect
export type Call = typeof calls.$inferSelect
export type Task = typeof tasks.$inferSelect
export type Admin = typeof admins.$inferSelect
export type Appointment = typeof appointments.$inferSelect
export type Property = typeof properties.$inferSelect
export type Media = typeof media.$inferSelect
export type Room = typeof rooms.$inferSelect
export type Enquiry = typeof enquiries.$inferSelect

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
})

export const mailThreads = sqliteTable('mail_threads', {
  id: text('id').primaryKey(),
  subject: text('subject').notNull(),
  normSubject: text('norm_subject').notNull(),
  counterpart: text('counterpart'),
  counterpartName: text('counterpart_name'),
  area: text('area').notNull(),
  kind: text('kind'),
  /** pending (waiting for our reply) · replied · done (marked dealt with) · info (no reply expected) · promo */
  status: text('status').notNull(),
  firstAt: text('first_at').notNull(),
  lastAt: text('last_at').notNull(),
  lastInAt: text('last_in_at'),
  lastOutAt: text('last_out_at'),
  messageCount: integer('message_count').notNull().default(0),
  doneAt: text('done_at'),
  doneBy: text('done_by'),
  contactId: text('contact_id'),
})

export const mailMessages = sqliteTable('mail_messages', {
  id: text('id').primaryKey(),
  messageId: text('message_id').notNull().unique(),
  threadId: text('thread_id').notNull().references(() => mailThreads.id, { onDelete: 'cascade' }),
  direction: text('direction').notNull(), // in | out
  fromAddr: text('from_addr'),
  fromName: text('from_name'),
  replyTo: text('reply_to'),
  toAddrs: text('to_addrs'),
  ccAddrs: text('cc_addrs'),
  subject: text('subject'),
  sentAt: text('sent_at').notNull(),
  snippet: text('snippet'),
  body: text('body'),
  inReplyTo: text('in_reply_to'),
  refs: text('refs'),
  area: text('area').notNull(),
  kind: text('kind'),
  promo: integer('promo', { mode: 'boolean' }).notNull().default(false),
  needsReply: integer('needs_reply', { mode: 'boolean' }).notNull().default(false),
  unsubscribe: text('unsubscribe'),
  unsubscribePost: integer('unsubscribe_post', { mode: 'boolean' }).notNull().default(false),
  attachments: integer('attachments').notNull().default(0),
  via: text('via'), // portal | mailbox
  sentBy: text('sent_by'),
  createdAt: text('created_at').notNull(),
})

export type MailThread = typeof mailThreads.$inferSelect
export type MailMessage = typeof mailMessages.$inferSelect

export const soldPrices = sqliteTable('sold_prices', {
  id: text('id').primaryKey(),
  price: integer('price').notNull(),
  soldOn: text('sold_on').notNull(), // YYYY-MM-DD
  postcode: text('postcode').notNull(),
  outward: text('outward').notNull(), // HA3
  sector: text('sector').notNull(), // HA3 0
  type: text('type').notNull(), // D detached, S semi, T terraced, F flat
  newBuild: integer('new_build', { mode: 'boolean' }).notNull().default(false),
  tenure: text('tenure'), // F freehold, L leasehold
  paon: text('paon'),
  saon: text('saon'),
  street: text('street'),
  locality: text('locality'),
  town: text('town'),
})
export type SoldPrice = typeof soldPrices.$inferSelect

export const addressCache = sqliteTable('address_cache', {
  postcode: text('postcode').primaryKey(),
  source: text('source').notNull(), // paf (Royal Mail, via Ideal Postcodes) | land-registry
  addresses: text('addresses').notNull(), // JSON array of address lines (without the postcode)
  fetchedAt: text('fetched_at').notNull(),
})

export const knownAddresses = sqliteTable('known_addresses', {
  postcode: text('postcode').notNull(),
  line: text('line').notNull(),
  lastYear: integer('last_year').notNull(),
}, (t) => [primaryKey({ columns: [t.postcode, t.line] })])

export const postcodeGeo = sqliteTable('postcode_geo', {
  postcode: text('postcode').primaryKey(),
  e: integer('e').notNull(), // OS grid easting, metres
  n: integer('n').notNull(), // OS grid northing, metres
})

/** One-off emails staff write and address themselves (another agent, an investor, a solicitor). */
export const tailoredEmails = sqliteTable('tailored_emails', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  template: text('template'),
  recipients: text('recipients').notNull().default(''),
  content: text('content').notNull(),
  status: text('status').notNull().default('draft'), // draft, sent
  sent: integer('sent').notNull().default(0),
  failed: integer('failed').notNull().default(0),
  /** Who it went to and whether each worked: [{ email, name, ok, error, at }]. */
  results: text('results'),
  createdBy: text('created_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  sentAt: text('sent_at'),
})
export type TailoredEmail = typeof tailoredEmails.$inferSelect

/** Pictures in those emails, served at /email-img/<id>. */
export const emailImages = sqliteTable('email_images', {
  id: text('id').primaryKey(),
  storageKey: text('storage_key').notNull(),
  contentType: text('content_type').notNull(),
  width: integer('width'),
  height: integer('height'),
  sizeBytes: integer('size_bytes'),
  originalName: text('original_name'),
  createdBy: text('created_by'),
  createdAt: text('created_at').notNull(),
})

/** Status changes, consent, WhatsApp messages opened from the portal, imports: the rest of a lead's timeline. */
export const leadEvents = sqliteTable('lead_events', {
  id: text('id').primaryKey(),
  enquiryId: text('enquiry_id'),
  contactId: text('contact_id'),
  kind: text('kind').notNull(),
  detail: text('detail'),
  createdBy: text('created_by'),
  createdAt: text('created_at').notNull(),
})

/** Every consent given or withdrawn, with the wording shown and where. */
export const consents = sqliteTable('consents', {
  id: text('id').primaryKey(),
  contactId: text('contact_id'),
  enquiryId: text('enquiry_id'),
  channel: text('channel').notNull(), // email | whatsapp
  granted: integer('granted', { mode: 'boolean' }).notNull(),
  wording: text('wording'),
  source: text('source'),
  createdAt: text('created_at').notNull(),
})

/** Anonymous counts of things done on the website, such as tapping a WhatsApp button. No personal details. */
export const siteEvents = sqliteTable('site_events', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  page: text('page'),
  detail: text('detail'),
  createdAt: text('created_at').notNull(),
})

/** Each follow-up step on a lead: sent, skipped (and why), failed, done by hand, or missed. */
export const followupLog = sqliteTable('followup_log', {
  id: text('id').primaryKey(),
  enquiryId: text('enquiry_id').notNull(),
  step: text('step').notNull(),
  channel: text('channel').notNull(),
  status: text('status').notNull(),
  detail: text('detail'),
  createdBy: text('created_by'),
  createdAt: text('created_at').notNull(),
})

/** Reconnect emails to leads who went quiet: queued, then sent (or skipped, or failed) in the background. */
export const reconnects = sqliteTable('reconnects', {
  id: text('id').primaryKey(),
  enquiryId: text('enquiry_id').notNull(),
  status: text('status').notNull(), // queued | sent | skipped | failed
  detail: text('detail'),
  queuedBy: text('queued_by'),
  createdAt: text('created_at').notNull(),
  sentAt: text('sent_at'),
})

/** Property emails: a letter on our letterhead, with an optional property box and attachments (lib/letter-email). */
export const letters = sqliteTable('letters', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  content: text('content').notNull(),
  toMode: text('to_mode').notNull().default('one'), // one | list | groups
  oneContactId: text('one_contact_id'),
  oneEmail: text('one_email'),
  oneName: text('one_name'),
  recipients: text('recipients').notNull().default(''),
  audience: text('audience'),
  attachments: text('attachments').notNull().default('[]'),
  status: text('status').notNull().default('draft'), // draft | sending | sent
  total: integer('total').notNull().default(0),
  sent: integer('sent').notNull().default(0),
  failed: integer('failed').notNull().default(0),
  lastError: text('last_error'),
  createdBy: text('created_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  sentAt: text('sent_at'),
})
export type Letter = typeof letters.$inferSelect

export const letterRecipients = sqliteTable('letter_recipients', {
  letterId: text('letter_id').notNull(),
  email: text('email').notNull(),
  name: text('name').notNull().default(''),
  contactId: text('contact_id'),
  status: text('status').notNull().default('queued'), // queued | sent | failed | skipped
  error: text('error'),
  sentAt: text('sent_at'),
}, (t) => [primaryKey({ columns: [t.letterId, t.email] })])

/** Shop window display sheets: what staff changed on a property's card (see lib/window-card). */
export const windowCards = sqliteTable('window_cards', {
  propertyId: text('property_id').primaryKey(),
  data: text('data').notNull(),
  updatedBy: text('updated_by'),
  updatedAt: text('updated_at').notNull(),
})

/** A printing of valuation letters (lib/postal-letters). */
export const pageViews = sqliteTable('page_views', {
  id: text('id').primaryKey(),
  path: text('path').notNull(),
  source: text('source'),
  device: text('device').notNull(),
  visitor: text('visitor').notNull(),
  at: text('at').notNull(),
})

export const qrScans = sqliteTable('qr_scans', {
  id: text('id').primaryKey(),
  code: text('code').notNull(),
  who: text('who').notNull(),
  at: text('at').notNull(),
})

export const letterBatches = sqliteTable('letter_batches', {
  id: text('id').primaryKey(),
  sender: text('sender').notNull(),
  beforeText: text('before_text').notNull(),
  afterText: text('after_text').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
  postedAt: text('posted_at'),
  postedBy: text('posted_by'),
})

/** One printed letter: who to, the address as printed, and when it was posted. */
export const postalLetters = sqliteTable('postal_letters', {
  id: text('id').primaryKey(),
  batchId: text('batch_id').notNull(),
  enquiryId: text('enquiry_id').notNull(),
  contactId: text('contact_id'),
  name: text('name').notNull(),
  address: text('address').notNull(),
  home: text('home'),
  createdAt: text('created_at').notNull(),
  postedAt: text('posted_at'),
})

/** Whether a conversation from an unknown sender is real, a sales pitch or spam (decided once, by Claude). */
export const mailTriage = sqliteTable('mail_triage', {
  threadId: text('thread_id').primaryKey(),
  verdict: text('verdict').notNull(), // real | pitch | spam
  reason: text('reason'),
  at: text('at').notNull(),
})

/** A reply the night shift drafted for an email waiting on us (staff edit and send it, or bin it). */
export const replyDrafts = sqliteTable('reply_drafts', {
  id: text('id').primaryKey(),
  threadId: text('thread_id').notNull(),
  /** The email it answers (their latest): a newer one from them makes this draft out of date. */
  forMessageId: text('for_message_id').notNull(),
  /** Whose it is (from the briefing names), or null for anyone. */
  person: text('person'),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  /** What a person must check or fill in before it goes. */
  checkNote: text('check_note'),
  checks: text('checks'),
  status: text('status').notNull(), // ready | sent | dismissed | stale
  createdAt: text('created_at').notNull(),
  doneAt: text('done_at'),
  doneBy: text('done_by'),
})

/** Something staff promised in an email, and whether it was kept. */
export const promises = sqliteTable('promises', {
  id: text('id').primaryKey(),
  messageId: text('message_id').notNull(),
  threadId: text('thread_id').notNull(),
  person: text('person'),
  toName: text('to_name'),
  toAddr: text('to_addr'),
  promise: text('promise').notNull(),
  dueDate: text('due_date'),
  status: text('status').notNull(), // open | kept | dropped
  sentAt: text('sent_at').notNull(),
  createdAt: text('created_at').notNull(),
  keptAt: text('kept_at'),
})

/** A call made with the personalised call script (lib/call-script): answers, notes and how it ended. */
export const callSessions = sqliteTable('call_sessions', {
  id: text('id').primaryKey(),
  enquiryId: text('enquiry_id').notNull().references(() => enquiries.id, { onDelete: 'cascade' }),
  adminId: text('admin_id').notNull(),
  /** Question key → what they said (JSON). */
  answers: text('answers').notNull().default('{}'),
  /** Steps ticked off (JSON array of step keys). */
  ticks: text('ticks').notNull().default('[]'),
  notes: text('notes').notNull().default(''),
  /** Null while the call is going on; then booked | callback | later | spoke | no-answer | lost | dnc. */
  outcome: text('outcome'),
  detail: text('detail'),
  callId: text('call_id'),
  startedAt: text('started_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  finishedAt: text('finished_at'),
}, (t) => [index('call_sessions_enquiry_idx').on(t.enquiryId, t.startedAt)])

/** The Viewing agent (lib/viewing-agent): a buyer invited to pick a viewing time, what they chose, and staff's answer. */
export const viewingRequests = sqliteTable('viewing_requests', {
  id: text('id').primaryKey(),
  enquiryId: text('enquiry_id').notNull().references(() => enquiries.id, { onDelete: 'cascade' }),
  propertyId: text('property_id').notNull(),
  /** The private link's key (/viewing/<token>). */
  token: text('token').notNull(),
  /** invited (emailed the link) | requested (they picked a time) | confirmed | declined (another time suggested or closed) */
  status: text('status').notNull(),
  startsAt: text('starts_at'),
  /** Their position: JSON { position, buying, aip }. */
  answers: text('answers'),
  phone: text('phone'),
  note: text('note'),
  appointmentId: text('appointment_id'),
  invitedAt: text('invited_at').notNull(),
  requestedAt: text('requested_at'),
  decidedAt: text('decided_at'),
  decidedBy: text('decided_by'),
}, (t) => [index('viewing_requests_enquiry_idx').on(t.enquiryId), index('viewing_requests_status_idx').on(t.status, t.requestedAt)])
