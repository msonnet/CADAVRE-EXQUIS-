import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import { useReve } from '../reve'
import { chargerDessin, supprimerDessin, mettreAJourTitreDessin, marquerDessinPublie } from '../db'
import { publierDessin, PublicationRefusee } from '../lib/publier'
import MentionPublication from '../components/MentionPublication'
import { exporterPDF } from '../utils/partager'
import { usePartage } from '../hooks/usePartage'
import { useAuth } from '../hooks/useAuth'
import { useSound } from '../hooks/useSound'
import type { DessinCadavre } from '../types'
import { Action, BarreAction, EnTete, Titre } from '../components/Interface'
import DessinEnPied from '../components/DessinEnPied'
import ImagePleinEcran from '../components/ImagePleinEcran'
import { phrase, rubrique } from '../lib/typo'
import { tr } from '../i18n'

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(tr('fr-FR', 'en-GB'), {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

export default function DessinDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const seance = useReve()

  const [dessin, setDessin] = useState<DessinCadavre | null>(null)
  const [chargement, setChargement] = useState(true)
  const [pleinEcran, setPleinEcran] = useState(false)
  const [editTitre, setEditTitre] = useState(false)
  const [titreDraft, setTitreDraft] = useState('')
  const [confirmSuppr, setConfirmSuppr] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState<false | 'erreur' | 'refus'>(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const partage = usePartage({ libelleTravail: tr('Composition…', 'Composing…') })
  const { profile } = useAuth()
  const { jouer } = useSound()

  const encre = seance?.ambiance.ink ?? '#0f0805'
  const fond = seance?.ambiance.bg ?? '#faf8f3'

  useEffect(() => {
    if (!id) return
    chargerDessin(id)
      .then(d => { setDessin(d ?? null); setTitreDraft(d?.titre ?? '') })
      .catch(console.error)
      .finally(() => setChargement(false))
  }, [id])

  async function sauvegarderTitre() {
    if (!dessin || !id) return
    const t = titreDraft.trim() || null
    await mettreAJourTitreDessin(id, t ?? '')
    setDessin(prev => prev ? { ...prev, titre: t } : prev)
    setEditTitre(false)
  }

  async function supprimer() {
    if (!id) return
    await supprimerDessin(id)
    navigate('/bibliotheque', { replace: true })
  }

  async function publierDansGalerie() {
    if (!dessin || publishing) return
    setPublishing(true)
    setPublishError(false)
    try {
      // Même fil que le poème : le lien est gardé dans le feuillet, pour ne
      // plus republier et pour lire ce que la planche a reçu.
      const lien = await publierDessin(dessin, profile)
      if (!lien) {
        setPublishError('erreur')
        setTimeout(() => setPublishError(false), 2000)
        return
      }
      await marquerDessinPublie(dessin.id, lien).catch(() => { /* stockage refusé */ })
      setDessin(prev => prev ? { ...prev, publication: lien } : prev)
      jouer('soumettre')
    } catch (e) {
      console.error('publish error', e)
      const refus = e instanceof PublicationRefusee
      setPublishError(refus ? 'refus' : 'erreur')
      setTimeout(() => setPublishError(false), refus ? 4000 : 2000)
    } finally {
      setPublishing(false)
    }
  }

  async function partager() {
    if (!dessin) return
    await partage.partager({
      type: 'dessin',
      titre: dessin.titre ?? '',
      texte: dessin.texteVision || undefined,
      imageDataUrl: dessin.imageDataUrl,
      bg: fond, ink: encre,
      date: dessin.dateCreation,
      seed: dessin.id,
    }, 'cadavre-dessiné')
  }

  async function exporterDessinPDF() {
    if (!dessin || pdfBusy) return
    setPdfBusy(true)
    try {
      const titreDessin = dessin.titre ?? (dessin.texteVision ? dessin.texteVision.split('\n')[0].slice(0, 40) : tr('Sans titre', 'Untitled'))
      await exporterPDF({
        type: 'dessin',
        titre: titreDessin,
        texte: dessin.texteVision,
        imageDataUrl: dessin.imageDataUrl,
        bg: fond, ink: encre,
        date: dessin.dateCreation,
      })
    } catch (e) {
      console.error('pdf export failed', e)
    } finally {
      setPdfBusy(false)
    }
  }

  if (chargement) {
    return <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom"><span className="sr-only" role="status">{tr('Chargement', 'Loading')}</span></PageTransition>
  }

  if (!dessin) {
    return (
      <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
        <EnTete retour={tr('Mes poèmes', 'My poems')} onRetour={() => navigate('/bibliotheque')} />
        <Titre max={62}>{tr('Dessin introuvable.', 'Drawing not found.')}</Titre>
        <div style={{ flex: 1 }} />
        <BarreAction><Action onClick={() => navigate('/config-dessin')} note={tr('un nouveau cadavre', 'a new corpse')}>{tr('Dessiner', 'Draw')}</Action></BarreAction>
      </PageTransition>
    )
  }

  const nomDuDessin = dessin.titre ?? tr('Cadavre dessiné', 'Drawn corpse')

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <ImagePleinEcran visible={pleinEcran} url={dessin.imageDataUrl} alt={nomDuDessin} legende={dessin.titre} onFermer={() => setPleinEcran(false)} />

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        <EnTete retour={tr('Mes poèmes', 'My poems')} libelle={tr('Retour à mes poèmes', 'Back to my poems')} onRetour={() => navigate('/bibliotheque')}>
          <span>{formatDate(dessin.dateCreation)}</span>
        </EnTete>

        {editTitre ? (
          <form onSubmit={e => { e.preventDefault(); void sauvegarderTitre() }} style={{ marginTop: 16 }}>
            <input
              autoFocus className="champ-carnet" value={titreDraft}
              onChange={e => setTitreDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Escape') setEditTitre(false) }}
              aria-label={tr('Titre du dessin', 'Title of the drawing')}
              placeholder={tr('Titre du dessin…', 'Title of the drawing…')}
            />
            <div className="gestes">
              <button type="submit" className="geste">{tr('Valider', 'Confirm')}</button>
              <button type="button" className="geste" onClick={() => setEditTitre(false)}>{tr('Annuler', 'Cancel')}</button>
            </div>
          </form>
        ) : (
          <Titre max={62}>{nomDuDessin}</Titre>
        )}

        <DessinEnPied url={dessin.imageDataUrl} alt={nomDuDessin} bandes={dessin.bandes} onAgrandir={() => setPleinEcran(true)}>
          <p style={{ ...phrase, fontSize: 21, lineHeight: 1.25, margin: '12px 0' }}>
            {tr(`En ${dessin.nbBandes} bandes, dessinées sans se voir.`, `In ${dessin.nbBandes} bands, drawn unseen.`)}
          </p>
        </DessinEnPied>

        {dessin.texteVision && (
          <section style={{ padding: '14px 0 6px' }}>
            <h2 style={{ ...rubrique, margin: '0 0 6px' }}>{tr('Lecture surréaliste', 'Surrealist reading')}</h2>
            <p style={{ ...phrase, fontSize: 21, lineHeight: 1.35, margin: 0, whiteSpace: 'pre-line' }}>{dessin.texteVision}</p>
          </section>
        )}

        <div className="gestes" style={{ marginTop: 'auto', paddingTop: 16 }}>
          <button type="button" className="geste" onClick={partager} disabled={partage.enCours} aria-label={tr('Partager ce dessin', 'Share this drawing')}>
            {partage.libelle(tr('Partager', 'Share'))}
          </button>
          <button type="button" className="geste" onClick={() => setPleinEcran(true)}>{tr('Agrandir', 'Enlarge')}</button>
          <button type="button" className="geste" onClick={exporterDessinPDF} disabled={pdfBusy} aria-label={tr('Exporter ce dessin en PDF', 'Export this drawing as PDF')}>
            {pdfBusy ? tr('Export…', 'Exporting…') : 'PDF'}
          </button>
        </div>
        <button type="button" className="btn-second" onClick={() => { setTitreDraft(dessin.titre ?? ''); setEditTitre(true); window.scrollTo({ top: 0 }) }}>
          {dessin.titre ? tr('Renommer', 'Rename') : tr('Donner un titre', 'Give it a title')}
        </button>
        {!confirmSuppr ? (
          <button type="button" className="btn-second" onClick={() => setConfirmSuppr(true)} aria-label={tr('Supprimer ce dessin', 'Delete this drawing')}>{tr('Supprimer', 'Delete')}</button>
        ) : (
          <div role="alertdialog" aria-label={tr('Supprimer définitivement ?', 'Delete forever?')} className="btn-second" style={{ cursor: 'default' }}>
            <span>{tr('Supprimer définitivement ?', 'Delete forever?')}</span>
            <span style={{ display: 'flex', gap: 26 }}>
              <button type="button" className="geste" autoFocus onClick={supprimer} aria-label={tr('Confirmer la suppression', 'Confirm deletion')}>{tr('Oui', 'Yes')}</button>
              <button type="button" className="geste" onClick={() => setConfirmSuppr(false)} aria-label={tr('Annuler la suppression', 'Cancel deletion')}>{tr('Non', 'No')}</button>
            </span>
          </div>
        )}
        {dessin.publication && (
          <div style={{ padding: '12px 0 20px', borderTop: '2px solid' }}>
            <MentionPublication
              lien={dessin.publication}
              onRetiree={() => {
                marquerDessinPublie(dessin.id, null).catch(() => {})
                setDessin(prev => prev ? { ...prev, publication: undefined } : prev)
              }}
            />
          </div>
        )}

        <BarreAction>
          {dessin.publication ? (
            <Action onClick={() => navigate('/config-dessin')} note={tr('un nouveau cadavre', 'a new corpse')}>{tr('Dessiner', 'Draw')}</Action>
          ) : (
            <Action
              onClick={publierDansGalerie} disabled={publishing}
              aria-label={tr('Publier ce dessin dans la galerie', 'Publish this drawing to the gallery')}
              note={publishError === 'refus'
                ? tr('refusé par le filtre de la galerie', 'held back by the gallery filter')
                : publishError
                  ? tr('l’envoi a échoué, réessaie', 'sending failed, try again')
                  : publishing ? tr('en cours…', 'in progress…') : tr('dans la galerie', 'to the gallery')}
            >
              {tr('Publier', 'Publish')}
            </Action>
          )}
        </BarreAction>
      </div>
    </PageTransition>
  )
}
