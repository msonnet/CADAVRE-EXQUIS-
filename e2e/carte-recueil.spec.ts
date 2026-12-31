import { test, expect, type Page } from '@playwright/test'

/**
 * La carte du Recueil — lot 11 de l'audit du 10 septembre.
 *
 * Le rapport la désigne comme le point faible du produit : une ligne de
 * texte nu, un titre qui n'est que le PREMIER FRAGMENT et non le vers,
 * l'illustration générée juste avant absente, aucun accès aux coutures.
 *
 * Relevé avant :
 *     « le vernis · PHRASE ÉTOFFÉE · 5 voix · 14 SEPTEMBRE 2026 »
 * là où le poème dit « le vernis craquelé avale une lampe sourde ».
 */

const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

async function franchir(page: Page) {
  const s = page.getByLabel(/Entrer dans le jeu|Enter the game/)
  await s.click({ timeout: 4000 }).catch(() => {})
  await s.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
}

async function ouvrirLeRecueil(page: Page) {
  await page.goto('/bibliotheque')
  await page.waitForLoadState('networkidle')
  await franchir(page)
  await page.waitForTimeout(700)
}

async function preparer(page: Page) {
  await page.addInitScript(() => localStorage.setItem('cadavre-onboarding-done', '1'))
  await page.route('**/supabase.co/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  await page.route('**/api/**', r => r.fulfill({ status: 500, body: '{}' }))
  await ouvrirLeRecueil(page)
  await page.evaluate(async (px) => {
    const mk = (id: string, structureId: string, cases: string[], illus: boolean, t: number) => ({
      id, titre: null, structureId, mode: 'standard', visibilite: 'aveugle',
      cases: cases.map((texte, i) => ({
        numero: i + 1, texte, auteur: i % 2 ? 'ia' : 'humain', fonction: 'x', consigne: 'x', ts: 1,
      })),
      ...(illus ? { illustration: { url: px, style: 'encre', promptUtilise: '', dateGeneration: 1 } } : {}),
      dateCreation: Date.now() - t, dateModification: Date.now(),
    })
    const b: IDBDatabase = await new Promise((ok, ko) => {
      const r = indexedDB.open('cadavre-exquis')
      r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error)
    })
    await new Promise<void>((ok, ko) => {
      const tx = b.transaction('poemes', 'readwrite')
      const st = tx.objectStore('poemes'); st.clear()
      st.put(mk('a', 'phrase-etoffee', ['le vernis', 'craquelé', 'avale', 'une lampe', 'sourde'], true, 0))
      st.put(mk('b', 'atelier', ['Je marche', 'la paille ronge un rochet'], false, 1000))
      tx.oncomplete = () => ok(); tx.onerror = () => ko(tx.error)
    })
    b.close()
  }, PIXEL)
  await ouvrirLeRecueil(page)
}

test('la carte montre le premier VERS, pas le premier morceau', async ({ page }) => {
  test.setTimeout(90_000)
  await preparer(page)

  // Le poème entier, et non « le vernis » tout seul.
  await expect(page.getByText('le vernis craquelé avale une lampe sourde')).toBeVisible()
})

test('la carte porte la vignette quand l’illustration existe', async ({ page }) => {
  test.setTimeout(90_000)
  await preparer(page)

  const vignettes = await page.evaluate(() =>
    [...document.querySelectorAll('img')]
      .filter(i => i.src.startsWith('data:image'))
      .map(i => ({ w: Math.round(i.getBoundingClientRect().width), alt: i.alt })))
  expect(vignettes.length, 'une vignette, pour le seul poème illustré').toBe(1)
  expect(vignettes[0].w).toBeGreaterThan(20)
  // Décorative : le nom du poème est juste à côté.
  expect(vignettes[0].alt).toBe('')
})

test('la ligne dit la forme du poème, et ne compte pas des « voix »', async ({ page }) => {
  test.setTimeout(90_000)
  await preparer(page)
  const texte = await page.locator('body').innerText()

  expect(texte, 'plus jamais « voix » pour compter des cases').not.toMatch(/\d+ voix/i)
  // « L'affiche » ne compte plus : chaque ligne dit la forme, et sa date.
  expect(texte, 'une phrase étoffée se nomme').toContain('Phrase étoffée')
  expect(texte, 'un poème d’atelier aussi').toMatch(/Atelier/)
})

test('les coutures s’ouvrent d’un seul geste depuis la carte', async ({ page }) => {
  test.setTimeout(90_000)
  await preparer(page)

  await page.getByLabel(/Ouvrir les coutures|Open this poem/).first().click()
  await expect(page).toHaveURL(/\/bibliotheque\/[^/?]+\?coutures/)

  // Et le panneau est déjà ouvert, sans second geste.
  await expect(page.getByText(/craquelé/).first()).toBeVisible({ timeout: 10_000 })
  const ouvert = await page.evaluate(() =>
    /FONCTION|SYNTAGME|ADJECTIF|toi|voix|COUTURES/i.test(document.body.innerText))
  expect(ouvert, 'le panneau des coutures est déplié à l’arrivée').toBe(true)
})

// ── Le voyage du feuillet (plan « moderne », point 3, 11 novembre) ──────────

const feuillet = (page: Page) => page.locator('body > div[aria-hidden="true"][style*="position: fixed"]')

test('toucher un poème : la ligne devient un feuillet qui glisse jusqu’à sa feuille', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await preparer(page)
  await page.getByRole('button', { name: /le vernis craquelé/ }).click()
  // Le feuillet porte la ligne touchée, au-dessus de tout, hors du lecteur d'écran.
  await expect(feuillet(page)).toHaveCount(1)
  await expect(feuillet(page)).toContainText('le vernis craquelé')
  await expect(page).toHaveURL(/\/bibliotheque\/a$/)
  // Arrivé, il laisse la place à la vraie feuille, déjà dépliée — une bande par main.
  await expect(feuillet(page)).toHaveCount(0, { timeout: 4000 })
  await expect(page.locator('#poeme-detail [data-volet-papier]')).toHaveCount(5)
  await expect(page.locator('#poeme-detail')).toBeVisible()
  await expect(page.locator('#poeme-detail')).toContainText(/Cousu par toi/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: /Partager le poème/ })).toBeVisible()
  // Rien n'est resté à demi effacé.
  const opacites = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[style*="opacity"]')]
    .filter(e => e.closest('#poeme-detail') === null && e.querySelector('h1, button'))
    .map(e => getComputedStyle(e).opacity))
  expect(opacites.every(o => o === '1'), `opacités : ${opacites}`).toBe(true)
})

test('un appui pendant le voyage le termine', async ({ page }) => {
  await preparer(page)
  await page.getByRole('button', { name: /le vernis craquelé/ }).click()
  await page.waitForTimeout(150)
  await page.mouse.click(5, 5)
  await expect(page).toHaveURL(/\/bibliotheque\/a$/, { timeout: 2000 })
  await expect(feuillet(page)).toHaveCount(0, { timeout: 1500 })
  await expect(page.locator('#poeme-detail')).toBeVisible()
})

test('mouvement réduit : la page du poème s’ouvre sans voyage', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await preparer(page)
  await page.getByRole('button', { name: /le vernis craquelé/ }).click()
  await expect(page).toHaveURL(/\/bibliotheque\/a$/)
  await expect(feuillet(page)).toHaveCount(0)
  await expect(page.locator('#poeme-detail [data-volet-papier]')).toHaveCount(5)
})

test('« Mes poèmes » refait le chemin à l’envers, et la ligne retrouve sa place', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await preparer(page)
  await page.getByRole('button', { name: /le vernis craquelé/ }).click()
  await expect(feuillet(page)).toHaveCount(0, { timeout: 4000 })
  await page.getByRole('button', { name: 'Retour à mes poèmes' }).click()
  // La feuille redevient feuillet ; le recueil reprend la fin du chemin.
  await expect(feuillet(page)).toHaveCount(1)
  await expect(page).toHaveURL(/\/bibliotheque$/, { timeout: 3000 })
  await expect(feuillet(page)).toHaveCount(0, { timeout: 3000 })
  const ligne = page.getByRole('button', { name: /le vernis craquelé/ })
  await expect(ligne).toBeVisible()
  // Rien n'est resté effacé : ni le recueil, ni la ligne.
  await expect.poll(() => ligne.evaluate(e => {
    let o = 1
    for (let el: Element | null = e; el; el = el.parentElement) o *= parseFloat(getComputedStyle(el).opacity)
    return o
  })).toBe(1)
})
