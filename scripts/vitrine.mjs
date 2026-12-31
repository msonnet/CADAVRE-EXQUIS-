/**
 * La vitrine : l'aperçu d'un lien partagé (`public/og-image.png`) et les trois
 * captures montrées à l'installation (`public/screenshots/`).
 *
 *   npx vite --port 4173 --strictPort &
 *   PW_CHROMIUM=/opt/pw-browsers/chromium node scripts/vitrine.mjs
 *
 * Tout vient du jeu lui-même : les captures sont ses vrais écrans, l'aperçu
 * prend ses polices et ses gravures. À relancer quand le visage change.
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const BASE = process.env.BASE ?? 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM })

async function apercu() {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.goto(BASE + '/privacy', { waitUntil: 'networkidle' })
  await page.setContent(`<!doctype html><html><head><base href="${BASE}/"><link rel="stylesheet" href="/src/polices.css?direct"><style>
    body{margin:0;width:1200px;height:630px;overflow:hidden;background:#eb5f2c;color:#0b0a08;position:relative}
    h1{font:900 196px/.82 'Bodoni Moda';letter-spacing:-.045em;margin:0;position:absolute;left:44px;top:104px}
    p{font:400 34px/1 'League Gothic';margin:0;position:absolute;left:56px;right:56px;top:34px;display:flex;justify-content:space-between;border-bottom:9px solid;padding-bottom:14px}
    i{font:italic 400 41px/1.2 'Bodoni Texte';position:absolute;left:58px;bottom:36px;width:760px}
    img{position:absolute}
  </style></head><body>
    <img src="/gravures/jambes-homard.webp" style="width:225px;left:884px;top:455px">
    <img src="/gravures/tete-poisson.webp" style="width:300px;left:856px;top:88px;clip-path:inset(0 0 21% 0)">
    <img src="/gravures/corps-reveil.webp" style="width:236px;left:896px;top:272px">
    <p><span>Un jeu d’écriture et de dessin, à plusieurs mains</span><span>1925 – 2026</span></p>
    <h1>Cadavre<br>exquis</h1>
    <i>Écris un morceau sans voir les autres. À la fin, on déplie la feuille.</i>
  </body></html>`, { waitUntil: 'networkidle' })
  await page.evaluate(() => Promise.all(['900 60px "Bodoni Moda"', 'italic 400 40px "Bodoni Texte"', '400 40px "League Gothic"'].map(f => document.fonts.load(f, 'Éà'))))
  await page.waitForTimeout(300)
  await page.screenshot({ path: 'public/og-image.png' })
  await page.close()
}

async function capture(chemin, sortie, graine, preparer) {
  const page = await browser.newPage({ viewport: { width: 390, height: 693 }, deviceScaleFactor: 540 / 390, locale: 'fr-FR', reducedMotion: 'reduce' })
  page.on('console', m => { if (m.type() === 'error') console.error(chemin, m.text().slice(0, 900)) })
  await page.route(u => u.hostname.endsWith('supabase.co'), r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  await page.route(u => u.pathname.startsWith('/api/'), r => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }))
  await page.addInitScript(g => {
    localStorage.setItem('cadavre-onboarding-done', '1'); localStorage.setItem('langue', 'fr')
    let s = g * 2654435761 >>> 0
    Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  }, graine)
  await page.goto(BASE + chemin, { waitUntil: 'networkidle' })
  await page.getByLabel(/Entrer dans le jeu/).click({ timeout: 3000 }).catch(() => {})
  await page.waitForTimeout(900)
  if (preparer) await preparer(page)
  await page.screenshot({ path: `public/screenshots/${sortie}.png` })
  await page.close()
}

const semer = async page => {
  await page.evaluate(async () => {
    const b = await new Promise((ok, ko) => { const r = indexedDB.open('cadavre-exquis'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error) })
    await new Promise((ok, ko) => {
      const tx = b.transaction('poemes', 'readwrite')
      tx.objectStore('poemes').put({ id: 'vitrine', titre: null, structureId: 'phrase-etoffee', mode: 'standard', visibilite: 'aveugle',
        cases: ['le vernis', 'craquelé', 'avale', 'une lampe', 'sourde'].map((texte, i) => ({ numero: i + 1, texte, auteur: 'humain', fonction: 'x', consigne: 'x', ts: 1 })),
        dateCreation: Date.now(), dateModification: Date.now() })
      tx.oncomplete = ok; tx.onerror = () => ko(tx.error)
    })
  })
  await page.evaluate(() => { history.pushState({}, '', '/bibliotheque/vitrine'); dispatchEvent(new PopStateEvent('popstate')) })
  await page.waitForTimeout(1200)
}

await Promise.all([
  apercu(),
  capture('/', 'accueil', 50),
  capture('/bibliotheque', 'poeme', 50, semer),
  capture('/config', 'table', 7),
])
await browser.close()
