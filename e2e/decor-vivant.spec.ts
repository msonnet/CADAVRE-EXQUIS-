import { test, expect, type Page } from '@playwright/test'

/**
 * Le cadavre collé de l'accueil — « L'affiche », `docs/direction-artistique.md`.
 *
 * Une tête, un corps, des jambes, trois gravures du domaine public bout à
 * bout. Il change avec l'ambiance (« je veux que le changement ait lieu à
 * chaque changement d'ambiance ») ; en toucher un morceau en tire un autre —
 * la règle du jeu, avant d'avoir lu une règle.
 *
 * Il remplace les quatre motifs animés (le disque, la lune, la carpe, la
 * clef), retirés avec l'ancien accueil le 31 décembre 2026.
 */

async function accueil(page: Page, graine = 50) {
  await page.addInitScript(g => {
    const d = new Date()
    const jour = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    localStorage.setItem('cadavre-ambiance', JSON.stringify({ graine: g, jour }))
    localStorage.setItem('cadavre-onboarding-done', '1')
  }, graine)
  await page.route(u => u.hostname.endsWith('supabase.co'), r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  await page.route('**/api/**', r => r.fulfill({ status: 500, body: '{}' }))
  await page.goto('/')
  const s = page.getByLabel(/Entrer dans le jeu|Enter the game/)
  await s.click({ timeout: 4000 }).catch(() => {})
  await s.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
}

const cadavre = (page: Page) => page.locator('[data-cadavre]')
const morceaux = async (page: Page) => (await cadavre(page).getAttribute('data-cadavre'))!.split(' ')
const papier = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--reve-bg').trim())

test('trois gravures chargées, bout à bout, muettes pour le lecteur d’écran', async ({ page }) => {
  await accueil(page)
  const images = cadavre(page).locator('img')
  await expect(images).toHaveCount(3)
  for (let i = 0; i < 3; i++) {
    await expect.poll(() => images.nth(i).evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth)).toBeGreaterThan(0)
  }
  await expect(cadavre(page)).toHaveAttribute('aria-hidden', 'true')
  const boites = await images.evaluateAll(l => l.map(e => e.getBoundingClientRect()).map(r => ({ haut: r.top, bas: r.bottom })))
  // Chaque morceau chevauche le suivant : le cadavre ne se démembre pas.
  expect(boites[0].bas).toBeGreaterThan(boites[1].haut)
  expect(boites[1].bas).toBeGreaterThan(boites[2].haut)
})

test('toucher un morceau en tire un autre, et lui seul', async ({ page }) => {
  await accueil(page)
  const avant = await morceaux(page)
  const corps = cadavre(page).locator('img').nth(1)
  await expect.poll(() => corps.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth)).toBeGreaterThan(0)
  const b = (await corps.boundingBox())!
  await page.mouse.click(b.x + b.width * 0.5, b.y + b.height * 0.55)
  await expect.poll(async () => (await morceaux(page))[1]).not.toBe(avant[1])
  const apres = await morceaux(page)
  expect(apres[0]).toBe(avant[0])
  expect(apres[2]).toBe(avant[2])
  // On n'a pas quitté l'accueil pour autant.
  await expect(page).toHaveURL(/\/$/)
})

test('une nouvelle ambiance amène toujours un autre papier et un autre cadavre', async ({ page }) => {
  await accueil(page)
  let avant = (await morceaux(page)).join(' '), fond = await papier(page)
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Tirer une nouvelle ambiance' }).click()
    await expect(cadavre(page)).not.toHaveAttribute('data-cadavre', avant, { timeout: 4000 })
    await expect.poll(() => papier(page), `tirage ${i + 1}`).not.toBe(fond)
    avant = (await morceaux(page)).join(' '); fond = await papier(page)
  }
})

test('la tête hoche ; sous mouvement réduit, elle est posée', async ({ page }) => {
  await accueil(page)
  const anim = () => page.locator('.cadavre-tete').first().evaluate(e => getComputedStyle(e).animationName)
  expect(await anim()).toBe('cadavre-hoche')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await anim()).toBe('none')
})

test('les mouvements restent sur l’accueil : ailleurs, rien ne hoche', async ({ page }) => {
  await accueil(page)
  for (const url of ['/reglages', '/aide', '/config', '/bibliotheque']) {
    await page.goto(url)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 8000 })
    await expect(page.locator('.cadavre-tete'), url).toHaveCount(0)
  }
})
