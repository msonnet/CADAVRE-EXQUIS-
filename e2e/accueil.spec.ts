import { test, expect } from '@playwright/test'

// Dismiss the first-run onboarding modal by marking it done in localStorage
async function skipOnboarding(page: import('@playwright/test').Page) {
  await page.addInitScript(() => localStorage.setItem('cadavre-onboarding-done', '1'))
}

// Un prédicat d'hôte et non `**/supabase.co/**` : ce motif exige une barre
// avant « supabase » et ne prend donc pas `placeholder.supabase.co`.
const versSupabase = (u: URL) => u.hostname.endsWith('supabase.co')

test.describe('Accueil', () => {
  test('page loads with Exquis title and CTA buttons', async ({ page }) => {
    await skipOnboarding(page)
    await page.route(versSupabase, route => route.fulfill({ status: 200, body: '[]' }))

    await page.goto('/')
    await page.waitForLoadState('networkidle')

    // Le titre de couverture, coupé en syllabes à l'œil, d'un tenant à l'oreille.
    await expect(page.getByRole('heading', { level: 1, name: 'Cadavre Exquis' })).toBeVisible({ timeout: 5000 })

    // L'action, puis les trois autres modes.
    await expect(page.getByRole('button', { name: /^Écrire un cadavre exquis/ })).toBeVisible()
    for (const nom of ['Dessiner', 'En ligne', "L'Atelier"]) {
      await expect(page.getByRole('button', { name: nom, exact: true })).toBeVisible()
    }
  })

  test('footer navigation links are all present', async ({ page }) => {
    await skipOnboarding(page)
    await page.route(versSupabase, route => route.fulfill({ status: 200, body: '[]' }))

    await page.goto('/')
    await page.waitForLoadState('networkidle')

    await expect(page.locator('button', { hasText: 'Recueil' })).toBeVisible()
    await expect(page.locator('button', { hasText: 'Galerie' })).toBeVisible()
    await expect(page.locator('button', { hasText: 'Règles' })).toBeVisible()
    await expect(page.locator('button', { hasText: 'Réglages' })).toBeVisible()
  })

  test('« Écrire » mène aux préparatifs', async ({ page }) => {
    await skipOnboarding(page)
    await page.route(versSupabase, route => route.fulfill({ status: 200, body: '[]' }))

    await page.goto('/')
    await page.waitForLoadState('networkidle')

    // dispatchEvent fires directly on the element regardless of overlays
    await page.getByRole('button', { name: /^Écrire un cadavre exquis/ }).dispatchEvent('click')
    await expect(page).toHaveURL(/\/config$/, { timeout: 5000 })
  })

  // Une seule action en aplat, « Écrire » ; le reste se lit, sans boutons
  // (« L'affiche », 31 décembre 2026). Avant : quatre pavés pleins, tous
  // également importants, et donc aucun.
  test('une seule action en aplat : l’encre, et des lettres couleur du papier', async ({ page }) => {
    await skipOnboarding(page)
    await page.route(versSupabase, route => route.fulfill({ status: 200, body: '[]' }))
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    const { aplats, papier, encre, ronds } = await page.evaluate(() => {
      const boutons = [...document.querySelectorAll<HTMLElement>('.page-carnet button')]
      const racine = getComputedStyle(document.documentElement)
      const rgb = (hex: string) => { const n = parseInt(hex.trim().slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})` }
      return {
        papier: rgb(racine.getPropertyValue('--reve-bg')), encre: rgb(racine.getPropertyValue('--reve-ink')),
        aplats: boutons.map(b => ({ b, cs: getComputedStyle(b) })).filter(x => !/rgba\(0, 0, 0, 0\)/.test(x.cs.backgroundColor))
          .map(x => ({ texte: x.b.textContent ?? '', fond: x.cs.backgroundColor, lettres: x.cs.color })),
        ronds: boutons.filter(b => parseFloat(getComputedStyle(b).borderTopLeftRadius) > 0).length,
      }
    })
    expect(aplats).toHaveLength(1)
    expect(aplats[0].texte).toMatch(/^Écrire/)
    expect(aplats[0].fond).toBe(encre)
    expect(aplats[0].lettres).toBe(papier)
    expect(ronds, 'aucun coin arrondi').toBe(0)
  })

  test('« Dessiner », « En ligne » et « L’Atelier » mènent à leur mode', async ({ page }) => {
    await skipOnboarding(page)
    await page.route(versSupabase, route => route.fulfill({ status: 200, body: '[]' }))
    for (const [nom, url] of [['Dessiner', /\/config-dessin$/], ['En ligne', /\/online$/], ["L'Atelier", /\/atelier$/]] as const) {
      await page.goto('/')
      await page.waitForLoadState('networkidle')
      await page.getByRole('button', { name: nom, exact: true }).dispatchEvent('click')
      await expect(page).toHaveURL(url, { timeout: 5000 })
    }
  })

  test('le poème du jour est accessible depuis la galerie', async ({ page }) => {
    await skipOnboarding(page)
    await page.route(versSupabase, route => route.fulfill({ status: 200, body: '[]' }))

    await page.goto('/galerie')
    await page.waitForLoadState('networkidle')

    await page.locator('button', { hasText: 'Poème du jour' }).dispatchEvent('click')
    await expect(page).toHaveURL(/\/poeme-du-jour$/, { timeout: 5000 })
  })

  test('le numéro de l’affiche en tire une autre', async ({ page }) => {
    await skipOnboarding(page)
    await page.route(versSupabase, route => route.fulfill({ status: 200, body: '[]' }))

    await page.goto('/')
    await page.waitForLoadState('networkidle')

    await expect(page.getByRole('button', { name: 'Tirer une nouvelle ambiance' })).toBeVisible()
  })

  // La couverture tient sur l'écran sans défiler, et chaque mot se touche :
  // la zone d'appui globale (`index.css`, au moins 44 px) déborde dans
  // l'écart entre deux rangs. Mesurer la TAILLE des zones ne dit pas qui
  // reçoit l'appui quand elles se touchent : `elementFromPoint` le dit.
  for (const [largeur, hauteur] of [[320, 568], [360, 740], [390, 844]]) {
    test(`tout tient sans défiler, et chaque mot reçoit son appui (${largeur} points)`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur })
      await skipOnboarding(page)
      await page.route(versSupabase, route => route.fulfill({ status: 200, body: '[]' }))
      await page.goto('/')
      await page.waitForLoadState('networkidle')
      // Le rideau d'entrée recouvre l'accueil : on le lève, comme un joueur.
      const rideau = page.getByLabel(/Entrer dans le jeu|Enter the game/)
      await rideau.click({ timeout: 4000 }).catch(() => {})
      await rideau.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(400)
      const { fautes, debord, large } = await page.evaluate(() => {
        const fautes: string[] = []
        for (const b of document.querySelectorAll('.page-carnet button')) {
          const r = b.getBoundingClientRect()
          for (const [px, py] of [[0.5, 0.5], [0.04, 0.5], [0.96, 0.5], [0.5, 0.08], [0.5, 0.92]]) {
            const t = document.elementFromPoint(r.left + r.width * px, r.top + r.height * py)?.closest('button')
            if (t !== b) fautes.push(`${b.textContent} à ${px},${py} : ${t?.textContent ?? 'rien'}`)
          }
        }
        const d = document.scrollingElement!
        return { fautes, debord: d.scrollHeight - d.clientHeight, large: d.scrollWidth - d.clientWidth }
      })
      expect(fautes).toEqual([])
      expect(debord, 'la couverture tient en un écran').toBeLessThanOrEqual(0)
      expect(large, 'rien ne dépasse à droite').toBeLessThanOrEqual(0)
    })
  }
})
