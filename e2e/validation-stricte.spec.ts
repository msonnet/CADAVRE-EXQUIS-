import { test, expect, type Page } from '@playwright/test'

/**
 * La validation stricte, à l'écran. Un refus bloque : il doit donc se lire,
 * ne rien cacher, et se lever dès qu'on corrige. Et elle vaut au salon, où
 * elle n'était branchée nulle part.
 */

async function preparer(page: Page, niveau: string, haut = 20) {
  await page.addInitScript(([niveau, haut]) => {
    localStorage.setItem('cadavre-onboarding-done', '1')
    localStorage.setItem('coach-jeu-online', '1')
    localStorage.setItem('langue', 'fr')
    localStorage.setItem('validation-niveau', niveau as string)
    localStorage.setItem('sb-placeholder-auth-token', JSON.stringify({
      access_token: 'jeton-test', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r',
      user: { id: 'moi', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
    }))
    const vv = window.visualViewport!
    let clavier = 0
    Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight - clavier })
    ;(window as unknown as { clavier: (n: number) => void }).clavier = n => { clavier = n; vv.dispatchEvent(new Event('resize')) }
    document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--safe-area-inset-top', `${haut}px`))
  }, [niveau, haut] as const)
}

async function franchir(page: Page) {
  const s = page.getByLabel(/Entrer dans le jeu|Enter the game/)
  await s.click({ timeout: 4000 }).catch(() => {})
  await s.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
}

async function ouvrirMorceau(page: Page, structureId: string, textes: string[], total: number) {
  await page.route(u => u.hostname.endsWith('supabase.co'), r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  await page.goto('/privacy')
  await page.evaluate(([structureId, textes, total]) => localStorage.setItem('brouillon-actuel', JSON.stringify({
    poemeId: 'x', total, caseIndex: (textes as string[]).length, voixParSlot: {},
    cases: (textes as string[]).map((t, k) => ({ numero: k + 1, fonction: 'f', consigne: 'c', auteur: 'humain', moi: true, texte: t, ts: 1 })),
    config: { structureId, visibilite: 'dernier-mot', premierJoueur: 'humain', mode: 'standard', joueursHumains: 1, voixIA: 0 },
  })), [structureId, textes, total] as const)
  await page.goto('/jeu')
  await franchir(page)
}

const plier = (page: Page) => page.getByRole('button', { name: /^Plier/ })

test('le complément de trop se dit, au-dessus du clavier, et se corrige', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await preparer(page, 'stricte')
  await ouvrirMorceau(page, 'phrase-etoffee', ['le cadavre', 'exquis'], 5)
  const champ = page.getByRole('textbox')
  await champ.fill('boira le vin')
  await page.evaluate(() => (window as unknown as { clavier: (n: number) => void }).clavier(304))
  await plier(page).click()
  const alerte = page.getByRole('alert')
  await expect(alerte).toHaveText('Le verbe seul : le complément vient après.')
  await expect(page.getByText('Morceau 3 sur 5', { exact: true })).toBeVisible()
  for (const e of [alerte, plier(page)]) {
    const b = (await e.boundingBox())!
    expect(b.y + b.height, 'au-dessus du clavier').toBeLessThanOrEqual(667 - 304)
  }
  await champ.fill('boira')
  await expect(alerte).toHaveCount(0)
  await plier(page).click()
  await expect(page.getByText('Morceau 4 sur 5', { exact: true })).toBeVisible({ timeout: 6000 })
})

for (const [structure, avant, total, faux] of [
  ['phrase-etoffee', ['le cadavre', 'exquis'], 5, 'disparaît'],
  ['phrase-etoffee', ['le cadavre', 'exquis', 'boira', 'le vin'], 5, 'le chat'],
  ['vers-libre', ['la porte bat dans le grenier'], 4, 'un bouton roule très lentement sous la grande armoire'],
] as const) {
  test(`petit téléphone, clavier ouvert : « ${faux} » refusé, « Plier » reste là`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await preparer(page, 'stricte')
    await ouvrirMorceau(page, structure, [...avant], total)
    await page.getByRole('textbox').fill(faux)
    await page.evaluate(() => (window as unknown as { clavier: (n: number) => void }).clavier(304))
    await plier(page).click()
    await expect(page.getByRole('alert')).toBeVisible()
    // Le mot, comme dans `rien-ne-reste` : la marge du bouton peut mordre.
    const b = (await page.locator('.action-mot').boundingBox())!
    expect(b.y + b.height).toBeLessThanOrEqual(667 - 304)
  })
}

test('un vers libre trop long se compte', async ({ page }) => {
  await preparer(page, 'stricte')
  await ouvrirMorceau(page, 'vers-libre', ['la porte bat dans le grenier'], 4)
  await page.getByRole('textbox').fill('un bouton roule très lentement sous la grande armoire')
  await plier(page).click()
  await expect(page.getByRole('alert')).toHaveText('De 3 à 6 mots : tu en as écrit 9.')
})

for (const niveau of ['stricte', 'souple']) {
  test(`au salon, le réglage « ${niveau} » est suivi`, async ({ page }) => {
    await preparer(page, niveau)
    const envois: { texte: string }[] = []
    const salon: Record<string, unknown> = {
      rooms: { code: 'LOUP-42', host_id: 'moi', mode: 'ecrit', structure_id: 'phrase-simple', nb_joueurs: 2, status: 'playing', turn_seconds: null, is_public: false, nb_cases: 3, langue: 'fr', started_at: new Date().toISOString() },
      room_players: [
        { id: 'p1', room_code: 'LOUP-42', player_id: 'moi', pseudo: 'Mireille', avatar_url: null, order_index: 0, joined_at: '2026-10-14T10:00:00Z' },
        { id: 'p2', room_code: 'LOUP-42', player_id: 'autre-1', pseudo: 'Nadja', avatar_url: null, order_index: 1, joined_at: '2026-10-14T10:00:01Z' },
      ],
      profiles: { id: 'moi', pseudo: 'Mireille', avatar_url: null, avatar_prompt: null },
    }
    await page.route(u => u.hostname.endsWith('supabase.co'), r => {
      const q = r.request()
      if (q.method() === 'POST' && q.url().includes('/rest/v1/contributions')) envois.push(q.postDataJSON())
      const table = Object.keys(salon).find(t => q.url().includes(`/rest/v1/${t}`))
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(q.method() === 'GET' && table ? salon[table] : []) })
    })
    await page.goto('/jeu-online/LOUP-42')
    await franchir(page)
    await page.getByRole('button', { name: /^Écrire/ }).click()
    await page.getByRole('textbox').fill('phare')
    await plier(page).click()
    if (niveau === 'stricte') {
      await expect(page.getByRole('alert')).toContainText('Il manque l’article')
      expect(envois, 'rien n’est parti').toHaveLength(0)
      await page.getByRole('textbox').fill('la porte de la nuit')
      await plier(page).click()
    }
    await expect.poll(() => envois.map(e => e.texte)).toEqual([niveau === 'stricte' ? 'la porte de la nuit' : 'phare'])
  })
}
