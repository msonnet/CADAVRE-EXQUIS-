import { papierDeLaFeuille, grainDuPapier } from '../lib/papier'
import React, { useState, useMemo, useCallback, createContext, useContext, useEffect, useLayoutEffect, useRef } from 'react'
import { tr } from '../i18n'
import { mulberry32, pickOne, pickN } from './prng'
import { MOTIFS, motifDuTirage, type Motif } from './collages'
import {
  AMBIANCE_POOL, AMBIANCES, type AmbianceKey, type Ambiance, type Accent,
  CITATIONS, ETIQ_POOL, HEURES_NOCTURNES, MARGINALIA,
  type Citation, type MargEntry, type ColorSchema,
} from './pools'
import { garantirContraste, plafondLuminosite } from './contraste'

/** Au-delà, une gravure claire éblouit sur une ambiance sombre (décidé avec l'auteur le 7 novembre). */
export const PLAFOND_GRAVURE = 6.5

/**
 * Le filtre du motif du jour.
 *
 * Une gravure en couleurs d'origine ne s'inverse jamais : elle garde ses
 * couleurs, et seule sa lumière baisse si son papier dépasse le plafond de
 * contraste sur le fond — luminosité et un peu de saturation, jamais
 * d'opacité (le fond transparaîtrait). Plus une ombre portée : c'est un
 * objet posé sur la page.
 */
export function filtreSymbole(motif: Motif, fond: string | undefined): string {
  const f = fond ? plafondLuminosite(motif.papier, fond, PLAFOND_GRAVURE) : 1
  const ombre = 'drop-shadow(1px 2px 1.5px rgba(0,0,0,0.22))'
  return f < 1 ? `brightness(${f}) saturate(0.88) ${ombre}` : ombre
}

// ════════════════════════════════════════════════
// SÉANCE — composition unique par seed
// ════════════════════════════════════════════════

/**
 * Un accent qui ne se confond pas avec l'encre.
 *
 * Sur les trois ambiances SOMBRES — minuit, encre, argile — le quatrième
 * accent EST la couleur de l'encre : le crème du papier, qui sur un fond
 * noir joue le rôle des deux. La palette n'offre donc que quatre couleurs
 * distinctes là où la page des Règles en distingue cinq.
 *
 * Plutôt que d'inventer une teinte — ce serait décider de l'identité
 * visuelle à la place de son auteur —, on prend le `hover` de cet accent.
 * C'est une couleur ÉCRITE dans la palette, conçue comme sa voisine claire,
 * et elle est distincte de l'encre sur les trois ambiances concernées.
 *
 * La règle vaut pour les quatre accents et pas seulement pour le dernier :
 * l'indice de départ est tiré au sort, la collision peut tomber n'importe
 * où dans la file.
 */
function horsEncre(a: Accent, ink: string, bg: string): string {
  const brut = a.hex.toLowerCase() === ink.toLowerCase() ? a.hover : a.hex
  return garantirContraste(brut, bg, 4.5)
}

export interface SeanceReve {
  seed: number
  ambiance: Ambiance
  accent: Accent
  accent2: Accent
  /** Le motif du jour (un par jour de la semaine) — affiché sur l'accueil seulement. */
  symbole: Motif
  symbolSide: 'left' | 'right'
  citation: Citation
  etiqs: [string, string]
  margs: MargEntry[]
  heure: string
  titreRotation: number
  idxBiais: number
  angleBiais: number
  retirer: () => void
  /** Compat ancienne API — seance.colorSchema.hex / .bg / .encre / .second */
  colorSchema: ColorSchema
}

const ReveCtx = createContext<SeanceReve | null>(null)

/** Exportée pour les mesures : elles balaient les tirages par le VRAI code, pas par une recopie. */
export function composerSeance(seed: number): SeanceReve {
  const rng = mulberry32(seed)
  const ambianceKey = pickOne(rng, AMBIANCE_POOL) as AmbianceKey
  const ambianceBrute = AMBIANCES[ambianceKey]

  /*
    QUATRE accents distincts, et non deux.

    Chaque ambiance en porte quatre ; on n'en exposait que deux, si bien que
    tout écran ayant plus de deux rubriques à distinguer retombait sur
    l'encre. La page des Règles en compte cinq — cadavre écrit, dessiné,
    Atelier, poème du jour, encrier — et deux paires y portaient la même
    couleur.

    Les deux suivants sont pris dans le MÊME pool et à la suite : la page
    reste dans la palette du jour, elle ne se met pas à emprunter des
    teintes à une autre ambiance.
  */
  const nbAccents = ambianceBrute.accents.length
  const accentIdx = Math.floor(rng() * nbAccents)
  const accentA = (i: number) => ambianceBrute.accents[(accentIdx + i) % nbAccents]
  const accentBrut = accentA(0)
  const accent2Brut = accentA(1)

  // Plancher de contraste : quel que soit le tirage, l'encre tient 4.5:1
  // sur le fond (corps de texte), les accents et l'encre douce 4.5/3.2,
  // et le texte des boutons 4.5:1 sur l'accent qui leur sert de fond.
  const bg = ambianceBrute.bg
  const ambiance: Ambiance = {
    ...ambianceBrute,
    ink: garantirContraste(ambianceBrute.ink, bg, 4.5),
    inkSoft: garantirContraste(ambianceBrute.inkSoft, bg, 3.2),
    buttonText: garantirContraste(ambianceBrute.buttonText, accentBrut.hex, 4.5),
  }
  const accent: Accent = {
    ...accentBrut,
    hex: garantirContraste(accentBrut.hex, bg, 4.5),
    hover: garantirContraste(accentBrut.hover, bg, 4.5),
  }
  const accent2: Accent = { ...accent2Brut, hex: garantirContraste(accent2Brut.hex, bg, 4.5) }

  // Le motif suit l'ambiance : il est tiré de la même graine, et change avec
  // elle (décision de l'auteur, 8 novembre ; `graineSuivante` garantit qu'il
  // change vraiment). Il prend le premier des six tirages que consommait
  // l'ancienne pioche des dessins ; les cinq autres sont consommés quand
  // même : sans eux, le côté du symbole, la citation, les étiquettes,
  // l'heure… de chaque graine auraient tous changé.
  const symbole = motifDuTirage(rng())
  for (let i = 0; i < 5; i++) rng()
  const symbolSide = rng() > 0.5 ? 'right' : 'left'
  const citation = pickOne(rng, CITATIONS)
  const etiqs = pickOne(rng, ETIQ_POOL)
  const margs = pickN(rng, MARGINALIA, 4)
  const heure = pickOne(rng, HEURES_NOCTURNES)
  const titreRotation = rng() * 2 - 1
  const idxBiais = Math.floor(rng() * 14)
  const angleBiais = rng() * 12 - 6

  return {
    seed, ambiance, accent, accent2, symbole, symbolSide,
    citation, etiqs, margs, heure,
    titreRotation, idxBiais, angleBiais,
    retirer: () => {},
    colorSchema: {
      name: ambiance.name,
      hex: accent.hex,
      bg: ambiance.bg,
      encre: ambiance.ink,
      second: horsEncre(accent2Brut, ambiance.ink, bg),
      // Le même plancher de contraste que les deux premiers : une rubrique
      // ne devient pas illisible parce qu'elle est la troisième.
      tierce: horsEncre(accentA(2), ambiance.ink, bg),
      quarte: horsEncre(accentA(3), ambiance.ink, bg),
    },
  }
}

/**
 * L'ambiance du jour — et pourquoi elle est persistée.
 *
 * Les Réglages annoncent « Chaque jour, une ambiance est tirée au sort ».
 * C'était faux : la graine venait d'un `Math.random()` au montage et rien ne
 * la conservait. Mesuré le 12 septembre — N° 935 puis N° 767 sur un simple
 * rechargement de page. Le feuillet changeait de numéro et de couleur sous
 * les pieds du joueur, plusieurs fois par partie.
 *
 * On stocke donc la graine avec SON JOUR, et on ne retire que si le jour a
 * changé. Le bouton « Nouvelle ambiance » reste le moyen de forcer : il
 * réécrit la graine ET le jour, si bien qu'un tirage volontaire tient
 * jusqu'au lendemain comme un tirage naturel.
 *
 * Jour LOCAL et non UTC : le passage d'un jour à l'autre suit le fuseau du
 * joueur, comme la série quotidienne de `utils/streak.ts`.
 */
const CLE_AMBIANCE = 'cadavre-ambiance'

function jourLocal(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const j = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${j}`
}

function tirerGraine(hasard: () => number = Math.random): number {
  return Math.floor(hasard() * 100000)
}

/**
 * Une graine neuve, dont le motif n'est PAS celui de la précédente.
 *
 * L'auteur : « je veux que le changement ait lieu à chaque changement
 * d'ambiance ». Avec quatre motifs, une graine tirée au hasard retombait sur
 * le même une fois sur quatre : « Nouvelle ambiance » changeait les couleurs
 * sous un motif immobile. On retire donc tant que le motif est le même.
 * Exportée pour les mesures, avec son hasard.
 */
export function graineSuivante(ancienne: number | null, hasard: () => number = Math.random): number {
  if (ancienne === null || MOTIFS.length < 2) return tirerGraine(hasard)
  const avant = composerSeance(ancienne).symbole.id
  for (let i = 0; i < 64; i++) {
    const neuve = tirerGraine(hasard)
    if (composerSeance(neuve).symbole.id !== avant) return neuve
  }
  return tirerGraine(hasard)
}

/** La graine du jour : celle d'aujourd'hui si elle existe, sinon une neuve. */
function graineDuJour(): number {
  let hier: number | null = null
  try {
    const brut = localStorage.getItem(CLE_AMBIANCE)
    if (brut) {
      const { graine, jour } = JSON.parse(brut) as { graine: number; jour: string }
      if (jour === jourLocal() && Number.isFinite(graine)) return graine
      if (Number.isFinite(graine)) hier = graine
    }
  } catch { /* stockage refusé : on tire, simplement */ }
  // Le jour a changé : l'ambiance change, et le motif avec elle.
  const neuve = graineSuivante(hier)
  poserGraine(neuve)
  return neuve
}

function poserGraine(graine: number): void {
  try {
    localStorage.setItem(CLE_AMBIANCE, JSON.stringify({ graine, jour: jourLocal() }))
  } catch { /* navigation privée : l'ambiance vivra le temps de l'onglet */ }
}

export function ReveProvider({ children }: { children: React.ReactNode }) {
  const [seed, setSeed] = useState<number>(graineDuJour)
  const graineCourante = useRef(seed)
  graineCourante.current = seed

  const retirer = useCallback(() => {
    const neuve = graineSuivante(graineCourante.current)
    poserGraine(neuve)
    setSeed(neuve)
  }, [])

  const seance = useMemo<SeanceReve>(() => {
    const s = composerSeance(seed)
    s.retirer = retirer
    return s
  }, [seed, retirer])

  // Écrit les variables CSS sur :root pour que toutes les pages s'adaptent
  useEffect(() => {
    if (typeof document === 'undefined') return
    const r = document.documentElement
    const a = seance.ambiance
    const acc = seance.accent
    r.style.setProperty('--reve-bg', a.bg)
    r.style.setProperty('--reve-ink', a.ink)
    r.style.setProperty('--reve-ink-soft', a.inkSoft)
    r.style.setProperty('--reve-ink-faint', a.inkFaint)
    r.style.setProperty('--reve-rule', a.rule)
    r.style.setProperty('--reve-accent', acc.hex)
    r.style.setProperty('--reve-accent-hover', acc.hover)
    r.style.setProperty('--reve-accent-2', seance.accent2.hex)
    r.style.setProperty('--reve-button-text', a.buttonText)
    r.style.setProperty('--reve-halo', a.halo ?? 'none')
    r.style.setProperty('--reve-papier', a.bg)
    r.style.setProperty('--reve-encre', a.ink)
    // La feuille du jeu : la même partout — l'écriture, le passage, le poème
    // du jour — que celle de la fin de partie (`lib/papier.ts`).
    const f = papierDeLaFeuille(a.bg, a.ink)
    r.style.setProperty('--feuille', f.couleur)
    r.style.setProperty('--feuille-dos', f.dos)
    r.style.setProperty('--feuille-ombre', f.ombre)
    r.style.setProperty('--feuille-grain', grainDuPapier(f.sombre) ?? 'none')
  }, [seance])

  return (
    <ReveCtx.Provider value={seance}>
      {children}
    </ReveCtx.Provider>
  )
}

export function useReve(): SeanceReve | null {
  return useContext(ReveCtx)
}

// ════════════════════════════════════════════════
// ZONES PAR ÉCRAN
// ════════════════════════════════════════════════

export type Variant =
  | 'accueil'
  | 'config'
  | 'jeu'
  | 'jeu-ia'
  | 'jeu-dessin'
  | 'multi'
  | 'fin'
  | 'fin-image'
  | 'biblio'
  | 'detail'
  | 'aide'
  | 'atelier'
  | 'config-dessin'
  | 'fin-dessin'

interface VariantZones {
  symbol: { top?: string; bottom?: string; left?: string; right?: string; sizeMul: number } | null
  etiqs: React.CSSProperties[]
  stripesMax: number
  citation: boolean
  signature: boolean
  verticalTitle?: { side: 'left' | 'right' } | null
}

const ZONES: Record<Variant, VariantZones> = {
  accueil: {
    symbol: { top: '10%', sizeMul: 1.5 },
    etiqs: [],
    stripesMax: 0,
    citation: true,
    signature: true,
    verticalTitle: { side: 'right' },
  },
  config: {
    symbol: { top: '12%', right: '4%', sizeMul: 0.6 },
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  atelier: {
    // En bas à droite : le haut de la page Atelier est un paragraphe
    // pleine largeur, le symbole en haut chevauchait le texte.
    symbol: { bottom: '17%', right: '5%', sizeMul: 0.5 },
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  'config-dessin': {
    symbol: { top: '12%', right: '4%', sizeMul: 0.6 },
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  jeu: {
    symbol: { bottom: '14%', right: '4%', sizeMul: 0.5 },
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  'jeu-ia': {
    symbol: { top: '20%', sizeMul: 0.7 },
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  'jeu-dessin': {
    symbol: { bottom: '10%', right: '4%', sizeMul: 0.45 },
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  multi: {
    symbol: { top: '14%', sizeMul: 0.65 },
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  fin: {
    symbol: { top: '12%', right: '5%', sizeMul: 0.55 },
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  'fin-dessin': {
    symbol: { top: '12%', right: '5%', sizeMul: 0.55 },
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  'fin-image': {
    symbol: null,
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  biblio: {
    symbol: { bottom: '18%', right: '4%', sizeMul: 0.38 },
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  aide: {
    symbol: null,
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
  detail: {
    // À droite, comme « fin » : à gauche il chevauchait le titre et
    // « TAP POUR NOMMER » (texte aligné à gauche sur cette page).
    symbol: { top: '12%', right: '5%', sizeMul: 0.45 },
    etiqs: [],
    stripesMax: 0,
    citation: false,
    signature: false,
  },
}

// ════════════════════════════════════════════════
// DECOR — composant central
// ════════════════════════════════════════════════

interface DecorProps {
  variant: Variant
  hideCitation?: boolean
  hideSignature?: boolean
}

export function Decor({ variant, hideCitation, hideSignature }: DecorProps) {
  const s = useReve()
  if (!s) return null
  const zones = ZONES[variant]

  let symbolPos = zones.symbol
  if (variant === 'accueil' && symbolPos) {
    symbolPos = { ...symbolPos, [s.symbolSide]: '3%' } as VariantZones['symbol']
  }
  if ((variant === 'jeu-ia' || variant === 'multi') && symbolPos) {
    symbolPos = { ...symbolPos, left: '50%' } as VariantZones['symbol']
  }

  return (
    <>
      {zones.verticalTitle && (
        <VerticalAccent
          side={s.symbolSide === 'right' ? 'left' : 'right'}
          rotation={s.titreRotation}
        />
      )}

      {/* Le motif du jour vit sur l'ACCUEIL seulement (décision de l'auteur,
          7 novembre) ; les autres pages n'ont plus de symbole. */}
      {variant === 'accueil' && symbolPos && (
        <SymboleAvecCartel
          // Remonté quand l'ambiance change de motif : le nouveau retombe.
          key={s.symbole.id}
          symbole={s.symbole}
          pos={symbolPos}
          variant={variant}
        />
      )}

      {zones.etiqs.map((style, i) => (
        <Etiquette key={i} style={{ ...style, position: 'absolute' as const }} delay={0.9 + i * 0.2}>
          {s.etiqs[i % 2]}
        </Etiquette>
      ))}

      {zones.citation && !hideCitation && <CitationManifeste />}
      {zones.signature && !hideSignature && <SignatureReve />}
    </>
  )
}

// ─── Sous-composants ──

function VerticalAccent({ side, rotation }: { side: 'left' | 'right'; rotation: number }) {
  return (
    <div style={{
      position: 'absolute', top: '7%',
      [side]: 0,
      writingMode: 'vertical-rl',
      fontFamily: "'Fraunces', 'Bodoni Moda', serif",
      fontWeight: 900, fontStyle: 'italic',
      // Bornée par la HAUTEUR autant que par la largeur : le mot court sur
      // la verticale, et sur un écran 16:9 (360 × 640, les Android d'entrée
      // de gamme) ou en grand texte, il descendait jusque dans la citation.
      fontSize: 'clamp(2.8rem, min(17vw, 7.5dvh), 6.5rem)',
      lineHeight: 0.88, letterSpacing: '-0.03em',
      color: 'var(--reve-ink)',
      transform: rotation ? `rotate(${rotation}deg)` : undefined,
      zIndex: 2, pointerEvents: 'none',
      animation: 'inkBloomQ 1.2s 0.2s both',
    } as React.CSSProperties}>CADAVRE</div>
  )
}

/**
 * La vignette cède la place.
 *
 * ── Ce que la mesure a dit ────────────────────────────────────────────────
 *
 * Le collage d'ambiance est posé en absolu, à une place tirée au sort, sans
 * rien savoir de ce qu'il y a dessous. Relevé sur iPhone 14 Pro émulé : il
 * recouvre la carte « I. Phrase courte » des préparatifs, et le champ de
 * saisie du vers à l'Atelier. Deux écrans, pas les cinq du rapport — mais
 * l'un des deux est le champ où l'on écrit.
 *
 * Il porte déjà `pointer-events: none` : la gêne est visuelle, pas
 * fonctionnelle, et c'est bien pour ça que `pointer-events` ne suffisait pas.
 *
 * ── Ce qu'on ne voulait pas faire ─────────────────────────────────────────
 *
 * Lui réserver une bande d'en-tête réglait le problème et tuait l'essentiel :
 * c'est le placement libre qui fait qu'aucun écran ne ressemble au précédent.
 * On lui garde donc sa liberté et on lui retire seulement le droit de mordre.
 *
 * ── Comment ───────────────────────────────────────────────────────────────
 *
 * Après la mise en page, on mesure ce que la vignette recouvre. Si elle mord
 * sur un élément interactif, on essaie quelques places voisines et on retient
 * celle qui recouvre le moins. Le décalage est un `translate`, donc il ne
 * déplace rien d'autre et ne déclenche aucun recalcul de mise en page.
 */

/**
 * Les décalages tentés, en anneaux autour de la place d'origine.
 *
 * Premier jet : onze décalages fixes. Ça marchait sur les deux écrans
 * mesurés et échouait sur d'autres tirages d'ambiance — la place de départ
 * étant elle-même aléatoire, un jeu fixe de onze positions ne couvre rien.
 *
 * On cherche donc en spirale : le plus près d'abord, et on s'arrête au
 * premier emplacement libre. La vignette reste ainsi le plus près possible
 * de là où le sort l'avait posée.
 */
const ECARTS: [number, number][] = (() => {
  const out: [number, number][] = [[0, 0]]
  for (let r = 40; r <= 360; r += 40) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2
      out.push([Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)])
    }
  }
  return out
})()

function useEcarterDuTexte(ref: React.RefObject<HTMLDivElement | null>, opaque = false) {
  const [ecart, setEcart] = useState<[number, number]>([0, 0])

  useLayoutEffect(() => {
    const noeud = ref.current
    if (!noeud) return

    const replacer = () => {
      // ── Mesurer la place D'ORIGINE, transition gelée ──
      //
      // Effacer le décalage ne suffit pas : l'élément porte une transition de
      // 450 ms, donc l'effacer lance une animation et `getBoundingClientRect`
      // rend une position en cours de route. Toutes les mesures après la
      // première étaient ainsi fausses, et la vignette restait sur un
      // recouvrement qu'elle croyait minimal.
      const transitionAvant = noeud.style.transition
      const decalageAvant = noeud.style.translate
      noeud.style.transition = 'none'
      noeud.style.translate = ''
      void noeud.offsetWidth                       // force le recalcul
      const base = noeud.getBoundingClientRect()
      noeud.style.translate = decalageAvant
      void noeud.offsetWidth
      noeud.style.transition = transitionAvant
      if (base.width === 0) return

      const obstacles = [...document.querySelectorAll(
        'button, a[href], input, textarea, [role="button"]',
      )]
        .map(e => e.getBoundingClientRect())
        .filter(r => r.width > 0 && r.height > 0)

      // Une gravure OPAQUE (le phénakistiscope) cache ce qu'elle recouvre :
      // elle s'écarte aussi du texte. Les lignes elles-mêmes, pas leurs
      // blocs — un titre occupe toute la largeur, ses mots non. Les dessins
      // au trait, transparents, gardent leur liberté d'avant.
      if (opaque) {
        for (const el of document.querySelectorAll('h1, h2, h3, p, label')) {
          if (noeud.contains(el)) continue
          const plage = document.createRange()
          plage.selectNodeContents(el)
          for (const r of plage.getClientRects()) if (r.width > 0 && r.height > 0) obstacles.push(r)
        }
      }

      const recouvrement = ([dx, dy]: [number, number]) => {
        const l = base.left + dx, t = base.top + dy
        const r = l + base.width, b = t + base.height
        // Hors de l'écran : pire que tout, on ne veut pas la perdre.
        if (l < 0 || t < 0 || r > window.innerWidth || b > window.innerHeight) return Infinity
        return obstacles.reduce((somme, o) => {
          const w = Math.min(r, o.right) - Math.max(l, o.left)
          const h = Math.min(b, o.bottom) - Math.max(t, o.top)
          return somme + (w > 0 && h > 0 ? w * h : 0)
        }, 0)
      }

      const surPlace = recouvrement([0, 0])
      if (surPlace === 0) { setEcart([0, 0]); return }

      let meilleur: [number, number] = [0, 0]
      let score = surPlace
      for (const e of ECARTS) {
        const v = recouvrement(e)
        if (v < score) { score = v; meilleur = e }
        if (score === 0) break
      }
      setEcart(meilleur)
    }

    // ── Mesurer une fois ne suffit pas ──
    //
    // Le décor se monte avant le contenu : au premier relevé, la carte ou le
    // champ de saisie n'existent pas encore. Et à l'Atelier le champ est
    // remonté à chaque tour — une vignette placée au premier vers se
    // retrouverait sous le onzième.
    //
    // On observe donc les ajouts et retraits de nœuds. Seul `childList` est
    // écouté : notre propre écriture est un changement d'ATTRIBUT, elle ne
    // peut donc pas se rappeler elle-même en boucle.
    let attente: number | undefined
    const bientot = () => {
      window.clearTimeout(attente)
      attente = window.setTimeout(replacer, 160)
    }

    const t = requestAnimationFrame(() => requestAnimationFrame(replacer))
    const oeil = new MutationObserver(bientot)
    oeil.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', bientot)
    return () => {
      cancelAnimationFrame(t)
      window.clearTimeout(attente)
      oeil.disconnect()
      window.removeEventListener('resize', bientot)
    }
  }, [ref, opaque])

  return ecart
}


function SymboleAvecCartel({
  symbole, pos, variant,
}: {
  symbole: Motif
  pos: NonNullable<VariantZones['symbol']>
  variant: Variant
}) {
  const s = useReve()
  const boite = useRef<HTMLDivElement>(null)
  // Une gravure est opaque : elle s'écarte aussi du texte.
  const [dx, dy] = useEcarterDuTexte(boite, true)
  const Draw = symbole.draw
  const size = symbole.w * pos.sizeMul
  const isCentered = variant === 'jeu-ia' || variant === 'multi'
  const showCartel = variant === 'accueil'
  return (
    // Outer: position + centering + responsive CSS scale (not touched by inner animation)
    <div
      ref={boite}
      data-motif={symbole.id}
      className={variant === 'accueil' ? 'decor-symbol-accueil' : undefined}
      style={{
        position: 'absolute',
        top: pos.top, bottom: pos.bottom,
        left: pos.left, right: pos.right,
        transform: isCentered ? 'translateX(-50%)' : undefined,
        // `translate` et non `transform` : le second porte déjà le centrage.
        translate: dx || dy ? `${dx}px ${dy}px` : undefined,
        transition: 'translate 0.45s cubic-bezier(0.2, 0.8, 0.2, 1)',
        zIndex: 3, pointerEvents: 'none',
      }}
    >
      {/* Inner: drop animation runs here, separate so CSS scale above isn't overridden */}
      <div style={{
        opacity: 0,
        animation: 'symbolDrop 1.1s cubic-bezier(0.34, 1.2, 0.64, 1) 0.5s both',
      }}>
        <div style={{ filter: filtreSymbole(symbole, s?.ambiance.bg) }}>
          <Draw w={size} />
        </div>
        {showCartel && (
          <div style={{
            // La légende d'une planche gravée : deux lignes sous l'image,
            // sans cadre ni ombre. Le cartel encadré et penché faisait un
            // second objet à côté du premier.
            marginTop: 8,
            fontFamily: "'Playfair Display', serif",
            color: 'var(--reve-ink)',
            maxWidth: Math.max(size, 210), lineHeight: 1.3,
            textAlign: s?.symbolSide === 'left' ? 'left' : 'right',
            marginLeft: s?.symbolSide === 'left' ? 0 : 'auto',
          }}>
            <div style={{ fontSize: 15, fontWeight: 600 }}>{symbole.label}</div>
            <div style={{ fontSize: 13, fontStyle: 'italic', opacity: 0.72 }}>{symbole.ref}</div>
          </div>
        )}
      </div>
    </div>
  )
}

function Etiquette({ children, style, delay }: { children: React.ReactNode; style: React.CSSProperties; delay: number }) {
  return (
    <div style={{
      ...style,
      background: 'rgba(128,128,128,0.12)',
      padding: '6px 12px 7px',
      fontFamily: "'Raleway', sans-serif",
      fontSize: 17, lineHeight: 1.3,
      color: 'var(--reve-ink)',
      boxShadow: '1px 2px 0 rgba(0,0,0,0.18)',
      zIndex: 6, opacity: 0,
      animation: `etiqDrop 0.7s ease-out ${delay}s both`,
      pointerEvents: 'none',
    }}>{children}</div>
  )
}

function CitationManifeste() {
  const s = useReve()!
  return (
    <div style={{
      position: 'absolute', bottom: '20%', left: '5%', right: '5%',
      opacity: 0, animation: 'fadeInQ 0.8s 1.3s both',
      zIndex: 4, pointerEvents: 'none',
    }}>
      <span style={{
        fontFamily: "'Playfair Display', serif",
        fontStyle: 'italic', fontWeight: 500,
        fontSize: 18, lineHeight: 1.55,
        color: 'var(--reve-ink)',
        display: 'block',
      }}>{s.citation.t}</span>
      <div style={{
        fontSize: 17, fontWeight: 600,
        letterSpacing: '0.01em',
        fontFamily: "'Raleway', sans-serif",
        color: 'var(--reve-accent-2)', marginTop: 8,
      }}>{s.citation.a}</div>
    </div>
  )
}

function SignatureReve() {
  const s = useReve()!
  return (
    <div style={{
      position: 'absolute', bottom: 6, right: 12,
      fontFamily: "'Raleway', sans-serif",
      fontWeight: 500,
      color: 'var(--reve-accent-2)',
      fontSize: 17, opacity: 0.75,
      pointerEvents: 'none', zIndex: 6,
      animation: 'fadeInQ 0.8s 1.8s both',
    }}>{tr('rêvé à', 'dreamt at')} {s.heure}</div>
  )
}

// ════════════════════════════════════════════════
// HeaderKeywords — bandeau pipe-séparé
// ════════════════════════════════════════════════
const KEYWORDS_POOL = [
  'rêve', 'inconscient', 'sept voix', 'fragment',
  'plume', 'anonyme', 'automatique', 'collage',
  'soluble', 'cadavre', 'syntaxe', 'mémoire',
]

export function HeaderKeywords({ count = 8 }: { count?: number }) {
  const s = useReve()
  if (!s) return null
  const rng = mulberry32(s.seed + 999)
  const words = pickN(rng, KEYWORDS_POOL, count)
  const half = Math.ceil(count / 2)
  return (
    <div style={{ position: 'absolute', top: '3%', left: '5%', right: '5%', zIndex: 3, pointerEvents: 'none' }}>
      <div style={{
        fontSize: 17,
        fontFamily: "'Raleway', sans-serif",
        fontWeight: 500,
        color: 'var(--reve-accent)',
        lineHeight: 1.55, letterSpacing: '0.01em',
      }}>
        {words.slice(0, half).join(' | ')}<br />
        {words.slice(half).join(' | ')}
      </div>
      <hr style={{ border: 'none', borderTop: '1.3px solid var(--reve-accent)', marginTop: 6 }} />
    </div>
  )
}
