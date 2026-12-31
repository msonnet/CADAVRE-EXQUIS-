import { test, expect, type Page } from '@playwright/test'

/**
 * L'action de la page colle au bas de l'écran, à toute hauteur de lecture.
 *
 * Relevé avant : posée dans le bloc qui suit le poème, la barre ne collait
 * qu'une fois ce bloc entré à l'écran. Coutures ouvertes, « Publier » était
 * coupé en deux ; sur un poème de douze vers, « Garder » était hors de vue.
 */

test.use({ viewport: { width: 390, height: 700 } })

async function semer(page: Page, vers: string[]) {
  await page.addInitScript(() => {
    localStorage.setItem('cadavre-onboarding-done', '1')
    localStorage.setItem('langue', 'fr')
  })
  await page.route(u => u.hostname.endsWith('supabase.co'), r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  await page.route('**/api/**', r => r.fulfill({ status: 500, body: '{}' }))
  await page.goto('/bibliotheque')
  await franchir(page)
  await page.evaluate(async vers => {
    const t = Date.now()
    const b: IDBDatabase = await new Promise((ok, ko) => {
      const r = indexedDB.open('cadavre-exquis')
      r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error)
    })
    await new Promise<void>((ok, ko) => {
      const tx = b.transaction('poemes', 'readwrite')
      const st = tx.objectStore('poemes'); st.clear()
      st.put({
        id: 'barre', titre: null, structureId: 'vers-libre', mode: 'standard', visibilite: 'aveugle',
        cases: vers.map((texte, i) => ({ numero: i + 1, texte, auteur: 'humain', fonction: 'vers', ts: t })),
        dateCreation: t, dateModification: t,
      })
      tx.oncomplete = () => ok(); tx.onerror = () => ko(tx.error)
    })
    b.close()
  }, vers)
}

async function franchir(page: Page) {
  const s = page.getByLabel(/Entrer dans le jeu|Enter the game/)
  await s.click({ timeout: 4000 }).catch(() => {})
  await s.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
}

/** Le bas de la barre, à quatre hauteurs de défilement. */
async function barreAuBas(page: Page) {
  const ecarts = await page.evaluate(async () => {
    const releves: number[] = []
    const fin = document.documentElement.scrollHeight - innerHeight
    for (const part of [0, 0.33, 0.66, 1]) {
      scrollTo(0, fin * part)
      await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)))
      const r = document.querySelector('.barre-action')!.getBoundingClientRect()
      releves.push(Math.round(Math.abs(r.bottom - innerHeight)))
    }
    return { fin, releves }
  })
  expect(ecarts.fin, 'la page défile').toBeGreaterThan(60)
  expect(ecarts.releves).toEqual([0, 0, 0, 0])
}

const VERS = Array.from({ length: 12 }, (_, i) => ['la cire des horloges coule vers le nord', 'un athanor', 'une échelle de sel monte dans la gorge'][i % 3])

test('sur la page d’un poème, coutures ouvertes', async ({ page }) => {
  await semer(page, VERS)
  await page.goto('/bibliotheque/barre')
  await franchir(page)
  await page.getByRole('button', { name: 'Coutures', exact: true }).click()
  await page.waitForTimeout(700)
  await barreAuBas(page)
})

test('à la fin d’une partie, sur un poème plus long que l’écran', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await semer(page, VERS)
  await page.goto('/fin')
  await franchir(page)
  await expect(page.getByRole('button', { name: /^Garder/ })).toBeVisible({ timeout: 12_000 })
  await page.waitForTimeout(400)
  await barreAuBas(page)
})
