// Loaded by the service worker. detectTech runs inside the page itself, where a site's own
// globals are visible, so it must not use anything from outside its body.
function detectTech() {
  const w = window, d = document;
  const has = (sel) => { try { return !!d.querySelector(sel); } catch { return false; } };
  const key = (el, re) => { try { return !!el && Object.keys(el).some((k) => re.test(k)); } catch { return false; } };
  const src = [...d.scripts].map((s) => s.src).join(' ') + ' ' + [...d.querySelectorAll('link[href]')].map((l) => l.href).join(' ');
  const sample = [...d.querySelectorAll('body, body > *, body > * > *, body > * > * > *')].slice(0, 400);
  const cls = [...d.querySelectorAll('[class]')].slice(0, 1500).map((e) => e.getAttribute('class')).join(' ');
  const root = getComputedStyle(d.documentElement);
  const cssVar = (v) => root.getPropertyValue(v).trim() !== '';
  const generator = d.querySelector('meta[name=generator i]')?.content || '';
  const count = (re) => (cls.match(re) || []).length;

  const checks = {
    // Frameworks
    'Next.js': () => w.__NEXT_DATA__ || w.next?.version || /\/_next\//.test(src),
    Nuxt: () => w.__NUXT__ || w.$nuxt || has('#__nuxt'),
    Gatsby: () => w.___gatsby || has('#___gatsby'),
    Remix: () => w.__remixContext || w.__reactRouterContext,
    Astro: () => has('astro-island, [data-astro-cid]') || /^astro/i.test(generator),
    React: () => sample.some((e) => key(e, /^__react(Fiber|Container|Props)/)) || has('[data-reactroot]'),
    Preact: () => sample.some((e) => '__k' in e && '__e' in (e.__k || {})),
    Vue: () => w.__VUE__ || sample.some((e) => e.__vue_app__ || e.__vue__) || /\bdata-v-[0-9a-f]{8}/.test(d.body.innerHTML.slice(0, 200000)),
    Angular: () => has('[ng-version]') || w.ng?.getComponent,
    AngularJS: () => w.angular?.version,
    Svelte: () => w.__svelte || /\bsvelte-[a-z0-9]{5,7}\b/.test(cls),
    SvelteKit: () => Object.keys(w).some((k) => /^__sveltekit/.test(k)),
    Solid: () => w._$HY,
    Qwik: () => has('[q\\:container]'),
    Lit: () => w.litElementVersions,
    'Alpine.js': () => w.Alpine,
    htmx: () => w.htmx,
    jQuery: () => w.jQuery?.fn?.jquery,
    // Styling
    'Tailwind CSS': () => cssVar('--tw-ring-color') || cssVar('--tw-ring-shadow') || (count(/(^|\s)(sm|md|lg|hover|focus):[a-z]/g) > 5 && count(/(^|\s)(flex|grid|px-\d|py-\d|text-(sm|lg|xl))(\s|$)/g) > 10),
    Bootstrap: () => cssVar('--bs-body-font-family') || w.bootstrap || /bootstrap(\.min)?\.css/.test(src),
    'Material UI': () => /\bMui[A-Z]\w+-root\b/.test(cls),
    'Chakra UI': () => cssVar('--chakra-colors-gray-500') || /\bchakra-/.test(cls),
    'Ant Design': () => count(/\bant-(btn|layout|row|menu)\b/g) > 0,
    'Radix UI': () => has('[data-radix-collection-item], [data-radix-popper-content-wrapper], [id^="radix-"]'),
    Bulma: () => /bulma(\.min)?\.css/.test(src),
    'styled-components': () => has('style[data-styled]') || w.__styled_components__,
    Emotion: () => has('style[data-emotion]'),
    // Motion and 3D
    GSAP: () => w.gsap || w.TweenMax,
    'three.js': () => w.__THREE__ || w.THREE,
    Lenis: () => d.documentElement.classList.contains('lenis') || w.lenis,
    // Platforms
    WordPress: () => /\/wp-(content|includes)\//.test(src) || /^wordpress/i.test(generator),
    Shopify: () => w.Shopify,
    Webflow: () => w.Webflow || has('html[data-wf-site]'),
    Framer: () => has('[data-framer-name], #__framer-badge-container') || /^framer/i.test(generator),
    Wix: () => w.wixBiSession || /^wix/i.test(generator),
    Squarespace: () => w.Squarespace || w.Static?.SQUARESPACE_CONTEXT,
    Ghost: () => /^ghost/i.test(generator),
    Hugo: () => /^hugo/i.test(generator),
    Jekyll: () => /^jekyll/i.test(generator),
    Docusaurus: () => has('#__docusaurus') || /^docusaurus/i.test(generator),
    Drupal: () => w.Drupal || /^drupal/i.test(generator),
  };
  return Object.keys(checks).filter((name) => { try { return !!checks[name](); } catch { return false; } });
}
