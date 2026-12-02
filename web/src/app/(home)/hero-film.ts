// The homepage hero film. "preston-road" is the original (Preston Road station, 1960 to today). "moving-day" is a
// quiet local street at dusk, its windows lighting up one by one until one home glows brightest. It plays once
// (a little faster than filmed); when it ends it holds on the last frame and the logo (a house held in an open
// hand) fades in over it and stays. The logo is drawn by the page, not the video, so it's always sharp.
//
// To switch on the moving-day film, put moving-day-1280.mp4, moving-day-854.mp4, moving-day-poster.jpg and
// moving-day-last.jpg in public/video, then set HERO_FILM below.
export const HERO_FILM: 'preston-road' | 'moving-day' = 'moving-day'
const V = 1 // bump when the video files change, so browsers fetch the new ones

const FIGURE = `<figure class="hero-film hf-keys" id="heroKeysFig">
          <video id="heroKeys" muted playsinline autoplay preload="auto" poster="/video/moving-day-poster.jpg?v=${V}" aria-label="A quiet residential street at dusk, its windows lighting up one by one until one home glows warmly">
            <source src="/video/moving-day-854.mp4?v=${V}" type="video/mp4" media="(max-width: 700px)"/>
            <source src="/video/moving-day-1280.mp4?v=${V}" type="video/mp4"/>
          </video>
          <div class="hf-reveal" aria-hidden="true">
            <svg viewBox="0 0 100 100"><use href="#ph-logo"/></svg>
            <span class="hf-name">Preston Hill Estates</span>
            <span class="hf-since">Since 2004</span>
          </div>
        </figure>`

const SCRIPT = `(function () {
  var v = document.getElementById('heroKeys'); if (!v) return;
  var fig = document.getElementById('heroKeysFig');
  // Reduced motion: no film, just its last frame with the logo.
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    v.removeAttribute('autoplay'); v.pause(); v.poster = '/video/moving-day-last.jpg?v=${V}'; fig.classList.add('reveal'); return;
  }
  // A touch quicker than filmed, so the slow zoom-in moves along a little faster.
  v.defaultPlaybackRate = 1.15; v.playbackRate = 1.15;
  v.addEventListener('play', function () { v.playbackRate = 1.15; });
  // Plays once: at the end it stays on the last frame (the home glowing) and the logo comes in and stays.
  v.addEventListener('ended', function () { fig.classList.add('reveal'); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { if (v.paused && !v.ended && !fig.classList.contains('reveal')) v.play().catch(function () {}); } else v.pause(); });
  }).observe(v);
})();`

/** The homepage markup with the moving-day film in place of the original (and the badge, now in the film, removed). */
export function withHeroFilm(html: string): { html: string; script: string | null } {
  if (HERO_FILM !== 'moving-day') return { html, script: null }
  const out = html
    .replace(/<figure class="hero-film">[\s\S]*?<\/figure>/, FIGURE)
    .replace(/<div class="seal seal-badge"[\s\S]*?<\/svg>\s*<\/div>\s*<\/div>/, '')
  return { html: out, script: SCRIPT }
}
