import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import { useSound } from '../hooks/useSound'
import {
  chargerRecolte, deplacerDansLaRecolte, mettreEnTeteDeLaRecolte, relierEnFeuillet, retirerDeLaRecolte,
  viderLaRecolte, type VersRecolte,
} from '../db'
import { Action, BarreAction, EnTete, Titre } from '../components/Interface'
import { mono, phrase, rubrique } from '../lib/typo'
import { PLANCHER_FEUILLET, basculerChoix, deplacerChoix, mettreEnTete, provenanceDuVers, titreTraduit } from '../lib/reliure'
import { attributionSignee, nomAffiche } from '../lib/attribution'
import { emporterFichier } from '../lib/emporter'
import { tr } from '../i18n'

/**
 * Le carnet — les vers gardés, à travers toutes les séances.
 *
 * C'est la pièce qui manquait pour qu'un recueil soit possible. Le moteur
 * produit la matière ; il n'y avait pas de panier. On relisait dix-huit vers
 * gardables dans une capture d'écran, et ils disparaissaient avec la séance.
 *
 * Trois gestes, pas un de plus : garder (dans les coutures), ordonner ici,
 * emporter. L'ordre est celui du médium et non celui des dates — un recueil
 * ne se range pas chronologiquement, il se compose.
 *
 * ── Composer ──────────────────────────────────────────────────────────────
 *
 * Il manquait le geste qui donne son sens au carnet : faire un poème de ses
 * vers. Monter et descendre ne valent qu'un rang, et la seule sortie était un
 * fichier. « Composer » ouvre un second régime : on touche les vers dans
 * l'ordre du poème, on relit le feuillet, on le relie au recueil
 * (`lib/composition.ts`). Deux temps et non un, parce que relire est le
 * moment où l'on voit le poème pour la première fois d'un seul tenant — et
 * où l'on corrige l'ordre qu'on avait cru juste en touchant.
 */

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(tr('fr-FR', 'en-GB'), {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

/** La signature gardée, relue dans la langue courante — comme le feuillet la relira. */
function signatureLue(signature: string): string {
  const { texte, voix } = attributionSignee(signature)
  return [texte, ...voix.map(nomAffiche)].join(' · ')
}

/** Le carnet en texte nu — un vers par ligne, rien d'autre. */
function enTexte(vers: VersRecolte[]): string {
  return vers.map(v => v.texte).join('\n')
}

export default function Recolte() {
  const navigate = useNavigate()
  const { jouer } = useSound()
  const [vers, setVers] = useState<VersRecolte[]>([])
  const [chargement, setChargement] = useState(true)
  const [copie, setCopie] = useState(false)
  const [provenances, setProvenances] = useState(false)
  // 'carnet' : le carnet tel qu'il était. 'choix' : on touche les vers.
  // 'relecture' : le feuillet d'un seul tenant, avant de le relier.
  const [regime, setRegime] = useState<'carnet' | 'choix' | 'relecture'>('carnet')
  const [choix, setChoix] = useState<string[]>([])
  const [reliure, setReliure] = useState(false)
  const [echecReliure, setEchecReliure] = useState(false)

  /** Le vers dont on a ouvert les gestes. Cinq mots sous chaque vers
      faisaient une page de boutons ; ils ne viennent qu'au vers qu'on touche. */
  const [ouvert, setOuvert] = useState<string | null>(null)

  useEffect(() => {
    chargerRecolte()
      .then(setVers)
      .catch(console.error)
      .finally(() => setChargement(false))
  }, [])

  async function deplacer(id: string, sens: -1 | 1) {
    jouer('clic')
    await deplacerDansLaRecolte(id, sens)
    setVers(await chargerRecolte())
  }

  async function enTete(id: string) {
    jouer('clic')
    await mettreEnTeteDeLaRecolte(id)
    setVers(await chargerRecolte())
  }

  async function retirer(id: string) {
    jouer('clic')
    await retirerDeLaRecolte(id)
    setVers(await chargerRecolte())
  }

  function composer() {
    jouer('clic')
    setChoix([])
    setRegime('choix')
  }

  function abandonner() {
    jouer('clic')
    setChoix([])
    setRegime('carnet')
  }

  function toucher(id: string) {
    jouer('clic')
    setChoix(ch => basculerChoix(ch, id))
  }

  /** Relie le feuillet et l'ouvre : c'est au recueil qu'il s'illustre, se partage, se publie. */
  async function relier() {
    if (reliure || choix.length < PLANCHER_FEUILLET) return
    setReliure(true)
    setEchecReliure(false)
    jouer('clic')
    try {
      const poeme = await relierEnFeuillet(choix)
      navigate(`/bibliotheque/${poeme.id}`)
    } catch (e) {
      // Le bouton se rallumait sans un mot : le joueur retouchait RELIER
      // sans savoir que la première fois n'avait rien relié.
      console.error(e)
      setEchecReliure(true)
      setReliure(false)
    }
  }

  async function vider() {
    if (!window.confirm(tr(
      `Vider le carnet ? Les ${vers.length} vers gardés seront perdus.`,
      `Empty the notebook? The ${vers.length} kept lines will be lost.`,
    ))) return
    await viderLaRecolte()
    setVers([])
  }

  async function copier() {
    try {
      await navigator.clipboard.writeText(enTexte(vers))
      setCopie(true)
      setTimeout(() => setCopie(false), 2000)
    } catch { /* le presse-papiers peut être refusé — le fichier reste */ }
  }

  /** Le fichier que le médium emporte pour écrire ailleurs. */
  function telecharger() {
    const blob = new Blob([enTexte(vers)], { type: 'text/plain;charset=utf-8' })
    return emporterFichier({
      nom: `${tr('recolte', 'harvest')}-${new Date().toISOString().slice(0, 10)}.txt`,
      blob, titre: tr('La récolte', 'The harvest'),
    })
  }

  const compte = regime === 'choix'
    ? (choix.length === 0
      ? tr('Touche les vers dans l’ordre du poème.', 'Touch the lines in the poem’s order.')
      : choix.length === 1
        ? tr('Un vers choisi.', 'One line chosen.')
        : tr(`${choix.length} vers choisis.`, `${choix.length} lines chosen.`))
    : regime === 'relecture'
      ? tr('Le feuillet, avant de le relier.', 'The page, before it is bound.')
      : vers.length === 0
        ? tr('Aucun vers gardé.', 'No line kept.')
        : vers.length === 1
          ? tr('Un vers gardé.', 'One line kept.')
          : tr(`${vers.length} vers gardés.`, `${vers.length} lines kept.`)

  const styleVers: React.CSSProperties = { ...phrase, display: 'block', fontSize: 21, lineHeight: 1.2 }
  const boutonVers: React.CSSProperties = {
    display: 'flex', gap: 12, width: '100%', textAlign: 'left', background: 'none', border: 'none',
    color: 'inherit', padding: '11px 0 13px', cursor: 'pointer', minHeight: 44,
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">

        {regime === 'carnet' ? (
          <EnTete retour={tr('Mes poèmes', 'My poems')} onRetour={() => navigate('/bibliotheque')}>
            {vers.length > 0 && (
              <button type="button" className="entete-retour" style={{ paddingInline: '12px 0' }} aria-pressed={provenances} onClick={() => setProvenances(p => !p)}>
                {provenances ? tr('Cacher les sources', 'Hide sources') : tr('Sources', 'Sources')}
              </button>
            )}
          </EnTete>
        ) : (
          <EnTete
            retour={regime === 'choix' ? tr('Annuler', 'Cancel') : tr('Choisir encore', 'Choose again')}
            onRetour={regime === 'choix' ? abandonner : () => { jouer('clic'); setRegime('choix') }}
          >
            {regime === 'relecture' && (
              <button type="button" className="entete-retour" style={{ paddingInline: '12px 0' }} onClick={abandonner}>{tr('Abandonner', 'Discard')}</button>
            )}
          </EnTete>
        )}

        <Titre>{regime === 'relecture' ? tr('Le feuillet', 'The page') : tr('Le carnet', 'The notebook')}</Titre>
        <p style={{ ...phrase, margin: '14px 0 20px' }} aria-live="polite">
          {chargement ? <>{tr('On ouvre le carnet', 'Opening the notebook')}<span className="points-attente" aria-hidden /></> : compte}
        </p>

        {!chargement && vers.length === 0 && (
          <p style={{ ...phrase, fontSize: 21, lineHeight: 1.28, margin: 0 }}>
            {tr(
              "Ouvre les coutures d'un poème et garde les vers qui te retiennent. Ils s'accumulent ici, d'une séance à l'autre, jusqu'à faire un recueil.",
              'Open a poem’s seams and keep the lines that hold you. They gather here, séance after séance, until they make a collection.',
            )}
          </p>
        )}

        {/* ── LES VERS ── */}
        {regime !== 'relecture' && vers.map((v, i) => {
          const rang = choix.indexOf(v.id)
          const source = provenances && (
            <span style={{ ...mono, display: 'block', fontSize: 15, lineHeight: 1.2, marginTop: 4 }}>
              {[
                v.signature ? signatureLue(v.signature) : null,
                v.datePoeme ? formatDate(v.datePoeme) : null,
                v.poemeTitre ? titreTraduit(v.poemeTitre) : null,
              ].filter(Boolean).join(', ')}
            </span>
          )
          return (
            <div key={v.id} className="ligne-galerie" style={{ padding: 0 }}>
              {regime === 'choix' ? (
                // Le vers entier est la cible : sur trois cents lignes, viser
                // une case à cocher serait le geste de trop. Le rang s'écrit
                // dans la marge, comme on numérote les morceaux d'un collage
                // avant de les coller.
                <button
                  type="button"
                  onClick={() => toucher(v.id)}
                  aria-pressed={rang >= 0}
                  // Le rang de la marge est muet au lecteur d'écran : il passe dans le nom.
                  aria-label={rang >= 0
                    ? tr(`${v.texte} — vers ${rang + 1} du feuillet`, `${v.texte} — line ${rang + 1} of the page`)
                    : v.texte}
                  style={rang >= 0
                    ? { ...boutonVers, width: 'calc(100% + 2 * var(--marge))', margin: '0 calc(-1 * var(--marge))', paddingInline: 'var(--marge)', background: 'var(--reve-ink)', color: 'var(--reve-bg)' }
                    : boutonVers}
                >
                  <span aria-hidden style={{ ...rubrique, fontSize: 28, lineHeight: 0.86, minWidth: 26, flexShrink: 0 }}>{rang >= 0 ? rang + 1 : ''}</span>
                  <span style={styleVers}>{v.texte}{source}</span>
                </button>
              ) : (
                <button type="button" style={boutonVers} aria-expanded={ouvert === v.id} onClick={() => setOuvert(o => o === v.id ? null : v.id)}>
                  <span style={styleVers}>{v.texte}{source}</span>
                </button>
              )}

              {regime === 'carnet' && ouvert === v.id && (
                <div className="gestes" style={{ margin: '-6px 0 8px', justifyContent: 'flex-start', gap: '0 20px' }}>
                  <button type="button" className="geste" onClick={() => deplacer(v.id, -1)} disabled={i === 0} aria-label={tr('Monter ce vers', 'Move this line up')}>{tr('Monter', 'Up')}</button>
                  <button type="button" className="geste" onClick={() => deplacer(v.id, 1)} disabled={i === vers.length - 1} aria-label={tr('Descendre ce vers', 'Move this line down')}>{tr('Descendre', 'Down')}</button>
                  {/* Son ordre est celui que Copier et Fichier emportent, et le
                      280ᵉ vers y coûtait 279 appuis. */}
                  <button type="button" className="geste" onClick={() => enTete(v.id)} disabled={i === 0} aria-label={tr('Mettre ce vers en tête du carnet', 'Move this line to the top of the notebook')}>{tr('En tête', 'To the top')}</button>
                  {v.poemeId && (
                    <button type="button" className="geste" onClick={() => navigate(`/bibliotheque/${v.poemeId}`)} aria-label={tr('Revenir au poème', 'Back to the poem')}>{tr('Le poème', 'The poem')}</button>
                  )}
                  <button type="button" className="geste" onClick={() => retirer(v.id)} aria-label={tr('Retirer ce vers du carnet', 'Remove this line from the notebook')}>{tr('Retirer', 'Remove')}</button>
                </div>
              )}
            </div>
          )
        })}

        {/* ── LE FEUILLET — la relecture avant la reliure ── */}
        {regime === 'relecture' && (
          <>
            {choix.map((id, i) => {
              const v = vers.find(x => x.id === id)
              if (!v) return null
              return (
                <div key={id} className="ligne-galerie" style={{ paddingBottom: 4 }}>
                  <p style={{ ...styleVers, margin: 0 }}>{v.texte}</p>
                  {/* Ce qui deviendra la couture du vers : on la lit avant de
                      relier, dans la langue courante et non telle qu'elle fut
                      écrite. */}
                  <p style={{ ...mono, fontSize: 15, lineHeight: 1.2, margin: '4px 0 0' }}>
                    {[provenanceDuVers(v), v.signature && signatureLue(v.signature)].filter(Boolean).join(', ')}
                  </p>
                  <div className="gestes" style={{ justifyContent: 'flex-start', gap: '0 20px' }}>
                    <button type="button" className="geste" onClick={() => { jouer('clic'); setChoix(ch => deplacerChoix(ch, id, -1)) }} disabled={i === 0} aria-label={tr('Monter ce vers dans le feuillet', 'Move this line up the page')}>{tr('Monter', 'Up')}</button>
                    <button type="button" className="geste" onClick={() => { jouer('clic'); setChoix(ch => deplacerChoix(ch, id, 1)) }} disabled={i === choix.length - 1} aria-label={tr('Descendre ce vers dans le feuillet', 'Move this line down the page')}>{tr('Descendre', 'Down')}</button>
                    {/* Descendre et monter ne valent qu'un rang : sur un
                        feuillet de trente vers, remonter le dernier coûtait
                        vingt-neuf appuis. */}
                    <button type="button" className="geste" onClick={() => { jouer('clic'); setChoix(ch => mettreEnTete(ch, id)) }} disabled={i === 0} aria-label={tr('Mettre ce vers en tête du feuillet', 'Move this line to the top of the page')}>{tr('En tête', 'To the top')}</button>
                    <button
                      type="button" className="geste"
                      onClick={() => {
                        jouer('clic')
                        const reste = choix.filter(x => x !== id)
                        setChoix(reste)
                        // Sous le plancher il n'y a plus de feuillet à relire :
                        // on revient au choix plutôt que d'offrir une reliure impossible.
                        if (reste.length < PLANCHER_FEUILLET) setRegime('choix')
                      }}
                      aria-label={tr('Ôter ce vers du feuillet — il reste au carnet', 'Leave this line out of the page — it stays in the notebook')}
                    >{tr('Ôter', 'Leave out')}</button>
                  </div>
                </div>
              )
            })}
            <p style={{ ...phrase, margin: '12px 0 22px' }}>
              {tr(
                'Les vers restent au carnet. Le feuillet entre au recueil, leurs provenances pour coutures.',
                'The lines stay in the notebook. The page enters the collection, their sources as its seams.',
              )}
            </p>
            {echecReliure && <p role="alert" style={{ ...phrase, margin: '0 0 18px' }}>{tr('Le feuillet n’a pas pu être relié.', 'The page could not be bound.')}</p>}
          </>
        )}

        {/* ── L'EMPORTER ── */}
        {regime === 'carnet' && vers.length > 0 && (
          <div className="gestes" style={{ borderTop: '5px solid', marginTop: 4, padding: '6px 0 14px' }}>
            <button type="button" className="geste" onClick={copier}>{copie ? tr('Copié', 'Copied') : tr('Copier', 'Copy')}</button>
            <button type="button" className="geste" onClick={telecharger}>{tr('Fichier', 'File')}</button>
            <button type="button" className="geste" onClick={vider}>{tr('Vider le carnet', 'Empty the notebook')}</button>
          </div>
        )}

        {/* ── L'ACTION ── collée sous le pouce : le carnet peut compter trois
            cents vers, et la relecture reste à portée où que l'on soit. */}
        {!chargement && (regime !== 'carnet' || vers.length >= PLANCHER_FEUILLET) && (
          <BarreAction>
            {regime === 'carnet' ? (
              <Action onClick={composer} note={tr('un poème de tes vers', 'a poem from your lines')}>{tr('Composer', 'Compose')}</Action>
            ) : regime === 'choix' ? (
              <Action
                onClick={() => { jouer('clic'); setRegime('relecture'); window.scrollTo({ top: 0 }) }}
                disabled={choix.length < PLANCHER_FEUILLET}
                note={compte.replace(/\.$/, '').toLowerCase()}
              >
                {tr('Relire', 'Read over')}
              </Action>
            ) : (
              <Action onClick={relier} disabled={reliure} aria-label={tr('Relier en feuillet', 'Bind into a page')} note={tr('au recueil', 'into the collection')}>{tr('Relier', 'Bind')}</Action>
            )}
          </BarreAction>
        )}
      </div>
    </PageTransition>
  )
}
