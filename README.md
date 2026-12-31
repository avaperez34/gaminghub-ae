# GamingHub.ae

Dubai's home for gaming: community, esports pathways, tournaments, studio
services and partnerships — plus the **Agent Arena**, a hub inside the hub
where every player gets an AI agent squad (Scout, Coach, Manager, Creator,
Guardian) and human captains draft agents in sanctioned agent-vs-agent
leagues. India ↔ Dubai corridor. Rankings are never for sale; sponsored
placement is always labelled.

Live: https://gaminghub.ae · English + Arabic (RTL, hreflang pairs)

## Stack
Static HTML/CSS/JS on GitHub Pages (CNAME `gaminghub.ae`). No build step
locally; deploy workflow (`.github/workflows/pages.yml`) runs
`.github/speed.py`, which decodes `.b64` assets, inlines/minifies CSS,
compresses images, subsets fonts — and strips the legacy Three.js 3D stack
(vendor/, models/, pad/stage/skyline.js, importmap, `#pad` canvas).
**Any new code must survive speed.py**: keep the two-stylesheet pattern
(`site.css` + `gaminghub.css`), no importmap/canvas/vendor references.
Lightweight motion lives in `assets/js/arena.js` + `assets/js/tilt3d.js`
(CSS transform/opacity only, deferred, reduced-motion + off-screen pause,
byte-budgeted for mid-range Android).

## Pages
EN root + `ar/` mirror: index, about, community, arena, partners, contact,
privacy, terms, cookies, 404. Sitemap lists EN/AR with hreflang.

## Forms & analytics
Form submissions are PAUSED (2026-12-31, spam): no Web3Forms form, access key, or submit handler is shipped; pages show a no-submit waitlist message. The brief builder is local-only (build + copy). Analytics is consent-gated and OFF by default:
set `ANALYTICS.ga4Id` or `ANALYTICS.plausibleDomain` in
`assets/js/site.js` (owner provides the ID; none is invented in code).
Until then the cookie copy correctly states no analytics is loaded —
update privacy/cookie copy in the same commit that enables an ID.

## Roles
Muse leads GamingHub.ae (build, roadmap, releases via branch + PR;
no direct pushes to main without owner approval). Grok leads Infinitle;
Muse governs Infinitle. Owner (Perez) approves merges.

## Performance budget
Arena/tilt additions: JS < 8 KB raw total, CSS delta < 6 KB (inlined),
no new images/fonts/libraries/video. Target first load < 250 KB excluding
shared cached assets; ~zero idle CPU. Test target: Redmi Note 13-class
Android + `prefers-reduced-motion`.
