// Zoopla's Valuation Tool (free with our Zoopla membership), set up the way Zoopla's integration guide says:
// their loader runs as the page loads, and opens the tool from any element with the `zt-ovt-button` class, with
// nothing else attached to it. So this is plain server-rendered markup with no script of our own on the button.
// Leads it collects come to us by email as Zoopla valuation enquiries, which the portal turns into valuation leads.
const ZOOPLA_KEY = '9e502cbc-4f47-4b60-94bf-c6ecf9eaf1ee'
const SRC = `https://www.zoopla.co.uk/resource/widgetiframeloader/?key=${ZOOPLA_KEY}`

export function ZooplaEstimate() {
  return (
    <div className="vx-zoopla">
      <p>Just want a quick number first?</p>
      <button type="button" title="Get your instant online valuation" className="btn ghost zt-ovt-button">Zoopla’s instant online estimate</button>
      <p className="vx-zoopla-note">Provided by Zoopla. For a figure you can plan around, book a free visit.</p>
      {/* After the button, so it's there whether the loader looks straight away or once the page has loaded. */}
      <script src={SRC} type="text/javascript" />
    </div>
  )
}
