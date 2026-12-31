import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import RevealAssemblageTexte from '../components/RevealAssemblageTexte'
import RevealDessin from '../components/RevealDessin'
import { useReve, cadavreDuPoeme } from '../reve'
import { sauvegarderDessin, chargerBandesDessin } from '../db'
import { usePartage } from '../hooks/usePartage'
import { vibrer } from '../utils/haptics'
import type { BandeDessin, DessinCadavre } from '../types'
import { Action, BarreAction, EnTete, Titre } from '../components/Interface'
import DessinEnPied from '../components/DessinEnPied'
import ImagePleinEcran from '../components/ImagePleinEcran'
import { phrase, rubrique } from '../lib/typo'
import { tr, langueActuelle } from '../i18n'
import { nomsDesBandes } from '../lib/table'
import { partieDuCorps } from '../lib/corps'
import { libelleMains } from '../lib/attribution'
import MurAbonnement from '../components/MurAbonnement'
import { lireLeDessin } from '../api/lectureDessin'
import type { Refus } from '../lib/acces'

const RACCORD_H = 80
const CANVAS_BG = '#fdf8f2'

/**
 * ms — ce que « Le cadavre se reconstitue » garde sous les yeux une fois les
 * trois bandes jointes : 2,8 s en tout (« il faut que l'écran de chargement
 * dure plus longtemps, 2-3 secondes, sinon on comprend rien », l'auteur,
 * 11 novembre). Ce n'est PAS une attente de la lecture — elle part pendant ce
 * temps, et arrive quand elle arrive.
 */
const TENUE_RECONSTITUTION = 1050

/**
 * Assemble les bandes, et dit où tombent les coutures — là où finissait ce
 * qu'avait dessiné la bande d'au-dessus. Le dévoilement s'y arrête.
 */
async function assemblerDessin(bandes: BandeDessin[]): Promise<{ url: string; coutures: number[] }> {
  if (bandes.length === 0) return { url: '', coutures: [] }
  const w = bandes[0].width
  const dpr = bandes[0].dpr ?? 1
  const RACCORD_H_phys = RACCORD_H * dpr

  // Calculer la hauteur utile de chaque bande (contenu dessiné + marge)
  const MARGE_phys = 24 * dpr
  const lowestYs = bandes.map(b => Math.min(
    Math.ceil(b.lowestDrawnFraction * b.height) + MARGE_phys,
    b.height,
  ))
  // S'assurer que la bande 0 vaut au moins RACCORD_H pour que les suivantes aient quelque chose à chevaucher
  lowestYs[0] = Math.max(lowestYs[0], RACCORD_H_phys + MARGE_phys)

  // Hauteur totale : bande 0 pleine + chaque bande suivante moins le recouvrement RACCORD_H
  const totalH = lowestYs[0] + lowestYs.slice(1).reduce((s, y) => s + Math.max(y - RACCORD_H_phys, MARGE_phys), 0)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = totalH
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = CANVAS_BG
  ctx.fillRect(0, 0, w, totalH)

  let assembledY = 0
  const coutures: number[] = []
  for (let i = 0; i < bandes.length; i++) {
    const bande = bandes[i]
    const cropH = lowestYs[i]
    if (i > 0) coutures.push(assembledY / totalH)
    await new Promise<void>(res => {
      const img = new Image()
      img.onload = () => {
        const drawY = i === 0 ? 0 : assembledY - RACCORD_H_phys
        // Dessiner les cropH premiers pixels de la bande à la position drawY
        ctx.drawImage(img, 0, 0, bande.width, cropH, 0, drawY, w, cropH)
        assembledY = i === 0 ? cropH : drawY + cropH
        res()
      }
      img.src = bande.imageDataUrl
    })
  }

  return { url: canvas.toDataURL('image/png'), coutures }
}

type Phase = 'assemblage' | 'revele' | 'sauvegarde'

export default function FinDessin() {
  const navigate = useNavigate()
  const seance = useReve()
  const [phase, setPhase] = useState<Phase>('assemblage')
  const [imageAssemblee, setImageAssemblee] = useState<string>('')
  const [texteVision, setTexteVision] = useState<string>('')
  const [pleinEcran, setPleinEcran] = useState(false)
  const [sauvegarde, setSauvegarde] = useState(false)
  const partage = usePartage({ libelleTravail: tr('Composition…', 'Composing…') })
  const [nbBandes, setNbBandes] = useState(0)
  const [erreurVision, setErreurVision] = useState(false)
  const [refus, setRefus] = useState<Refus | null>(null)
  const [rideauJoue, setRideauJoue] = useState(false)
  const [revealJoue, setRevealJoue] = useState(false)
  const [coutures, setCoutures] = useState<number[]>([])
  // Qui a dessiné quoi, quand la table a donné des prénoms (sinon rien).
  const [mainsBandes, setMainsBandes] = useState<Array<{ partie: string; nom?: string }>>([])
  const [cadavre] = useState(() => cadavreDuPoeme(String(Date.now())))
  const [lectureEnCours, setLectureEnCours] = useState(false)
  // Le dessin se déplie au doigt : le nom de chaque main est dans le coin de
  // sa bande, la feuille a son bas. Le partage, la sauvegarde ne changent pas.
  const [etiquettes, setEtiquettes] = useState<string[]>([])
  const [nbMains, setNbMains] = useState(0)

  const encre = seance?.ambiance.ink ?? '#0f0805'
  const bg = seance?.ambiance.bg ?? '#f0e4cc'

  useEffect(() => {
    let cancelled = false
    async function run() {
      let bandes: BandeDessin[]
      try {
        const enregistre = await chargerBandesDessin()
        bandes = enregistre?.bandes ?? []
        if (!Array.isArray(bandes) || bandes.length === 0) throw new Error('bandes vides')
      } catch {
        navigate('/config-dessin')
        return
      }
      if (cancelled) return
      setNbBandes(bandes.length)
      setNbMains(new Set(bandes.map(b => b.joueurNumero)).size)
      const noms = nomsDesBandes(bandes)
      const langue = langueActuelle()
      const parties = bandes.map((_, i) => partieDuCorps(i, bandes.length, langue) ?? `${tr('bande', 'band')} ${i + 1}`)
      const signees = parties.map((partie, i) => ({
        partie, nom: noms ? noms[i] ?? `${tr('Joueur', 'Player')} ${bandes[i].joueurNumero}` : undefined,
      }))
      setMainsBandes(signees)
      setEtiquettes(signees.map(m => (m.nom ? `${m.nom}, ${m.partie}` : m.partie.charAt(0).toUpperCase() + m.partie.slice(1))))

      setPhase('assemblage')
      const { url: img, coutures: c } = await assemblerDessin(bandes)
      if (cancelled) return
      setImageAssemblee(img)
      setCoutures(c)

      // La lecture part tout de suite ; le dessin se découvre dès que le rideau
      // s'est écarté, sans l'attendre : on attendait sa réponse — jusqu'à
      // vingt secondes — avant de montrer un dessin déjà prêt.
      setLectureEnCours(true)
      const lecture = lireLeDessin(img)
      setPhase('revele')
      const { texte, refus: refuse } = await lecture
      if (cancelled) return
      setLectureEnCours(false)
      if (refuse) setRefus(refuse)
      else if (!texte) setErreurVision(true)
      setTexteVision(texte)
    }
    run()
    return () => { cancelled = true }
  }, [])

  // Plus de son à la révélation : le dessin se déplie en silence (« définitivement
  // le son ne me convient pas », 11 novembre) ; chaque pli posé vibre.

  async function reessayerVision() {
    if (!imageAssemblee) return
    setErreurVision(false)
    const { texte, refus: refuse } = await lireLeDessin(imageAssemblee)
    if (refuse) { setRefus(refuse); return }
    if (texte) setTexteVision(texte)
    else setErreurVision(true)
  }

  async function partager() {
    if (!imageAssemblee) return
    await partage.partager({
      type: 'dessin',
      titre: '',
      texte: texteVision,
      imageDataUrl: imageAssemblee,
      bg, ink: encre,
      date: Date.now(),
      seed: texteVision || 'dessin',
    }, 'cadavre-dessiné')
  }

  async function sauvegarder() {
    if (!imageAssemblee || sauvegarde) return
    const id = `dessin-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const dessin: DessinCadavre = {
      id,
      titre: null,
      nbBandes,
      imageDataUrl: imageAssemblee,
      texteVision: texteVision || undefined,
      bandes: planche,
      dateCreation: Date.now(),
      dateModification: Date.now(),
    }
    await sauvegarderDessin(dessin)
    setSauvegarde(true)
    setPhase('sauvegarde')
    // Le dessin gardé s'ouvre à sa page : il est au recueil, on le voit.
    setTimeout(() => navigate(`/bibliotheque/dessin/${id}`, { replace: true }), 900)
  }

  // Où chaque bande commence : la première en haut, les autres à leur couture.
  const planche = mainsBandes.map((m, i) => ({ ...m, y: i ? coutures[i - 1] ?? i / mainsBandes.length : 0 }))
  const revele = rideauJoue && phase !== 'assemblage'

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">

      {/* ── RÉVÉLATION PLEIN ÉCRAN — la même animation que la vidéo partagée ── */}
      <AnimatePresence>
        {!rideauJoue && nbBandes > 0 && (
          <RevealAssemblageTexte
            key="rideau"
            cadavre={cadavre}
            titre={tr('Le cadavre se reconstitue', 'The cadavre is taking shape')}
            tenue={TENUE_RECONSTITUTION}
            libelle={`${nbBandes} ${tr(nbBandes > 1 ? 'bandes' : 'bande', nbBandes > 1 ? 'bands' : 'band')}, ${libelleMains(nbMains || nbBandes)}`}
            onTermine={() => setRideauJoue(true)}
          />
        )}
        {revele && imageAssemblee && !revealJoue && (
          <RevealDessin
            imageUrl={imageAssemblee}
            texte={texteVision || null}
            lectureAttendue={lectureEnCours}
            coutures={coutures}
            nbBandes={nbBandes}
            mains={etiquettes}
            pied={`${tr('Cadavre dessiné', 'Drawn cadavre')} · ${libelleMains(nbMains || nbBandes)} · ${new Date().toLocaleDateString(tr('fr-FR', 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' })}`}
            encre={encre}
            bg={bg}
            onPliPose={() => vibrer('tick')}
            onTermine={() => setRevealJoue(true)}
          />
        )}
      </AnimatePresence>

      <ImagePleinEcran
        visible={pleinEcran} url={imageAssemblee}
        alt={tr('Dessin en plein écran', 'Drawing in full screen')}
        onFermer={() => setPleinEcran(false)}
      />

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')}>
          <span>{new Date().toLocaleDateString(tr('fr-FR', 'en-GB'), { day: 'numeric', month: 'long' })}</span>
        </EnTete>

        {/* ── LE DESSIN ENTIER ── */}
        {revele && (
          <div className="flex flex-col flex-1">
            <Titre max={62}>{tr('Le cadavre dessiné', 'The cadavre, drawn')}</Titre>

            {imageAssemblee && (
              <DessinEnPied
                url={imageAssemblee} alt={tr('Cadavre exquis dessiné', 'Drawn exquisite corpse')}
                bandes={planche} onAgrandir={() => setPleinEcran(true)}
              />
            )}

            <section style={{ padding: '14px 0 22px' }}>
              <h2 style={{ ...rubrique, margin: '0 0 6px' }}>{tr('Lecture surréaliste', 'Surrealist reading')}</h2>
              {texteVision ? (
                <p style={{ ...phrase, fontSize: 21, lineHeight: 1.35, margin: 0, whiteSpace: 'pre-line' }}>{texteVision}</p>
              ) : lectureEnCours ? (
                <p role="status" style={{ ...phrase, margin: 0 }}>{tr('La lecture se fait', 'The reading is under way')}<span className="points-attente" aria-hidden /></p>
              ) : erreurVision ? (
                <>
                  <p style={{ ...phrase, margin: 0 }}>{tr("La lecture surréaliste n'a pas pu avoir lieu.", 'The surrealist reading could not take place.')}</p>
                  <button type="button" className="geste" onClick={reessayerVision}>{tr('Réessayer', 'Retry')}</button>
                </>
              ) : (
                <p style={{ ...phrase, margin: 0 }}>{tr('Le dessin se passe de lecture.', 'The drawing goes without a reading.')}</p>
              )}
            </section>

            <div style={{ marginTop: 'auto' }}>
              <div className="gestes">
                <button type="button" className="geste" onClick={partager} disabled={partage.enCours}>
                  {partage.libelle(tr('Partager', 'Share'))}
                </button>
                <button type="button" className="geste" onClick={() => setPleinEcran(true)}>{tr('Agrandir', 'Enlarge')}</button>
                <button type="button" className="geste" onClick={() => navigate('/config-dessin')}>{tr('Redessiner', 'Draw again')}</button>
              </div>
            </div>
            <BarreAction>
              <Action onClick={sauvegarder} disabled={sauvegarde} note={sauvegarde ? tr('c’est gardé', 'it’s kept') : tr('au recueil', 'in the collection')}>
                {tr('Garder', 'Keep')}
              </Action>
            </BarreAction>
          </div>
        )}
      </div>

      <MurAbonnement
        visible={refus !== null}
        acte={refus?.acte ?? 'lecture_dessin'}
        motif={refus?.motif ?? 'essai_epuise'}
        plafond={refus?.plafond}
        onFermer={() => setRefus(null)}
        onEncrierRempli={() => { setRefus(null); reessayerVision() }}
      />

    </PageTransition>
  )
}
