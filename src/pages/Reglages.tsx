import { useState, type ReactNode } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import { useReve } from '../reve'
import { useSound } from '../hooks/useSound'
import type { NiveauValidation } from '../utils/validation'
import {
  rappelDisponible, activerRappelQuotidien, desactiverRappelQuotidien, RAPPEL_KEY,
} from '../utils/notifications'
import { Choix, EnTete, Titre } from '../components/Interface'
import { mono, phrase, rubrique } from '../lib/typo'
import { zoneVivante } from '../lib/a11y'
import { sonsActifs, reglerSons } from '../audio/reglageSons'
import { tr, langueActuelle, changerLangue } from '../i18n'
import { useAcces } from '../hooks/useAcces'
import { ESSAI_OFFERT } from '../lib/acces'
import { achatsDisponibles, restaurer } from '../lib/achats'
import MurAbonnement from '../components/MurAbonnement'

const NIVEAUX: { id: NiveauValidation; label: string; desc: string }[] = [
  { id: 'stricte', label: tr('Stricte', 'Strict'), desc: tr('Avertit si le morceau ne correspond pas à la consigne.', 'Warns when the piece does not match the prompt.') },
  { id: 'souple',  label: tr('Souple', 'Relaxed'), desc: tr('Accepte tout texte non vide.', 'Accepts any non-empty text.') },
]

/** Une rubrique des réglages : un filet, son nom, ce qu'on y change. */
function Rubrique({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section style={{ borderTop: '2px solid var(--reve-ink)', padding: '10px 0 20px' }}>
      <h2 style={{ ...rubrique, margin: '0 0 10px' }}>{titre}</h2>
      {children}
    </section>
  )
}

const texte = { ...phrase, fontSize: 18, lineHeight: 1.3, margin: 0 } as const

export default function Reglages() {
  const navigate = useNavigate()
  const seance = useReve()
  const { jouer } = useSound()
  const [validation, setValidation] = useState<NiveauValidation>(
    () => (localStorage.getItem('validation-niveau') as NiveauValidation) ?? 'souple'
  )
  const [sons, setSons] = useState<boolean>(sonsActifs)
  const [rappelActif, setRappelActif] = useState<boolean>(
    () => localStorage.getItem(RAPPEL_KEY) === '1'
  )
  const [rappelBusy, setRappelBusy] = useState(false)
  const { etat: acces, chargement: accesEnCours, rafraichir: relireAcces } = useAcces()
  const [restauration, setRestauration] = useState<'idle' | 'cours' | 'vide'>('idle')
  /** Le mur ouvert depuis les Réglages — une visite, pas un refus. */
  const [murVisible, setMurVisible] = useState(false)
  const [rappelRefuse, setRappelRefuse] = useState(false)
  const [nbMasques, setNbMasques] = useState<number>(() => {
    try { return (JSON.parse(localStorage.getItem('auteurs-masques') ?? '[]') as string[]).length }
    catch { return 0 }
  })

  // Réarme l'introduction ET le guide des premiers pas : celui-ci n'est activé
  // qu'au bouton « Commencer » de la Découverte — manquée une fois, il était
  // perdu pour de bon.
  function rejouerIntroduction() {
    try { localStorage.removeItem('cadavre-onboarding-done') } catch { /* ignore */ }
    navigate('/decouverte')
  }

  function reafficherAuteurs() {
    localStorage.removeItem('auteurs-masques')
    setNbMasques(0)
  }

  function changerValidation(niveau: NiveauValidation) {
    setValidation(niveau)
    localStorage.setItem('validation-niveau', niveau)
  }

  async function changerRappel(actif: boolean) {
    if (rappelBusy) return
    setRappelRefuse(false)
    if (!actif) {
      setRappelActif(false)
      localStorage.setItem(RAPPEL_KEY, '0')
      await desactiverRappelQuotidien()
      return
    }
    setRappelBusy(true)
    const ok = await activerRappelQuotidien()
    setRappelBusy(false)
    if (ok) {
      setRappelActif(true)
      localStorage.setItem(RAPPEL_KEY, '1')
    } else {
      // Autorisation refusée (ou indisponible) : on n'active rien.
      setRappelActif(false)
      localStorage.setItem(RAPPEL_KEY, '0')
      setRappelRefuse(true)
    }
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')} />
        <Titre max={84} style={{ marginBottom: 24 }}>{tr('Réglages', 'Settings')}</Titre>

        <Rubrique titre={tr('Langue', 'Language')}>
          <Choix
            libelle={tr('Langue', 'Language')} valeur={langueActuelle()}
            options={[{ id: 'fr', label: 'Français' }, { id: 'en', label: 'English' }]}
            onChoix={l => { if (l !== langueActuelle()) changerLangue(l) }}
          />
        </Rubrique>

        {/*
          La porte volontaire : sans elle, il fallait se faire refuser une
          illustration pour pouvoir en acheter. Elle s'affiche même hors
          natif, le panneau dit alors où les achats vivent.
        */}
        <Rubrique titre={tr('L’Encrier', 'The Inkwell')}>
          <p style={texte}>
            {accesEnCours
            ? tr('Lecture en cours…', 'Reading…')
            : acces?.abonne
              ? tr(
                  'Abonnement en cours : voix de l’IA et lectures de dessins illimitées, deux illustrations grand format par jour.',
                  'Subscription active: unlimited AI voices and drawing readings, two large-format illustrations a day.',
                )
              : acces
                ? (() => {
                    /*
                      Le solde additionne les TROIS réserves, comme sous les
                      boutons : l'essai, le flacon acheté, et ce que
                      l'encrier rend chaque semaine. N'annoncer que l'essai
                      — ce que faisait cette phrase — revenait à cacher au
                      joueur les images qu'il venait de payer.
                    */
                    const img = acces.essai.images + (acces.flacon?.images ?? 0)
                    const par = acces.essai.parties + (acces.encrier?.parties ?? 0)
                    const lec = acces.essai.lectures
                    const s = (n: number) => (n > 1 ? 's' : '')
                    return tr(
                      `Il te reste ${img} illustration${s(img)}, ${par} partie${s(par)} avec les voix de l’IA et ${lec} lecture${s(lec)} de dessin. Une partie avec les voix te revient chaque semaine. Écrire à plusieurs, dessiner et publier restent sans limite.`,
                      `You have ${img} illustration${s(img)}, ${par} game${s(par)} with the AI voices and ${lec} drawing reading${s(lec)} left. One game with the voices comes back to you every week. Writing together, drawing and publishing stay unlimited.`,
                    )
                  })()
                : tr(
                    // Les nombres viennent de `ESSAI_OFFERT` et non de la
                    // phrase : écrits à la main ils annonçaient encore cinq
                    // illustrations le jour où la réserve est passée à deux.
                    `Ton essai est intact : ${ESSAI_OFFERT.images} illustrations, ${ESSAI_OFFERT.parties} parties avec les voix de l’IA, ${ESSAI_OFFERT.lectures} lectures de dessin. Écrire à plusieurs, dessiner et publier en galerie restent sans limite.`,
                    `Your trial is untouched: ${ESSAI_OFFERT.images} illustrations, ${ESSAI_OFFERT.parties} games with the AI voices, ${ESSAI_OFFERT.lectures} drawing readings. Writing together, drawing and publishing to the gallery stay unlimited.`,
                  )}
          </p>
          {!acces?.abonne && (
            <button type="button" className="btn-second" style={{ marginTop: 14 }} onClick={() => setMurVisible(true)}>{tr('Remplir l’encrier', 'Fill the inkwell')}</button>
          )}
          {achatsDisponibles() && (
            <button
              type="button" className="geste" disabled={restauration === 'cours'}
              onClick={async () => {
                setRestauration('cours')
                const ok = await restaurer()
                await relireAcces()
                setRestauration(ok ? 'idle' : 'vide')
              }}
            >
              {restauration === 'cours'
                ? tr('En cours…', 'In progress…')
                : restauration === 'vide' ? tr('Aucun abonnement trouvé', 'No subscription found') : tr('Restaurer mes achats', 'Restore purchases')}
            </button>
          )}
        </Rubrique>

        <Rubrique titre={tr('Papier', 'Paper')}>
          <p {...zoneVivante} className="titre-page" style={{ fontSize: 46, margin: '0 0 8px -0.03em' }}>{seance?.ambiance.name}</p>
          <p style={texte}>{tr('Un papier est tiré au sort chaque jour.', 'A paper is drawn at random each day.')}</p>
          <button type="button" className="btn-second" style={{ marginTop: 14 }} onClick={() => seance?.retirer()}>{tr('En tirer un autre', 'Draw another one')}</button>
        </Rubrique>

        <Rubrique titre={tr('Sons', 'Sounds')}>
          <Choix
            libelle={tr('Sons', 'Sounds')} valeur={sons ? 'oui' : 'non'}
            options={[{ id: 'oui', label: tr('Activés', 'On') }, { id: 'non', label: tr('Silence', 'Silence') }]}
            onChoix={v => { const actif = v === 'oui'; reglerSons(actif); setSons(actif); if (actif) jouer('clic') }}
          />
        </Rubrique>

        <Rubrique titre={tr('Validation', 'Validation')}>
          <Choix
            libelle={tr('Niveau de validation', 'Validation level')} valeur={validation}
            options={NIVEAUX.map(n => ({ id: n.id, label: n.label }))}
            onChoix={changerValidation}
          />
          <p style={{ ...texte, marginTop: 10 }}>{NIVEAUX.find(n => n.id === validation)?.desc}</p>
        </Rubrique>

        {/* App installée seulement. */}
        {rappelDisponible() && (
          <Rubrique titre={tr('Rappel quotidien', 'Daily reminder')}>
            <Choix
              libelle={tr('Rappel quotidien', 'Daily reminder')} valeur={rappelActif ? 'oui' : 'non'}
              options={[{ id: 'oui', label: tr('Activé', 'On') }, { id: 'non', label: tr('Aucun', 'Off') }]}
              onChoix={v => { void changerRappel(v === 'oui') }}
            />
            <p style={{ ...texte, marginTop: 10 }}>
              {rappelRefuse
                ? tr('Autorisation refusée. Active les notifications dans les réglages du téléphone.', 'Permission denied. Enable notifications in your phone settings.')
                : tr('Un rappel discret à 20 h, les soirs où ta main n’est pas encore posée. Rien ne quitte l’appareil.', 'A discreet reminder at 8 pm, on evenings when your hand is not yet in. Nothing leaves the device.')}
            </p>
          </Rubrique>
        )}

        {nbMasques > 0 && (
          <Rubrique titre={tr('Galerie', 'Gallery')}>
            <p style={texte}>
              {tr(nbMasques === 1 ? 'Un auteur est masqué dans la galerie.' : `${nbMasques} auteurs sont masqués dans la galerie.`, nbMasques === 1 ? 'One author is hidden in the gallery.' : `${nbMasques} authors are hidden in the gallery.`)}
            </p>
            <button type="button" className="btn-second" style={{ marginTop: 14 }} onClick={reafficherAuteurs}>{tr('Réafficher tous les auteurs', 'Show all authors again')}</button>
          </Rubrique>
        )}

        <Rubrique titre={tr('Découverte', 'Discovery')}>
          <button type="button" className="btn-second" style={{ borderTop: 'none' }} onClick={rejouerIntroduction}>{tr("Rejouer l'introduction", 'Replay the introduction')}</button>
        </Rubrique>

        {/* Apple 1.2 et l'article 14 du DSA exigent les conditions pour toute
            app qui héberge ce que ses joueurs écrivent. */}
        <div style={{ borderTop: '2px solid var(--reve-ink)', marginTop: 'auto', padding: '4px 0 8px' }}>
          <div className="gestes">
            <Link to="/conditions" className="geste">{tr('Conditions d’utilisation', 'Terms of use')}</Link>
            <Link to="/privacy" className="geste">{tr('Confidentialité', 'Privacy')}</Link>
          </div>
          <p style={{ ...mono, fontSize: 16, margin: '4px 0 0' }}>
            Cadavre Exquis 1.0. {tr('Aucun pistage, aucune donnée vendue.', 'No tracking, no data sold.')}
          </p>
        </div>
      </div>

      <MurAbonnement
        visible={murVisible}
        acte="image_pro"
        motif="visite"
        onFermer={() => setMurVisible(false)}
        onEncrierRempli={() => { setMurVisible(false); relireAcces() }}
      />
    </PageTransition>
  )
}
