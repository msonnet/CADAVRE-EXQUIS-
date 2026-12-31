import React, { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { grainDuPapier, papierDeLaFeuille } from '../lib/papier'
import { langueActuelle } from '../i18n'
import { mulberry32, pickOne } from './prng'
import { cadavreDuTirage, cleDuCadavre, type Cadavre } from './morceaux'
import { AMBIANCES, AMBIANCE_POOL, papierDuCahier, type AmbianceKey, type Cahier, type ColorSchema } from './papiers'

/**
 * La séance : ce qu'une graine décide — le papier du jour, et le cadavre
 * imprimé sur l'accueil.
 */
export interface SeanceReve {
  seed: number
  /** Le papier de l'écran : celui du jour, ou celui du cahier où l'on est. */
  ambiance: { id: AmbianceKey; name: string; bg: string; ink: string; buttonText: string }
  /** L'encre. Il n'y a pas de seconde couleur (`papiers.ts`). */
  accent: { hex: string }
  cadavre: Cadavre
  retirer: () => void
  colorSchema: ColorSchema
}

/** Exportée pour les mesures : elles balaient les tirages par le VRAI code. */
export function composerSeance(seed: number, cahier: Cahier = 'jeu'): SeanceReve {
  const rng = mulberry32(seed)
  const duJour = pickOne(rng, AMBIANCE_POOL)
  const cadavre = cadavreDuTirage(rng(), rng(), rng())
  const p = AMBIANCES[papierDuCahier(duJour, cahier)]
  const name = langueActuelle() === 'en' ? AMBIANCES[duJour].nameEn : AMBIANCES[duJour].name
  return {
    seed,
    // Les lettres d'un aplat sont la couleur du papier : l'aplat est l'encre.
    ambiance: { id: p.id, name, bg: p.bg, ink: p.ink, buttonText: p.bg },
    accent: { hex: p.ink },
    cadavre,
    retirer: () => {},
    colorSchema: { name, bg: p.bg, encre: p.ink, hex: p.ink },
  }
}

/**
 * L'ambiance du jour — et pourquoi elle est persistée.
 *
 * On stocke la graine avec SON JOUR, et on ne retire que si le jour a changé :
 * sans cela le papier changeait sous les pieds du joueur à chaque
 * rechargement. Le bouton « Nouvelle ambiance » réécrit la graine ET le jour,
 * si bien qu'un tirage volontaire tient jusqu'au lendemain.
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
 * Une graine neuve, dont ni le papier ni le cadavre ne sont ceux d'avant.
 *
 * L'auteur : « je veux que le changement ait lieu à chaque changement
 * d'ambiance ». Avec sept papiers et douze cadavres, une graine au hasard
 * retombait souvent sur l'un ou l'autre : on retire tant que c'est le cas.
 */
export function graineSuivante(ancienne: number | null, hasard: () => number = Math.random): number {
  if (ancienne === null) return tirerGraine(hasard)
  const avant = composerSeance(ancienne)
  for (let i = 0; i < 128; i++) {
    const neuve = tirerGraine(hasard)
    const s = composerSeance(neuve)
    if (s.ambiance.id !== avant.ambiance.id && cleDuCadavre(s.cadavre) !== cleDuCadavre(avant.cadavre)) return neuve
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
  const neuve = graineSuivante(hier)
  poserGraine(neuve)
  return neuve
}

function poserGraine(graine: number): void {
  try {
    localStorage.setItem(CLE_AMBIANCE, JSON.stringify({ graine, jour: jourLocal() }))
  } catch { /* navigation privée : l'ambiance vivra le temps de l'onglet */ }
}

/** Le cahier d'une page, d'après son adresse. */
export function cahierDeLaPage(chemin: string): Cahier {
  if (/^\/(bibliotheque|recolte)/.test(chemin)) return 'recueil'
  if (/^\/(galerie|u\/)/.test(chemin)) return 'galerie'
  if (/^\/voix/.test(chemin)) return 'voix'
  return 'jeu'
}

function ecrireVariables(s: SeanceReve) {
  if (typeof document === 'undefined') return
  const r = document.documentElement.style
  const { bg, ink } = s.ambiance
  for (const v of ['--reve-ink', '--reve-ink-soft', '--reve-ink-faint', '--reve-rule', '--reve-accent', '--reve-accent-hover', '--reve-accent-2', '--reve-encre']) r.setProperty(v, ink)
  for (const v of ['--reve-bg', '--reve-papier', '--reve-button-text']) r.setProperty(v, bg)
  // La feuille du jeu : la même partout — l'écriture, le passage, le poème.
  const f = papierDeLaFeuille(bg, ink)
  r.setProperty('--feuille', f.couleur)
  r.setProperty('--feuille-dos', f.dos)
  r.setProperty('--feuille-ombre', f.ombre)
  r.setProperty('--feuille-grain', grainDuPapier(f.sombre) ?? 'none')
  // La barre d'état du téléphone prend le papier : l'affiche va jusqu'au bord.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
}

const ReveCtx = createContext<SeanceReve | null>(null)
const CahierCtx = createContext<(c: Cahier | null) => void>(() => {})

/** Sous `BrowserRouter` : le papier dépend de la page où l'on est. */
export function ReveProvider({ children }: { children: React.ReactNode }) {
  const [seed, setSeed] = useState<number>(graineDuJour)
  const [force, forcer] = useState<Cahier | null>(null)
  const { pathname } = useLocation()
  const cahier = force ?? cahierDeLaPage(pathname)

  const graineCourante = useRef(seed)
  graineCourante.current = seed
  const retirer = useCallback(() => {
    const neuve = graineSuivante(graineCourante.current)
    poserGraine(neuve)
    setSeed(neuve)
  }, [])

  const seance = useMemo<SeanceReve>(() => ({ ...composerSeance(seed, cahier), retirer }), [seed, cahier, retirer])

  // Avant la peinture, et non après : sinon la page neuve passe une image
  // entière sur le papier de l'ancienne.
  useLayoutEffect(() => ecrireVariables(seance), [seance])

  return (
    <CahierCtx.Provider value={forcer}>
      <ReveCtx.Provider value={seance}>{children}</ReveCtx.Provider>
    </CahierCtx.Provider>
  )
}

export function useReve(): SeanceReve | null {
  return useContext(ReveCtx)
}

/**
 * Change de papier le temps d'un écran : le passage du téléphone, le tour
 * d'une voix. `null` rend le papier de la page.
 */
export function useCahier(cahier: Cahier | null): void {
  const forcer = useContext(CahierCtx)
  useLayoutEffect(() => {
    if (!cahier) return
    forcer(cahier)
    return () => forcer(null)
  }, [cahier, forcer])
}
