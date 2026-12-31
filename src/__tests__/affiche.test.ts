import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  A4, IMAGE_MIN, MARGE, STORY, ZONE_SURE, composerAffichePoeme, composerAfficheDessin,
  invitationDuJour, texteDuPartage, type Affiche, type Mesure,
} from '../lib/affiche'

/**
 * La grille de l'affiche de partage : on balaie les cas au lieu de regarder
 * deux captures.
 *
 * Rien de ce qui se lit ne passe sous l'interface d'une story, rien ne se
 * recouvre, l'illustration reste une vraie image, et les bandes de la vidéo
 * se suivent sans jour ni recouvrement.
 */

// Approximation : la Bodoni grasse chasse 0,55 em, l'étroite 0,36.
const mesurer: Mesure = (texte, police, serre) => {
  const taille = Number(/(\d+)px/.exec(police)?.[1] ?? 40)
  return [...texte].length * taille * ((police.includes('Gothic') ? 0.36 : 0.55) + serre)
}

const COURT = 'la cire'
const PHRASE = 'le vernis\ncraquelé\navale\nune lampe\nsourde'
const MOYEN = 'le vernis craquelé avale une lampe sourde\nsous la paupière du fleuve\nun horloger compte les noyés'
const vers = [
  'le vernis craquelé avale une lampe sourde',
  'sous la paupière du fleuve une cuillère',
  'un horloger compte les noyés à rebours',
  'la baleine infirme écrit au crayon',
]
const long = (n: number) => Array.from({ length: n }, (_, i) => vers[i % 4]).join('\n')
const tenant = 'le vernis craquelé avale une lampe sourde sous la paupière du fleuve où un horloger compte les noyés à rebours'

const POEMES = [COURT, PHRASE, MOYEN, tenant, long(8), long(14), long(22), long(40), '']
const TITRES = ['', 'Le vernis', 'Un titre assez long pour tenir sur deux lignes au moins, voire trois si l’on insiste']
const IMAGES = [null, { w: 768, h: 1024 }, { w: 1024, h: 1024 }, { w: 1600, h: 900 }, { w: 600, h: 1400 }]

function verifier(a: Affiche, cas: string, sure = true) {
  for (const b of a.boites) {
    if (sure) {
      expect(b.haut, `${cas} · ${b.nom} entre sous l'interface du haut`).toBeGreaterThanOrEqual(ZONE_SURE.haut)
      expect(b.bas, `${cas} · ${b.nom} descend sous le champ de réponse`).toBeLessThanOrEqual(ZONE_SURE.bas)
    }
    expect(b.bas, `${cas} · ${b.nom} est vide ou inversé`).toBeGreaterThanOrEqual(b.haut)
  }
  const b = a.boites
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
    const croise = b[i].haut < b[j].bas - 0.5 && b[j].haut < b[i].bas - 0.5 && b[i].gauche < b[j].droite - 0.5 && b[j].gauche < b[i].droite - 0.5
    expect(croise, `${cas} · ${b[i].nom} recouvre ${b[j].nom}`).toBe(false)
  }
  for (const l of a.lignes) {
    expect(l.x + mesurerLigne(l), `${cas} · « ${l.texte} » sort de la feuille`).toBeLessThanOrEqual(a.format.w - MARGE + 6)
    expect(l.taille, `${cas} · « ${l.texte} » est trop petit`).toBeGreaterThanOrEqual(a.format.corpsMin - 1)
  }
  // Les bandes de la vidéo : elles se touchent, dans l'ordre, sur tout le contenu.
  a.bandes.forEach((x, i) => {
    expect(x.bas, cas).toBeGreaterThan(x.haut)
    if (i) expect(x.haut, `${cas} · bande ${i}`).toBeCloseTo(a.bandes[i - 1].bas, 3)
  })
  if (a.bandes.length) expect(a.bandes[0].haut, cas).toBeCloseTo(a.format.contenuHaut, 3)
}
const mesurerLigne = (l: Affiche['lignes'][number]) =>
  mesurer(l.texte, l.lettre === 'gothique' ? `${l.taille}px Gothic` : `${l.taille}px`, l.lettre === 'gothique' ? -0.005 : l.lettre === 'phrase' ? 0 : -0.045)

describe("l'affiche d'un poème", () => {
  it('rien ne se recouvre, rien ne sort, tout tient dans la zone sûre', () => {
    for (const texte of POEMES) for (const titre of TITRES) for (const image of IMAGES) {
      verifier(composerAffichePoeme({ titre, texte, image }, mesurer),
        `« ${texte.slice(0, 20)} » · titre ${titre.length} · image ${image ? `${image.w}×${image.h}` : 'aucune'}`)
    }
  })

  it('la feuille A4 du PDF aussi, et un long poème n’y est jamais coupé', () => {
    for (const texte of POEMES) for (const titre of TITRES) for (const image of IMAGES) {
      const a = composerAffichePoeme({ titre, texte, image }, mesurer, A4)
      verifier(a, `A4 · « ${texte.slice(0, 20)} »`, false)
      if (!image && texte !== long(40)) expect(a.lignes.some(l => l.texte === '[…]')).toBe(false)
    }
  })

  it("l'illustration reste une vraie image, entière, même sous un long poème", () => {
    for (const texte of POEMES) for (const titre of TITRES) {
      const { image } = composerAffichePoeme({ titre, texte, image: { w: 768, h: 1024 } }, mesurer)
      expect(image!.h).toBeGreaterThanOrEqual(IMAGE_MIN)
      expect(image!.w / image!.h).toBeCloseTo(0.75, 3)
      // Au ras du bord droit, sous le filet de l'en-tête.
      expect(image!.x + image!.w).toBeCloseTo(STORY.w, 3)
      expect(image!.y).toBe(STORY.contenuHaut)
    }
  })

  it('un long poème se coupe sur « […] » plutôt que de déborder', () => {
    const a = composerAffichePoeme({ texte: long(40), image: { w: 768, h: 1024 } }, mesurer)
    expect(a.lignes[a.lignes.length - 1].texte).toBe('[…]')
    expect(composerAffichePoeme({ texte: long(14) }, mesurer).lignes.map(l => l.texte).join(' ')).not.toContain('[…]')
  })

  it('une phrase en morceaux laisse la droite au cadavre gravé', () => {
    const a = composerAffichePoeme({ texte: PHRASE }, mesurer)
    expect(a.cadavre).not.toBeNull()
    expect(a.bandes).toHaveLength(5)
    for (const l of a.lignes) expect(l.x + mesurerLigne(l), l.texte).toBeLessThanOrEqual(STORY.w * 0.62)
    // Des vers entiers prennent la largeur : pas de gravure derrière eux.
    expect(composerAffichePoeme({ texte: MOYEN }, mesurer).cadavre).toBeNull()
  })

  it('le premier mot prend sa capitale, et deux morceaux voisins changent de lettre', () => {
    const { lignes } = composerAffichePoeme({ texte: PHRASE }, mesurer)
    expect(lignes[0].texte.startsWith('L')).toBe(true)
    expect(new Set(lignes.map(l => l.lettre)).size).toBe(3)
  })

  it('le titre se tient debout le long de l’image ; sans titre, le cadavre gravé', () => {
    const avec = composerAffichePoeme({ titre: 'Le sel des horloges', texte: MOYEN, image: { w: 768, h: 1024 } }, mesurer)
    expect(avec.debout!.lignes.join(' ')).toBe('Le sel des horloges')
    expect(avec.cadavre).toBeNull()
    const sans = composerAffichePoeme({ texte: MOYEN, image: { w: 768, h: 1024 } }, mesurer)
    expect(sans.debout).toBeNull()
    expect(sans.cadavre!.bas).toBeCloseTo(sans.image!.y + sans.image!.h, 3)
  })
})

describe("l'affiche d'un dessin", () => {
  const lecture = 'Une créature veille sur un rail oublié. Elle porte la nuit comme un chapeau.'
  it('rien ne se recouvre, tout tient dans la zone sûre', () => {
    for (const texte of ['', lecture, `${lecture} ${lecture} ${lecture} ${lecture}`]) for (const image of [...IMAGES, { w: 780, h: 1170 }, { w: 2400, h: 700 }]) {
      verifier(composerAfficheDessin({ texte, image }, mesurer), `dessin · lecture ${texte.length} · ${image ? `${image.w}×${image.h}` : 'aucun'}`)
    }
  })

  it('un rouleau très horizontal se couche à la verticale', () => {
    const { image } = composerAfficheDessin({ image: { w: 2400, h: 700 } }, mesurer)
    expect(image!.tourner).toBe(true)
    expect(image!.h).toBeGreaterThan(image!.w)
    expect(composerAfficheDessin({ image: { w: 780, h: 1170 } }, mesurer).image!.tourner).toBe(false)
  })

  it('une lecture trop longue se coupe, et referme ses guillemets', () => {
    const { lignes } = composerAfficheDessin({ texte: Array(12).fill(lecture).join(' '), image: { w: 780, h: 1170 } }, mesurer)
    expect(lignes[0].texte).toMatch(/^« /)
    expect(lignes[lignes.length - 1].texte).toMatch(/\[…\] »$/)
  })
})

describe('ce que le partage emporte', () => {
  afterEach(() => vi.unstubAllGlobals())
  const langue = (l: 'fr' | 'en') => vi.stubGlobal('localStorage', { getItem: () => l, setItem: () => {} })

  it("l'invitation est traduite et mène au poème du jour", () => {
    langue('fr')
    expect(invitationDuJour()).toBe('Ajoute ta main au poème du jour.')
    langue('en')
    expect(invitationDuJour()).toBe("Add your hand to today's poem.")
    expect(invitationDuJour()).not.toMatch(/main|cadavre/)
  })

  it("le texte de la feuille porte l'invitation et un lien", () => {
    langue('en')
    const t = texteDuPartage(invitationDuJour(), 'https://cadavre-exquis-beta.vercel.app/poeme-du-jour')
    expect(t).toContain("Add your hand to today's poem.")
    expect(t).toMatch(/https:\/\/\S+\/poeme-du-jour$/)
    // Sobre : ni emoji ni point d'exclamation.
    expect(t).not.toMatch(/[!\u{1F300}-\u{1FAFF}]/u)
  })
})
