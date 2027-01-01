import { test, expect, type Page } from '@playwright/test'

/**
 * Rien ne reste d'un écran à l'autre, et rien ne passe sous l'encoche.
 *
 * Relevé par l'auteur sur son iPhone, le 1er janvier : « Commencer » flottait
 * au milieu des préparatifs du dessin. Le guide, une fois fermé, laissait sa
 * hauteur dans `--coach`, et toutes les barres d'action du jeu restaient
 * perchées jusqu'au rechargement. Aucun parcours ne le voyait : ils
 * rechargeaient chaque écran, et un navigateur n'a pas d'encoche.
 *
 * Ici on ne recharge jamais, et l'encoche est posée par les variables que
 * lit le jeu (`--safe-area-inset-*`).
 */

const HAUT = 59, BAS = 34, CLAVIER = 336
test.use({ viewport: { width: 393, height: 852 } })

async function telephone(page: Page, haut = HAUT, bas = BAS) {
  await page.addInitScript(({ h, b }) => {
    const poser = () => {
      document.documentElement.style.setProperty('--safe-area-inset-top', `${h}px`)
      document.documentElement.style.setProperty('--safe-area-inset-bottom', `${b}px`)
    }
    if (document.documentElement) poser()
    else new MutationObserver((_, o) => { if (document.documentElement) { poser(); o.disconnect() } }).observe(document, { childList: true })
    // Le clavier d'iOS ne réduit que la fenêtre VISIBLE.
    const vv = window.visualViewport!
    let pris = 0
    Object.defineProperty(vv, 'height', { configurable: true, get: () => innerHeight - pris })
    Object.assign(window, { ouvrirClavier: (n: number) => { pris = n; vv.dispatchEvent(new Event('resize')) } })
  }, { h: haut, b: bas })
  await page.route(u => u.hostname.endsWith('supabase.co'), r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
}

const jour = (etat: object) => ({
  status: 200, contentType: 'application/json',
  body: JSON.stringify({ jour: '2026-12-31', echo: 'poches', rang: 12, mains: 11, monVers: null, scelle: false, ...etat }),
})

async function entrer(page: Page, url: string) {
  await page.goto(url)
  const s = page.getByLabel(/Entrer dans le jeu|Enter the game/)
  await s.click({ timeout: 4000 }).catch(() => {})
  await s.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
}

/** Change d'écran dans l'application, sans la recharger. */
async function aller(page: Page, url: string) {
  await page.evaluate(u => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')) }, url)
  await page.waitForTimeout(700)
}

/** L'écart entre la barre et le bas de l'écran, au début et à la fin de la page. */
const ecarts = (page: Page) => page.evaluate(async () => {
  const l: number[] = []
  for (const part of [0, 0.5, 1]) {
    scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * part)
    await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)))
    l.push(Math.round(innerHeight - document.querySelector('.barre-action')!.getBoundingClientRect().bottom))
  }
  scrollTo(0, 0)
  return l
})

test('le guide fermé, aucune barre ne reste perchée', async ({ page }) => {
  await telephone(page)
  await page.route('**/api/**', r => r.fulfill({ status: 500, body: '{}' }))
  await entrer(page, '/')
  await expect(page).toHaveURL(/decouverte/)
  await page.getByRole('button', { name: /^Écrire/ }).click()

  const guide = page.getByRole('dialog', { name: /Guide/ })
  await expect(guide).toBeVisible()
  // Ouvert, il porte la barre : elle se pose juste au-dessus.
  await expect.poll(() => page.evaluate(() => {
    const b = document.querySelector('.barre-action')!.getBoundingClientRect()
    const g = document.querySelector('.papillon')!.getBoundingClientRect()
    return Math.round(Math.abs(b.bottom - g.top))
  })).toBeLessThanOrEqual(1)

  await page.getByRole('button', { name: 'Passer', exact: true }).click()
  await expect(guide).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--coach'))).toBe('')
  for (const url of ['/config-dessin', '/config', '/atelier', '/online']) {
    await aller(page, url)
    expect(await ecarts(page), url).toEqual([0, 0, 0])
  }
})

test('quitter la page pendant le guide rend aussi la place', async ({ page }) => {
  await telephone(page)
  await page.route('**/api/**', r => r.fulfill({ status: 500, body: '{}' }))
  await entrer(page, '/')
  await page.getByRole('button', { name: /^Écrire/ }).click()
  await expect(page.getByRole('dialog', { name: /Guide/ })).toBeVisible()
  await aller(page, '/config-dessin')
  expect(await ecarts(page)).toEqual([0, 0, 0])
})

test('le poème du jour : l’action au bas de la page, avant et après avoir écrit', async ({ page }) => {
  await telephone(page)
  await page.addInitScript(() => localStorage.setItem('cadavre-onboarding-done', '1'))
  let etat: object = {}
  await page.route('**/api/jour**', r => r.fulfill(jour(etat)))
  await page.route('**/rest/v1/jour_chaines**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"id":"c1","jour":"2026-12-30","amorce":"le sel"}' }))
  await page.route('**/rest/v1/jour_vers**', r => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify([1, 2, 3].map(rang => ({ rang, texte: 'la porte bat dans le grenier', pseudo: 'Nadja', voix: false, voix_nom: null, main_id: 'a' }))),
  }))
  await entrer(page, '/poeme-du-jour')
  await expect(page.getByRole('button', { name: /^Donner/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Déplier le poème' })).toBeVisible()
  expect(await ecarts(page)).toEqual([0, 0, 0])

  etat = { monVers: { rang: 12, texte: 'un bouton roule sous l’armoire' } }
  await entrer(page, '/poeme-du-jour')
  await expect(page.getByRole('button', { name: /^En attendant/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Déplier le poème' })).toBeVisible()
  expect(await ecarts(page)).toEqual([0, 0, 0])
})

// Le petit iPhone n'a pas d'encoche, mais 667 points de haut dont 260 pour le clavier.
for (const [nom, w, h, clavier, haut, bas] of [['petit', 375, 667, 260, 20, 0], ['courant', 393, 852, CLAVIER, HAUT, BAS]] as const) {
  for (const langue of ['fr', 'en']) {
    test(`clavier ouvert, l’action reste au-dessus des touches (${nom}, ${langue})`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h })
      await telephone(page, haut, bas)
      await page.addInitScript(l => { localStorage.setItem('cadavre-onboarding-done', '1'); localStorage.setItem('langue', l) }, langue)
      await page.route('**/api/jour**', r => r.fulfill(jour({})))
      const basDuMot = async () => {
        await expect(page.getByRole('textbox').first()).toBeVisible()
        await page.evaluate(n => (window as unknown as { ouvrirClavier: (n: number) => void }).ouvrirClavier(n), clavier)
        await page.waitForTimeout(400)
        return page.evaluate(() => Math.round(document.querySelector('.barre-action .action-mot')!.getBoundingClientRect().bottom))
      }
      await entrer(page, '/poeme-du-jour')
      await expect(page.locator('html')).toHaveAttribute('lang', langue)
      expect(await basDuMot(), 'le poème du jour').toBeLessThanOrEqual(h - clavier)
      await entrer(page, '/online')
      expect(await basDuMot(), 'le nom de plume').toBeLessThanOrEqual(h - clavier)
    })
  }
}

test('la page qui défile passe sous l’heure, jamais par-dessus', async ({ page }) => {
  await telephone(page)
  await page.addInitScript(() => localStorage.setItem('cadavre-onboarding-done', '1'))
  await entrer(page, '/config')
  const bande = await page.evaluate(() => {
    const s = getComputedStyle(document.querySelector('.safe-top')!, '::before')
    return { hauteur: s.height, position: s.position, fond: s.backgroundColor, page: getComputedStyle(document.body).backgroundColor, rang: +s.zIndex }
  })
  expect(bande.hauteur).toBe(`${HAUT}px`)
  expect(bande.position).toBe('fixed')
  expect(bande.fond).toBe(bande.page)
  expect(bande.rang).toBeGreaterThan(12)
})
