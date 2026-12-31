/**
 * L'affiche qu'on partage : la même que celle du jeu.
 *
 * Un papier de couleur et une encre. Le poème y est composé en grand, chaque
 * morceau dans sa lettre (`lib/affichePoeme.ts`), le cadavre gravé à droite,
 * et l'invitation au pied, dans un aplat.
 *
 * ── La zone sûre ──────────────────────────────────────────────────────────
 *
 * Une story recouvre environ 250 px en haut (la barre de progression, le nom
 * du compte) et autant en bas (le champ de réponse), sur 1920. Tout ce qui se
 * lit tient entre les deux ; le papier et l'aplat, eux, vont au bord.
 *
 * ── L'image a la priorité ─────────────────────────────────────────────────
 *
 * L'illustration est l'objet payé : elle n'est jamais rognée, jamais un
 * timbre. On essaie les hauteurs de la plus grande à `IMAGE_MIN`, et l'on
 * garde la première qui laisse au poème un corps lisible ; au plancher, c'est
 * le poème qui se coupe sur « […] ».
 *
 * ── Des bandes ────────────────────────────────────────────────────────────
 *
 * L'affiche se compose en bandes, une par morceau, comme la feuille pliée. La
 * vidéo n'est rien d'autre : ces bandes, désaccordées, qui se rejoignent.
 *
 * La géométrie se mesure seule, avec une fonction de mesure fournie par
 * l'appelant : le canevas en vrai, une approximation dans les tests.
 */

import { compositionDe, corpsVoulu, enCapitale, lettreDe, type Lettre } from './affichePoeme'
import { tr } from '../i18n'

export interface Format {
  w: number
  h: number
  /** La ligne de base de l'en-tête, et le bas de son filet : le contenu commence là. */
  entete: number
  contenuHaut: number
  /** Le haut de l'aplat du pied : le contenu finit là. */
  contenuBas: number
  invitation: number
  lien: number
  /** Le corps sous lequel un vers ne descend pas : au-delà, le poème se coupe. */
  corpsMin: number
}

export const MARGE = 64

/** Les bandes que l'interface d'une story recouvre. */
export const ZONE_SURE = { haut: 250, bas: 1920 - 250 } as const

export const STORY: Format = { w: 1080, h: 1920, entete: 300, contenuHaut: 330, contenuBas: 1494, invitation: 1578, lien: 1642, corpsMin: 34 }
/** La feuille A4, au même nombre de points de large. Rien ne la recouvre. */
export const A4: Format = { w: 1080, h: 1527, entete: 84, contenuHaut: 114, contenuBas: 1390, invitation: 1476, lien: 1476, corpsMin: 20 }

export const IMAGE_MAX = 960
export const IMAGE_MIN = 640
/** Au-delà de cette part de la largeur, une image prend toute la feuille. */
const PART_IMAGE = 0.7
/** Part de l'espace libre laissée AU-DESSUS d'un bloc seul : le tiers optique. */
const OPTIQUE = 0.4

/** `serre` : l'approche entre les lettres, en em. */
export type Mesure = (texte: string, police: string, serre: number) => number

export interface Boite { nom: string; haut: number; bas: number; gauche: number; droite: number }
export interface Ligne { texte: string; x: number; y: number; taille: number; lettre: Lettre | 'phrase' }
/** Une bande de l'affiche : un morceau, ou une tranche de l'image. */
export interface Bande { haut: number; bas: number }
export interface ImagePosee { x: number; y: number; w: number; h: number; tourner: boolean }

export interface Affiche {
  format: Format
  lignes: Ligne[]
  /** Le titre debout, le long de l'image. */
  debout: { lignes: string[]; taille: number; x: number; bas: number } | null
  image: ImagePosee | null
  /** Où pend le cadavre gravé : le milieu du cou, son échelle, et le pli où il s'arrête. */
  cadavre: { x: number; y: number; u: number; bas: number } | null
  bandes: Bande[]
  boites: Boite[]
}

export const SERRE: Record<Ligne['lettre'], number> = { bodoni: -0.045, italique: -0.045, gothique: -0.005, phrase: 0 }
export function police(lettre: Ligne['lettre'], taille: number): string {
  if (lettre === 'gothique') return `400 ${taille}px 'League Gothic', sans-serif`
  if (lettre === 'phrase') return `italic 400 ${taille}px 'Bodoni Texte', Georgia, serif`
  return `${lettre === 'italique' ? 'italic 800' : '900'} ${taille}px 'Bodoni Moda', Georgia, serif`
}

const INTERLIGNE: Record<Ligne['lettre'], number> = { bodoni: 0.94, italique: 0.98, gothique: 1.02, phrase: 1.24 }
// Du haut des capitales accentuées au bas des jambages, en em.
const HAUT = 0.82, BAS = 0.27

export function couper(texte: string, max: number, mesurer: (t: string) => number, retrait = 0): string[] {
  const lignes: string[] = []
  let courant = ''
  for (const mot of texte.trim().split(/\s+/)) {
    const essai = courant ? `${courant} ${mot}` : mot
    if (courant && mesurer(essai) > max - (lignes.length ? retrait : 0)) { lignes.push(courant); courant = mot }
    else courant = essai
  }
  if (courant) lignes.push(courant)
  return lignes
}

interface Morceau { lignes: string[]; lettre: Ligne['lettre']; taille: number; h: number; retrait: number }

/** Le corps d'un morceau : celui qu'on veut, ou celui que son plus long mot permet. */
function mesurerMorceau(texte: string, lettre: Ligne['lettre'], voulu: number, largeur: number, retrait: number, mesurer: Mesure): Morceau {
  const mots = texte.trim().split(/\s+/)
  const cent = police(lettre, 100)
  const long = Math.max(1, ...mots.map(m => mesurer(m, cent, SERRE[lettre])))
  const taille = Math.floor(Math.min(voulu, (largeur * 100) / (long * (1 + retrait))))
  const p = police(lettre, taille)
  const lignes = couper(texte, largeur, t => mesurer(t, p, SERRE[lettre]), retrait * taille)
  return { lignes, lettre, taille, retrait: retrait * taille, h: (lignes.length - 1) * taille * INTERLIGNE[lettre] + (HAUT + BAS) * taille }
}

/** Le blanc d'un morceau, au-dessus et au-dessous. */
const blanc = (m: Morceau) => Math.max(5, Math.min(26, m.taille * 0.17))

interface Corps { morceaux: Morceau[]; h: number; plein: boolean }

/**
 * Le poème dans `zone` : le plus grand corps qui tient. `plancher` est celui
 * sous lequel on renonce ; `coupe` autorise alors « […] ».
 */
function composerVers(
  vers: string[], zone: number, largeur: number, mesurer: Mesure,
  { grand, plancher, coupe }: { grand: boolean; plancher: number; coupe: boolean },
): Corps {
  const essai = (k: number, v: string[]): Corps => {
    const morceaux = v.map((t, i) => {
      const lettre = t === '[…]' ? 'gothique' as const : lettreDe(i)
      return mesurerMorceau(t, lettre, Math.max(plancher, corpsVoulu(t, lettre, grand, v.length) * k), largeur, grand ? 0 : 0.7, mesurer)
    })
    const h = morceaux.reduce((s, m) => s + m.h + 2 * blanc(m), 0)
    return { morceaux, h, plein: h <= zone }
  }
  let c = essai(3.6, vers)
  for (let k = 3.6; !c.plein && k > 0.5; k *= 0.94) c = essai(k, vers)
  if (c.plein || !coupe) return c
  for (let n = vers.length - 1; n >= 1 && !c.plein; n--) c = essai(0.5, [...vers.slice(0, n), '[…]'])
  return c
}

/** Pose les morceaux de haut en bas ; l'espace libre se partage entre les bandes. */
function poserMorceaux(a: Affiche, c: Corps, haut: number, bas: number, egales: boolean) {
  const n = c.morceaux.length
  if (!n) return
  const libre = Math.max(0, bas - haut - c.h)
  let y = haut
  c.morceaux.forEach((m, i) => {
    const h = egales ? (bas - haut) / n : m.h + 2 * blanc(m) + libre / n
    const jeu = Math.max(0, h - m.h)
    // Un seul morceau remonte au tiers optique : centré, il paraît tomber.
    const y0 = y + jeu * (n === 1 ? OPTIQUE : 0.5)
    m.lignes.forEach((texte, l) => a.lignes.push({
      texte, lettre: m.lettre, taille: m.taille,
      x: MARGE + (l ? m.retrait : 0), y: y0 + (HAUT + l * INTERLIGNE[m.lettre]) * m.taille,
    }))
    a.bandes.push({ haut: y, bas: y + h })
    a.boites.push({ nom: `morceau ${i + 1}`, haut: y0, bas: y0 + m.h, gauche: MARGE, droite: a.format.w - MARGE })
    y += h
  })
}

/**
 * Une phrase en morceaux courts sous une image : une bande par morceau y
 * ferait une liste de courses. Elle se compose au fil de la ligne, chaque
 * morceau gardant sa lettre. Rend faux si rien de grand ne tient.
 */
function composerAuFil(a: Affiche, vers: string[], haut: number, bas: number, mesurer: Mesure, plancher: number): boolean {
  const largeur = a.format.w - 2 * MARGE
  const mots = vers.flatMap((v, i) => v.split(/\s+/).map(texte => ({ texte, lettre: lettreDe(i) })))
  for (let taille = 170; taille >= plancher; taille -= 4) {
    // L'étroite paraît plus petite à corps égal.
    const corps = (l: Lettre) => Math.round(taille * (l === 'gothique' ? 1.12 : 1))
    const espace = taille * 0.24
    const lignes: { mots: { texte: string; lettre: Lettre; x: number; w: number }[] }[] = [{ mots: [] }]
    let x = 0, trop = false
    for (const m of mots) {
      const w = mesurer(m.texte, police(m.lettre, corps(m.lettre)), SERRE[m.lettre])
      if (w > largeur) { trop = true; break }
      if (x && x + w > largeur) { lignes.push({ mots: [] }); x = 0 }
      lignes[lignes.length - 1].mots.push({ ...m, x, w })
      x += w + espace
    }
    const pas = taille * 1.1
    const h = (lignes.length - 1) * pas + (HAUT + BAS) * taille
    if (trop || h + 44 > bas - haut) continue
    const bande = (bas - haut) / lignes.length
    lignes.forEach((l, i) => {
      const y0 = haut + i * bande + (bande - (HAUT + BAS) * taille) / 2
      for (const m of l.mots) a.lignes.push({ texte: m.texte, lettre: m.lettre, taille: corps(m.lettre), x: MARGE + m.x, y: y0 + HAUT * taille })
      a.bandes.push({ haut: haut + i * bande, bas: haut + (i + 1) * bande })
      a.boites.push({ nom: `ligne ${i + 1}`, haut: y0, bas: y0 + (HAUT + BAS) * taille, gauche: MARGE, droite: a.format.w - MARGE })
    })
    return true
  }
  return false
}

function vierge(format: Format): Affiche {
  const W = format.w
  return {
    format, lignes: [], debout: null, image: null, cadavre: null, bandes: [],
    boites: [
      { nom: 'en-tête', haut: format.entete - 40, bas: format.contenuHaut, gauche: MARGE, droite: W - MARGE },
      { nom: 'invitation', haut: format.invitation - 44, bas: format.lien === format.invitation ? format.invitation + 18 : format.lien - 36, gauche: MARGE, droite: format.lien === format.invitation ? W * 0.68 : W - MARGE },
      { nom: 'adresse', haut: format.lien - 35, bas: format.lien + 12, gauche: format.lien === format.invitation ? W * 0.7 : MARGE, droite: W - MARGE },
    ],
  }
}

/** Le titre debout le long de l'image : une, deux ou trois lignes, la plus grande lettre. */
function composerDebout(titre: string, h: number, largeur: number, mesurer: Mesure): { lignes: string[]; taille: number } {
  const cent = police('bodoni', 100)
  const l = (t: string) => mesurer(t, cent, SERRE.bodoni)
  let meilleur = { lignes: [titre], taille: 0 }
  for (let n = 1; n <= 3; n++) {
    // La coupe la plus égale en `n` lignes.
    let lignes = [titre]
    for (let max = l(titre) / n; ; max *= 1.06) { lignes = couper(titre, max, l); if (lignes.length <= n) break }
    const taille = Math.floor(Math.min((h * 100) / Math.max(...lignes.map(l)), largeur / (0.92 + (lignes.length - 1) * 0.86)))
    if (taille > meilleur.taille) meilleur = { lignes, taille }
  }
  return meilleur
}

/** L'image, au ras du bord droit, et ce qui se tient à sa gauche. */
function poserImage(a: Affiche, image: { w: number; h: number }, tourner: boolean, hVoulue: number, titre: string | null, mesurer: Mesure): number {
  const W = a.format.w, haut = a.format.contenuHaut
  const w0 = tourner ? image.h : image.w, h0 = tourner ? image.w : image.h
  const pleine = w0 / h0 >= 1.2
  const echelle = Math.min((pleine ? W : W * PART_IMAGE) / w0, hVoulue / h0)
  const w = w0 * echelle, h = h0 * echelle
  const x = W - w
  a.image = { x, y: haut, w, h, tourner }
  a.boites.push({ nom: 'image', haut, bas: haut + h, gauche: x, droite: W })
  for (let i = 0; i < 3; i++) a.bandes.push({ haut: haut + (h * i) / 3, bas: haut + (h * (i + 1)) / 3 })
  const colonne = x - MARGE - 26
  if (titre && colonne > 90) {
    const d = composerDebout(titre, h - 40, colonne, mesurer)
    a.debout = { ...d, x: MARGE, bas: haut + h }
    a.boites.push({ nom: 'titre', haut: haut + 20, bas: haut + h, gauche: MARGE, droite: MARGE + colonne })
  } else if (!titre && colonne > 150) {
    a.cadavre = { x: MARGE + colonne / 2, y: haut + 26, u: Math.min(colonne / 215, (h - 26) / 560), bas: haut + h }
  }
  return haut + h
}

const estImage = (i?: { w: number; h: number } | null): i is { w: number; h: number } => !!i && i.w > 0 && i.h > 0

export function composerAffichePoeme(
  e: { titre?: string; texte?: string; image?: { w: number; h: number } | null },
  mesurer: Mesure, format: Format = STORY,
): Affiche {
  const vers = (e.texte ?? '').split('\n').map(l => l.trim()).filter(Boolean).map((l, i) => (i === 0 ? enCapitale(l) : l))
  const titre = e.titre?.trim() || null
  const largeur = format.w - 2 * MARGE
  const { contenuHaut: haut, contenuBas: bas } = format

  if (estImage(e.image)) {
    const max = Math.min(IMAGE_MAX, bas - haut - 200)
    let a = vierge(format)
    for (let h = max; ; h -= 40) {
      const dernier = h - 40 < IMAGE_MIN
      a = vierge(format)
      const sous = poserImage(a, e.image, false, h, titre, mesurer)
      if (compositionDe(vers) === 'grand') {
        if (composerAuFil(a, vers, sous, bas, mesurer, dernier ? 40 : 104)) return a
        if (!dernier) continue
      }
      const c = composerVers(vers, bas - sous, largeur, mesurer, { grand: false, plancher: dernier ? format.corpsMin : 50, coupe: dernier })
      if (c.plein || dernier) { poserMorceaux(a, c, sous, bas, false); return a }
    }
  }

  const a = vierge(format)
  let y = haut
  if (titre) {
    const m = mesurerMorceau(titre, 'bodoni', titre.length > 26 ? 92 : 138, largeur, 0, mesurer)
    y += 18
    m.lignes.forEach((texte, l) => a.lignes.push({ texte, lettre: 'bodoni', taille: m.taille, x: MARGE, y: y + (HAUT + l * 0.86) * m.taille }))
    const h = m.h - (m.lignes.length - 1) * 0.08 * m.taille
    a.boites.push({ nom: 'titre', haut: y, bas: y + h, gauche: MARGE, droite: format.w - MARGE })
    y += h + 14
    a.bandes.push({ haut, bas: y })
  }
  const grand = compositionDe(vers) === 'grand'
  // Le cadavre gravé tient la droite d'une phrase en morceaux, comme à l'écran.
  const grave = grand && vers.length >= 3
  const c = composerVers(vers, bas - y, grave ? format.w * 0.61 - MARGE : largeur, mesurer, { grand, plancher: format.corpsMin, coupe: true })
  if (grave) a.cadavre = { x: format.w * 0.78, y: y + 34, u: Math.min(2.42, (bas - y) / 470), bas }
  // Des bandes égales, si le plus haut morceau y tient.
  const egales = grand && c.morceaux.every(m => m.h + 2 * blanc(m) <= (bas - y) / c.morceaux.length)
  poserMorceaux(a, c, y, bas, egales)
  return a
}

export function composerAfficheDessin(
  e: { titre?: string; texte?: string; image?: { w: number; h: number } | null },
  mesurer: Mesure, format: Format = STORY,
): Affiche {
  const { contenuHaut: haut, contenuBas: bas } = format
  const largeur = format.w - 2 * MARGE
  const a = vierge(format)
  const brut = (e.texte ?? '').replace(/\s+/g, ' ').trim()
  let lecture: Morceau | null = null
  if (brut) {
    for (let t = 54; t >= 34; t -= 4) {
      lecture = mesurerMorceau(`« ${brut} »`, 'phrase', t, largeur, 0, mesurer)
      if (lecture.h <= 250) break
    }
    if (lecture!.h > 250) {
      const n = Math.floor((250 - (HAUT + BAS) * lecture!.taille) / (INTERLIGNE.phrase * lecture!.taille)) + 1
      const lignes = lecture!.lignes.slice(0, n)
      const fonte = police('phrase', lecture!.taille)
      let fin = lignes[n - 1]
      do fin = fin.replace(/\s+\S*$/, ''); while (/\s/.test(fin) && mesurer(`${fin} […] »`, fonte, 0) > largeur)
      lignes[n - 1] = `${fin} […] »`
      lecture = { ...lecture!, lignes, h: (n - 1) * lecture!.taille * INTERLIGNE.phrase + (HAUT + BAS) * lecture!.taille }
    }
  }
  let sous = haut
  if (estImage(e.image)) {
    const zone = bas - haut - (lecture ? lecture.h + 70 : 0)
    // Le rouleau : une bande très horizontale se couche à la verticale.
    const tourner = e.image.w / e.image.h > 1.6
    sous = poserImage(a, e.image, tourner, zone, e.titre?.trim() || tr('Cadavre dessiné', 'Drawn corpse'), mesurer)
  }
  if (lecture) poserMorceaux(a, { morceaux: [lecture], h: lecture.h, plein: true }, sous, bas, false)
  return a
}

// ─── Ce que le partage emporte ──────────────────────────────────────────────

/**
 * L'invitation, dans la langue du joueur. Elle était codée en dur en
 * français (« Ajoute ta main au cadavre. ») et sortait telle quelle sur
 * l'affiche anglaise. Elle mène au poème du jour : le seul lieu où un
 * inconnu peut ajouter sa main le jour même, sans compte et sans salon.
 */
export function invitationDuJour(): string {
  return tr('Ajoute ta main au poème du jour.', "Add your hand to today's poem.")
}

export const CHEMIN_INVITATION = '/poeme-du-jour'

/**
 * Le texte qui accompagne le fichier dans la feuille de partage. Il n'y en
 * avait aucun : sur une messagerie, le destinataire recevait une vidéo et
 * rien sur quoi appuyer.
 */
export function texteDuPartage(invitation: string, lien: string): string {
  return `${invitation}\n${lien}`
}
