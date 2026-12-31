import { test, expect, type Page } from '@playwright/test'
import { ESSAI_OFFERT, ENCRIER_HEBDO } from '../src/lib/reserves'

/**
 * L'encrier, expliqué avant le refus et non pendant.
 *
 * Ce que ces tests gardent : qu'un joueur puisse apprendre CE QUI EST
 * COMPTÉ sans avoir à se le faire refuser. La réserve d'essai n'était
 * lisible que dans les Réglages (lot 13, corrigé sous les boutons) ; le
 * dispositif entier — l'encrier, l'essai, le flacon, l'abonnement — ne l'était nulle
 * part.
 *
 * Et une chose qu'aucun autre test ne peut garder : que les nombres
 * annoncés dans les Règles soient CEUX du code. Écrits en toutes lettres
 * dans la prose, ils promettaient encore cinq illustrations le jour où la
 * réserve est passée à deux.
 */

async function ouvrirAide(page: Page) {
  await page.addInitScript(() => localStorage.setItem('cadavre-onboarding-done', '1'))
  await page.goto('/aide')
  await page.waitForLoadState('networkidle')
  const s = page.getByLabel(/Entrer dans le jeu|Enter the game/)
  await s.click({ timeout: 4000 }).catch(() => {})
  await s.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(900)
  await page.getByRole('button', { name: /encrier|inkwell/i }).first().click()
  await page.waitForTimeout(700)
}

test('les Règles disent ce qui est compté, et ce qui ne l’est pas', async ({ page }) => {
  await ouvrirAide(page)

  // L'ordre compte : le gratuit d'abord. C'est l'essentiel du jeu.
  await expect(page.getByText(/CE QUI NE COÛTE RIEN/i)).toBeVisible()
  await expect(page.getByText(/CE QUI EST COMPTÉ/i)).toBeVisible()

  const vu = await page.evaluate(() => document.body.innerText)
  const rien = vu.toUpperCase().indexOf('CE QUI NE COÛTE RIEN')
  const compte = vu.toUpperCase().indexOf('CE QUI EST COMPTÉ')
  expect(rien, 'le gratuit s’annonce avant le payant').toBeLessThan(compte)
  expect(rien, 'le gratuit est bien écrit').toBeGreaterThan(-1)
})

test('les quatre réserves y sont, et le flacon avec', async ({ page }) => {
  await ouvrirAide(page)
  // L'apostrophe est DROITE dans la source et typographique ailleurs dans
  // l'app : on accepte les deux plutôt que de figer un caractère qui se
  // corrigera un jour.
  for (const titre of [/^L['’]essai, une fois/i, /^L['’]encrier se remplit/i, /^Le flacon/i, /^L['’]abonnement/i]) {
    await expect(page.getByText(titre).first()).toBeVisible()
  }
})

test('les nombres annoncés sont ceux du code', async ({ page }) => {
  await ouvrirAide(page)
  const vu = await page.evaluate(() => document.body.innerText)

  expect(vu).toContain(
    `${ESSAI_OFFERT.images} illustrations, ${ESSAI_OFFERT.parties} parties avec les voix, ${ESSAI_OFFERT.lectures} lectures`,
  )
  expect(vu).toContain(`${ENCRIER_HEBDO.parties} partie avec les voix te revient chaque semaine`)
})

test('aucun prix n’est cité — le magasin seul les connaît', async ({ page }) => {
  // Un prix écrit en dur vieillit mal et ment à qui vit ailleurs : la devise
  // et le montant viennent du magasin, au moment de l'achat.
  await ouvrirAide(page)
  const vu = await page.evaluate(() => document.body.innerText)
  const section = vu.slice(vu.toUpperCase().indexOf('CE QUI NE COÛTE RIEN'))
  expect(section, 'pas de montant dans les Règles').not.toMatch(/\d+[,.]\d{2}\s*[€$£]/)
})

test('la voix de la revue tient — pas d’emoji, pas d’exclamation', async ({ page }) => {
  await ouvrirAide(page)
  const vu = await page.evaluate(() => document.body.innerText)
  const section = vu.slice(vu.toUpperCase().indexOf('CE QUI NE COÛTE RIEN'))
  expect(section).not.toMatch(/[!\u{1F300}-\u{1FAFF}]/u)
})

/**
 * La porte volontaire — et c'est la mesure qui manquait.
 *
 * Le flacon et l'abonnement ne vivaient que dans le mur de REFUS : il
 * fallait se faire refuser une illustration pour pouvoir en acheter. Les
 * Règles, elles, annonçaient « LE FLACON » depuis le 22 septembre. Le jeu
 * promettait donc un objet introuvable dans toute l'application.
 */
async function ouvrirReglages(page: Page) {
  await page.addInitScript(() => localStorage.setItem('cadavre-onboarding-done', '1'))
  await page.route('**/supabase.co/**', r => r.fulfill({
    status: 200, contentType: 'application/json', body: '[]',
  }))
  await page.goto('/reglages')
  await page.waitForLoadState('networkidle')
  const s = page.getByLabel(/Entrer dans le jeu|Enter the game/)
  await s.click({ timeout: 4000 }).catch(() => {})
  await s.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(900)
}

test('on peut remplir son encrier sans s’être fait refuser', async ({ page }) => {
  await ouvrirReglages(page)
  await expect(page.getByRole('button', { name: /REMPLIR L’ENCRIER|FILL THE INKWELL/i })).toBeVisible()
})

test('le panneau ouvert depuis les Réglages n’annonce aucun refus', async ({ page }) => {
  // Une visite volontaire n'est pas un non : le mur ne doit pas prétendre
  // que la réserve est épuisée alors qu'elle est pleine.
  await ouvrirReglages(page)
  await page.getByRole('button', { name: /REMPLIR L’ENCRIER|FILL THE INKWELL/i }).click()
  await page.waitForTimeout(700)

  const vu = await page.evaluate(() => document.body.innerText)
  expect(vu).toMatch(/Remplir l’encrier|Fill the inkwell/)
  expect(vu, 'pas de « épuisé » sur une visite').not.toMatch(/épuisé|used up|est sec|is dry/)
  expect(vu, 'les deux portes sont nommées').toMatch(/flacon|flask/i)
})

test('hors natif, le panneau dit OÙ les achats vivent', async ({ page }) => {
  // Sur le web aucun achat n'est possible. Se taire laisserait le joueur
  // chercher indéfiniment ce que les Règles lui ont promis.
  await ouvrirReglages(page)
  await page.getByRole('button', { name: /REMPLIR L’ENCRIER|FILL THE INKWELL/i }).click()
  await page.waitForTimeout(700)
  await expect(page.getByText(/Les flacons et l’abonnement s’ouvrent depuis l’application/)).toBeVisible()
})
