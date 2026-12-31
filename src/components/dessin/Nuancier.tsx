import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { tr, langueActuelle } from '../../i18n'
import { rubrique } from '../../lib/typo'
import { grilleNuancier, ENCRES, versRgb, depuisRgb, lireHex, couleurDuSpectre } from '../../lib/trait/couleurs'

/**
 * Le nuancier — trois façons de choisir, comme dans Freeform : la GRILLE
 * (une teinte par colonne), le SPECTRE (on glisse le doigt), les CURSEURS
 * (rouge, vert, bleu et le code). En tête, les encres du jeu ; en pied, les
 * couleurs récentes et la pipette.
 */

type Onglet = 'grille' | 'spectre' | 'curseurs'

interface Props {
  couleur: string
  recentes: string[]
  onChoisir: (c: string) => void
  onPipette: () => void
  onFermer: () => void
  /** Ce qui précède les onglets — le choix du papier, au salon. */
  avant?: React.ReactNode
}

export default function Nuancier({ couleur, recentes, onChoisir, onPipette, onFermer, avant }: Props) {
  const [onglet, setOnglet] = useState<Onglet>('grille')
  const grille = useMemo(grilleNuancier, [])
  const en = langueActuelle() === 'en'
  const ONGLETS: [Onglet, string][] = [['grille', tr('Grille', 'Grid')], ['spectre', tr('Spectre', 'Spectrum')], ['curseurs', tr('Curseurs', 'Sliders')]]
  const pastille = (c: string, choisie: boolean, libelle?: string, taille = 30) => (
    <button key={c + (libelle ?? '')} type="button" onClick={() => onChoisir(c)} aria-label={libelle ?? c} aria-pressed={choisie}
      style={{ width: taille, height: taille, border: '2px solid var(--reve-ink)', padding: 0, cursor: 'pointer', background: c, flex: '0 0 auto',
        outline: choisie ? '4px solid var(--reve-ink)' : 'none', outlineOffset: 1 }} />
  )

  return (
    <>
      {/* Le voile se retire SANS attendre la fin de sa sortie : pendant qu'il
          s'efface, il avalait le premier trait qu'on posait juste après. */}
      <motion.div onClick={onFermer} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: 0.15 } }}
        style={{ position: 'fixed', inset: 0, background: 'transparent', zIndex: 50 }} aria-hidden />
      <motion.div
        role="dialog" aria-label={tr('Couleurs', 'Colors')}
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%', pointerEvents: 'none', transition: { duration: 0.18, ease: 'easeIn' } }} transition={{ duration: 0.28, ease: [0.2, 0.85, 0.25, 1] }}
        style={{
          position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 51,
          background: 'var(--reve-bg)', color: 'var(--reve-ink)', borderTop: '5px solid var(--reve-ink)',
          padding: '4px var(--marge) calc(16px + var(--sa-bottom))', fontFamily: "'League Gothic', sans-serif",
        }}
      >
        <div style={{ maxWidth: 520, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ ...rubrique, fontSize: 26 }}>{tr('Couleurs', 'Colors')}</span>
          <button type="button" className="geste" onClick={onFermer}>{tr('Fermer', 'Close')}</button>
        </div>

        {avant}
        <div role="tablist" aria-label={tr('Façon de choisir', 'How to choose')}
          className="choix" style={{ marginBottom: 12 }}>
          {ONGLETS.map(([o, nom]) => (
            <button key={o} type="button" role="tab" aria-selected={onglet === o} onClick={() => setOnglet(o)}
              className={onglet === o ? 'choix-option choix-retenue' : 'choix-option'}>
              {nom}
            </button>
          ))}
        </div>

        <div role="tabpanel" style={{ minHeight: 236 }}>
          {onglet === 'grille' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', border: '2px solid var(--reve-ink)' }}>
              {grille.flat().map((c, i) => (
                <button key={i} type="button" onClick={() => onChoisir(c)} aria-label={c} aria-pressed={c === couleur.toLowerCase()}
                  style={{ aspectRatio: '1', border: 'none', padding: 0, cursor: 'pointer', background: c,
                    outline: c === couleur.toLowerCase() ? '4px solid var(--reve-ink)' : 'none', outlineOffset: -4, position: 'relative', zIndex: c === couleur.toLowerCase() ? 1 : 0 }} />
              ))}
            </div>
          )}
          {onglet === 'spectre' && <Spectre onChoisir={onChoisir} />}
          {onglet === 'curseurs' && <Curseurs couleur={couleur} onChoisir={onChoisir} />}
        </div>

        <div style={{ marginTop: 12, fontSize: 17 }}>{tr('Encres', 'Inks')}</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
          {ENCRES.map(e => pastille(e.c, e.c === couleur.toLowerCase(), en ? e.nom[1] : e.nom[0]))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14 }}>
          <span style={{ width: 48, height: 48, background: couleur, flex: '0 0 auto', border: '2px solid var(--reve-ink)' }} aria-hidden />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', padding: 6 }}>
            {recentes.length
              ? recentes.map(c => pastille(c, c.toLowerCase() === couleur.toLowerCase(), undefined, 28))
              : <span style={{ fontSize: 15, lineHeight: 1.15, alignSelf: 'center' }}>{tr('Les couleurs posées reviendront ici.', 'Colors you use will appear here.')}</span>}
          </div>
          <button type="button" onClick={onPipette} aria-label={tr('Pipette — prélever une couleur du dessin', 'Eyedropper — pick a color from the drawing')}
            style={{ width: 48, height: 48, border: '2px solid var(--reve-ink)', padding: 0, background: 'none', cursor: 'pointer', flex: '0 0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden><path d="M15.6 2.6a2.4 2.4 0 0 1 1.8 4l-1.6 1.6 0.9 0.9-1.3 1.3-0.9-0.9-6.2 6.2-3 0.8 0.8-3 6.2-6.2-0.9-0.9 1.3-1.3 0.9 0.9 1.6-1.6a2.4 2.4 0 0 1 0.4-0.8z" fill="var(--reve-ink)" /></svg>
          </button>
        </div>
        </div>
      </motion.div>
    </>
  )
}

function Spectre({ onChoisir }: { onChoisir: (c: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current; if (!c) return
    const dpr = window.devicePixelRatio || 1, w = c.clientWidth * dpr, h = c.clientHeight * dpr
    c.width = w; c.height = h
    const ctx = c.getContext('2d'); if (!ctx) return
    const gx = ctx.createLinearGradient(0, 0, w, 0)
    for (let i = 0; i <= 12; i++) gx.addColorStop(i / 12, `hsl(${i * 30},100%,50%)`)
    ctx.fillStyle = gx; ctx.fillRect(0, 0, w, h)
    const gy = ctx.createLinearGradient(0, 0, 0, h)
    gy.addColorStop(0, 'rgba(255,255,255,1)'); gy.addColorStop(0.5, 'rgba(255,255,255,0)'); gy.addColorStop(0.5, 'rgba(0,0,0,0)'); gy.addColorStop(1, 'rgba(0,0,0,1)')
    ctx.fillStyle = gy; ctx.fillRect(0, 0, w, h)
  }, [])
  const [vise, setVise] = useState<{ x: number; y: number } | null>(null)
  const prendre = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height
    setVise({ x: Math.max(0, Math.min(1, fx)), y: Math.max(0, Math.min(1, fy)) })
    onChoisir(couleurDuSpectre(fx, fy))
  }
  return (
    <div style={{ position: 'relative', touchAction: 'none' }}
      onPointerDown={e => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); prendre(e) }}
      onPointerMove={e => { if (e.buttons) prendre(e) }}>
      <canvas ref={ref} aria-label={tr('Spectre des couleurs', 'Color spectrum')} role="img" style={{ width: '100%', height: 236, display: 'block', border: '2px solid var(--reve-ink)', cursor: 'crosshair' }} />
      {vise && <span aria-hidden style={{ position: 'absolute', left: `${vise.x * 100}%`, top: `${vise.y * 100}%`, width: 22, height: 22, margin: '-11px 0 0 -11px', border: '3px solid #0b0a08', outline: '2px solid #fff', pointerEvents: 'none' }} />}
    </div>
  )
}

function Curseurs({ couleur, onChoisir }: { couleur: string; onChoisir: (c: string) => void }) {
  const { r, g, b } = versRgb(couleur)
  const [saisie, setSaisie] = useState(couleur.replace('#', '').toUpperCase())
  useEffect(() => { setSaisie(couleur.replace('#', '').toUpperCase()) }, [couleur])
  const canaux: [string, number, (v: number) => string, string][] = [
    [tr('Rouge', 'Red'), r, v => depuisRgb(v, g, b), `linear-gradient(to right, ${depuisRgb(0, g, b)}, ${depuisRgb(255, g, b)})`],
    [tr('Vert', 'Green'), g, v => depuisRgb(r, v, b), `linear-gradient(to right, ${depuisRgb(r, 0, b)}, ${depuisRgb(r, 255, b)})`],
    [tr('Bleu', 'Blue'), b, v => depuisRgb(r, g, v), `linear-gradient(to right, ${depuisRgb(r, g, 0)}, ${depuisRgb(r, g, 255)})`],
  ]
  return (
    <div>
      {canaux.map(([nom, v, faire, fond]) => (
        <label key={nom} style={{ display: 'block', marginBottom: 14 }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 17, marginBottom: 4 }}>
            <span>{nom}</span><span>{v}</span>
          </span>
          <input type="range" min={0} max={255} value={v} onChange={e => onChoisir(faire(Number(e.target.value)))} className="curseur-couleur"
            style={{ width: '100%', height: 28, border: '2px solid var(--reve-ink)', borderRadius: 0, background: fond, appearance: 'none', WebkitAppearance: 'none', cursor: 'pointer' }} />
        </label>
      ))}
      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, fontSize: 17 }}>
        {tr('Code', 'HEX')}
        <span style={{ display: 'flex', alignItems: 'center', borderBottom: '2px solid var(--reve-ink)', height: 36 }}>
          <span aria-hidden>#</span>
          <input value={saisie} maxLength={7} spellCheck={false} autoCapitalize="characters" autoCorrect="off" inputMode="text"
            onChange={e => { setSaisie(e.target.value); const c = lireHex(e.target.value); if (c) onChoisir(c) }}
            style={{ width: 86, border: 'none', background: 'none', fontFamily: 'inherit', fontSize: 18, color: 'inherit', outline: 'none' }} />
        </span>
      </label>
    </div>
  )
}
