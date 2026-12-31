import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import { Decor, useReve } from '../reve'
import { useSound } from '../hooks/useSound'
import type { NiveauValidation } from '../utils/validation'
import {
  rappelDisponible, activerRappelQuotidien, desactiverRappelQuotidien, RAPPEL_KEY,
} from '../utils/notifications'
import { EnTete } from '../components/Interface'
import { mono, rubrique } from '../lib/typo'
import { groupeRadio, optionRadio } from '../lib/a11y'
import { sonsActifs, reglerSons } from '../audio/reglageSons'
import { tr, langueActuelle, changerLangue } from '../i18n'
import { useAcces } from '../hooks/useAcces'
import { ESSAI_OFFERT } from '../lib/acces'
import { achatsDisponibles, restaurer } from '../lib/achats'
import MurAbonnement from '../components/MurAbonnement'

const NIVEAUX: { id: NiveauValidation; label: string; desc: string }[] = [
  { id: 'stricte', label: tr('Stricte', 'Strict'), desc: tr('Avertit si le fragment ne correspond pas à la consigne.', 'Warns when the fragment does not match the prompt.') },
  { id: 'souple',  label: tr('Souple', 'Relaxed'), desc: tr('Accepte tout texte non vide.', 'Accepts any non-empty text.') },
]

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
  const c = seance?.colorSchema
  const accent = c?.hex ?? '#b22c20'
  const encre = c?.encre ?? '#0f0805'
  const bg = seance?.ambiance.bg ?? '#f0e4cc'
  const btnText = seance?.ambiance.buttonText ?? '#0f0805'
  const colorLabel = c?.name ?? ''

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
      <Decor variant="config" />

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">

        {/* ── HEADER ── */}
        <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')} />


        {/* ── TITRE ── */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          style={{ marginBottom: 24 }}
        >
          <h1
            className="titre-page"style={{ color: encre, marginBottom: 4 }}
          >
            {tr('Préférences', 'Session')} <span style={{ color: accent }}>{tr('de séance', 'preferences')}</span>
          </h1>
        </motion.div>

        <hr style={{ border: 'none', borderTop: `0.5px solid ${encre}`, opacity: 0.12, marginBottom: 24 }} />

        {/* ── VALIDATION ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          style={{ marginBottom: 24 }}
        >
          <div style={{ ...rubrique, color: encre, marginBottom: 12 }}>
            {tr('Langue', 'Language')}
          </div>
          <div className="choix" style={{ marginBottom: 28 }}>
            {([['fr', 'Français'], ['en', 'English']] as const).map(([code, nom]) => {
              const active = langueActuelle() === code
              return (
                <button
                  key={code}
                  onClick={() => { if (!active) changerLangue(code) }}
                  className={active ? 'choix-option choix-retenue' : 'choix-option'}
                >
                  {nom}
                </button>
              )
            })}
          </div>

          <div style={{ ...rubrique, color: encre, marginBottom: 12 }}>
            Validation
          </div>
          <div className="choix mb-3" {...groupeRadio(tr('Niveau de validation', 'Validation level'))}>
            {NIVEAUX.map(n => {
              const active = validation === n.id
              return (
                <button
                  key={n.id}
                  {...optionRadio(active, `${n.label} — ${n.desc}`)}
                  onClick={() => changerValidation(n.id)}
                  className={active ? 'choix-option choix-retenue' : 'choix-option'}
                >
                  {n.label}
                </button>
              )
            })}
          </div>
          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: encre, opacity: 0.8 }}>
            {NIVEAUX.find(n => n.id === validation)?.desc}
          </div>
        </motion.div>

        {/* ── L'ENCRIER ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.42 }}
          style={{ marginBottom: 28 }}
        >
          <div style={{ ...rubrique, color: encre, marginBottom: 12 }}>
            {tr('L’Encrier', 'The Inkwell')}
          </div>
          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: encre, opacity: 0.8, marginBottom: 12 }}>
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
          </div>
          {/*
            La porte volontaire, et c'était le manque.

            Le flacon et l'abonnement ne vivaient que dans le mur de REFUS :
            il fallait se faire refuser une illustration pour pouvoir en
            acheter. Un joueur qui veut remplir son encrier à l'avance ne le
            pouvait pas, et surtout les Règles annonçaient « LE FLACON »
            pour une chose introuvable dans toute l'application.

            Le bouton s'affiche même hors natif : le panneau dit alors où
            les achats vivent. Mieux vaut un chemin qui explique qu'un mot
            promis dans les Règles et qu'on ne trouve jamais.
          */}
          {!acces?.abonne && (
            <button
              onClick={() => setMurVisible(true)}
              className="btn-primaire w-full"
              style={{ marginBottom: 10 }}
            >
              {tr('Remplir l’encrier', 'Fill the inkwell')}
            </button>
          )}
          {achatsDisponibles() && (
            <button
              onClick={async () => {
                setRestauration('cours')
                const ok = await restaurer()
                await relireAcces()
                setRestauration(ok ? 'idle' : 'vide')
              }}
              disabled={restauration === 'cours'}
              style={{
                ...mono, fontSize: 15, letterSpacing: '0.01em',
                color: encre, background: 'transparent',
                border: `0.5px solid ${encre}40`, borderRadius: 3,
                padding: '12px 0', cursor: 'pointer', width: '100%',
              }}
            >
              {restauration === 'cours'
                ? tr('En cours…', 'In progress…')
                : restauration === 'vide'
                  ? tr('Aucun abonnement trouvé', 'No subscription found')
                  : tr('Restaurer mes achats', 'Restore purchases')}
            </button>
          )}
        </motion.div>

        {/* ── DÉCOUVERTE ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45 }}
          style={{ marginBottom: 28 }}
        >
          <div style={{ ...rubrique, color: encre, marginBottom: 12 }}>
            {tr('Découverte', 'Discovery')}
          </div>
          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: encre, opacity: 0.8, marginBottom: 12 }}>
            {tr("Revoir l'introduction et rejouer le guide pas à pas.", 'See the introduction again and replay the step-by-step guide.')}
          </div>
          <button
            onClick={rejouerIntroduction}
            style={{
              ...mono, fontSize: 15, letterSpacing: '0.01em',
              color: encre,
              background: 'transparent',
              border: `0.5px solid ${encre}40`,
              borderRadius: 3,
              padding: '12px 0', cursor: 'pointer',
              width: '100%',
              transition: 'all 0.2s',
            }}
          >
            {tr("Rejouer l'introduction", 'Replay the introduction')}
          </button>
        </motion.div>

        {/* ── AMBIANCE ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          style={{ marginBottom: 28 }}
        >
          <div style={{ ...rubrique, color: encre, marginBottom: 12 }}>
            {tr('Ambiance', 'Ambience')}
          </div>
          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: encre, opacity: 0.8, marginBottom: 12 }}>
            {tr('Chaque jour, une ambiance est tirée au sort. Tu peux en tirer une nouvelle maintenant.', 'Each day, an ambience is drawn at random. You can draw a new one now.')}
          </div>
          <button
            onClick={() => seance?.retirer()}
            style={{
              ...mono, fontSize: 15, letterSpacing: '0.01em',
              color: encre,
              background: 'transparent',
              border: `0.5px solid ${encre}40`,
              borderRadius: 3,
              padding: '12px 0', cursor: 'pointer',
              width: '100%',
              transition: 'all 0.2s',
            }}
          >
            {tr('Nouvelle ambiance', 'New ambience')}
          </button>
          <div style={{ ...mono, fontSize: 15, color: encre, opacity: 0.6, marginTop: 8, }}>
            {seance?.ambiance.name}
          </div>
        </motion.div>

        {/* ── AUTEURS MASQUÉS (galerie) ── */}
        {nbMasques > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.55 }}
            style={{ marginBottom: 28 }}
          >
            <div style={{ ...rubrique, color: encre, marginBottom: 12 }}>
              {tr('Galerie', 'Gallery')}
            </div>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: encre, opacity: 0.8, marginBottom: 12 }}>
              {tr(nbMasques === 1 ? 'Un auteur est masqué dans la galerie.' : `${nbMasques} auteurs sont masqués dans la galerie.`, nbMasques === 1 ? 'One author is hidden in the gallery.' : `${nbMasques} authors are hidden in the gallery.`)}
            </div>
            <button
              onClick={reafficherAuteurs}
              style={{
                ...mono, fontSize: 15, letterSpacing: '0.01em',
                color: encre,
                background: 'transparent',
                border: `0.5px solid ${encre}40`,
                borderRadius: 3,
                padding: '12px 0', cursor: 'pointer',
                width: '100%',
                transition: 'all 0.2s',
              }}
            >
              {tr('Réafficher tous les auteurs', 'Show all authors again')}
            </button>
          </motion.div>
        )}

        {/* ── SONS ──
            Couper les sons du jeu. Un réglage qu'on trouve ici, et non
            seulement sur l'écran de jeu où il se cachait sous le nom de
            l'ambiance. */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.55 }}
          style={{ marginBottom: 28 }}
        >
          <div style={{ ...rubrique, color: encre, marginBottom: 12 }}>
            {tr('Sons', 'Sounds')}
          </div>
          <div className="choix mb-3" {...groupeRadio(tr('Sons', 'Sounds'))}>
            {[
              { actif: true,  label: tr('Activés', 'ON') },
              { actif: false, label: tr('Silence', 'Silence') },
            ].map(opt => {
              const active = sons === opt.actif
              return (
                <button
                  key={String(opt.actif)}
                  {...optionRadio(active)}
                  onClick={() => { reglerSons(opt.actif); setSons(opt.actif); if (opt.actif) jouer('clic') }}
                  className={active ? 'choix-option choix-retenue' : 'choix-option'}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </motion.div>

        {/* ── RAPPEL QUOTIDIEN (app installée uniquement) ── */}
        {rappelDisponible() && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            style={{ marginBottom: 28 }}
          >
            <div style={{ ...rubrique, color: encre, marginBottom: 12 }}>
              {tr('Rappel quotidien', 'Daily reminder')}
            </div>
            <div className="choix mb-3">
              {[
                { actif: true,  label: tr('Activé', 'ON') },
                { actif: false, label: tr('Aucun', 'Off') },
              ].map(opt => {
                const active = rappelActif === opt.actif
                return (
                  <button
                    key={String(opt.actif)}
                    {...optionRadio(active)}
                    onClick={() => changerRappel(opt.actif)}
                    disabled={rappelBusy}
                    className={active ? 'choix-option choix-retenue' : 'choix-option'}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: encre, opacity: 0.8 }}>
              {rappelRefuse
                ? tr('Autorisation refusée — active les notifications dans les réglages du téléphone.', 'Permission denied — enable notifications in your phone settings.')
                : tr('Un rappel discret à 20 h, les soirs où ta main n’est pas encore posée. Rien ne quitte l’appareil.', 'A discreet reminder at 8 pm, on evenings when your hand is not yet in. Nothing leaves the device.')}
            </div>
          </motion.div>
        )}

        <div style={{ flex: 1 }} />

        {/* ── VERSION ── */}
        <div style={{ ...mono, fontSize: 15, color: encre, opacity: 0.9, textAlign: 'center', paddingBottom: 4, lineHeight: 1.6 }}>
          Cadavre Exquis · v1.0<br />
          {tr('Aucun tracking · aucune donnée vendue', 'No tracking · no data sold')}
        </div>
        {/*
          Les deux textes côte à côte. Les conditions manquaient : Apple 1.2
          les exige pour toute app qui héberge du contenu de ses joueurs, et
          l'article 14 du DSA les exige quelle que soit la taille de
          l'éditeur. L'EULA standard d'Apple, lié depuis le mur, est une
          licence logicielle — elle ne dit rien du contenu.
        */}
        <div style={{
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          gap: 10, flexWrap: 'wrap', paddingBottom: 8,
        }}>
          <Link
            to="/conditions"
            style={{ ...mono, fontSize: 15, color: accent, opacity: 0.75, textDecoration: 'underline', textUnderlineOffset: 3 }}
          >
            {tr('Conditions d’utilisation', 'Terms of use')}
          </Link>
          <span style={{ ...mono, fontSize: 15, color: `${encre}40` }}>·</span>
          <Link
            to="/privacy"
            style={{ ...mono, fontSize: 15, color: accent, opacity: 0.75, textDecoration: 'underline', textUnderlineOffset: 3 }}
          >
            {tr('Confidentialité', 'Privacy')}
          </Link>
        </div>

      </div>

      <MurAbonnement
        visible={murVisible}
        acte="image_pro"
        motif="visite"
        onFermer={() => setMurVisible(false)}
        onEncrierRempli={() => { setMurVisible(false); relireAcces() }}
        accent={accent}
        encre={encre}
        bg={bg}
      />
    </PageTransition>
  )
}
