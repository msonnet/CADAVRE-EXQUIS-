import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import SectionAide from '../components/SectionAide'
import { Decor, useReve } from '../reve'
import { useSound } from '../hooks/useSound'
import type { ConfigDessin } from '../types'
import { EnTete, BarreAction } from '../components/Interface'
import { mono, rubrique } from '../lib/typo'
import { groupeRadio, optionRadio } from '../lib/a11y'
import { tr, langueActuelle } from '../i18n'
import { silhouette } from '../lib/corps'
import { effacerBandesDessin } from '../db'
import NomsDesMains from '../components/NomsDesMains'
import { lireTable, nomsDesMains, nettoyerNom, type Siege } from '../lib/table'

/** La dernière table du dessiné — à part de celle du cadavre écrit, qui a des voix. */
const CLE_TABLE_DESSIN = 'derniere-table-dessin'

const CONFIG_PAR_DEFAUT: ConfigDessin = {
  nbBandes: 3,
  joueurs: 2,
  visibilite: 'raccord',
}

type SlotType = 'vide' | 'humain'

export default function ConfigurationDessin() {
  const navigate = useNavigate()
  const seance = useReve()
  const { jouer } = useSound()
  const [config, setConfig] = useState<ConfigDessin>(CONFIG_PAR_DEFAUT)

  // La table se retrouve, prénoms compris : la même famille enchaîne les
  // dessins comme elle enchaîne les poèmes.
  const [retenue] = useState(() => {
    try { return lireTable(localStorage.getItem(CLE_TABLE_DESSIN)) } catch { return null }
  })
  const [slots, setSlots] = useState<SlotType[]>(() => {
    if (retenue && retenue.sieges.every(s => s !== 'ia')) return retenue.sieges as SlotType[]
    const result: SlotType[] = Array(6).fill('vide') as SlotType[]
    for (let i = 0; i < CONFIG_PAR_DEFAUT.joueurs && i < 6; i++) result[i] = 'humain'
    return result
  })
  const [noms, setNoms] = useState<string[]>(() => retenue?.noms ?? Array(6).fill(''))
  const siegesHumains = slots.flatMap((s, i) => (s === 'humain' ? [i] : []))

  const joueurs = Math.max(1, slots.filter(s => s === 'humain').length)

  useEffect(() => {
    setConfig(prev => ({ ...prev, joueurs }))
  }, [joueurs])

  function cyclerSlot(i: number) {
    setSlots(prev => {
      const next = [...prev] as SlotType[]
      if (next[i] === 'humain' && prev.filter(s => s === 'humain').length <= 1) return prev
      next[i] = next[i] === 'humain' ? 'vide' : 'humain'
      return next
    })
  }

  const c = seance?.colorSchema
  const accent = c?.hex ?? '#b22c20'
  const encre = c?.encre ?? '#0f0805'
  const btnText = seance?.ambiance.buttonText ?? '#0f0805'
  const colorLabel = c?.name ?? ''

  const totalBandes = config.nbBandes
  const cycleNote = joueurs < totalBandes
    ? tr(`les ${joueurs} joueurs se partagent ${totalBandes} bandes — certains dessinent deux fois`, `the ${joueurs} players share ${totalBandes} bands — some draw twice`)
    : joueurs === totalBandes
      ? tr(`${joueurs} joueur${joueurs > 1 ? 's' : ''} · ${totalBandes} bande${totalBandes > 1 ? 's' : ''}`, `${joueurs} player${joueurs > 1 ? 's' : ''} · ${totalBandes} band${totalBandes > 1 ? 's' : ''}`)
      : tr(`${joueurs} joueurs se partagent ${totalBandes} bandes`, `${joueurs} players share ${totalBandes} bands`)

  function demarrer() {
    jouer('demarrage')
    try {
      localStorage.setItem(CLE_TABLE_DESSIN, JSON.stringify({ sieges: slots, noms: noms.map(nettoyerNom) }))
    } catch { /* stockage indisponible : la partie se joue quand même */ }
    const avecNoms: ConfigDessin = joueurs > 1
      ? { ...config, noms: nomsDesMains(slots as Siege[], noms) }
      : config
    sessionStorage.setItem('config-dessin', JSON.stringify(avecNoms))
    // Le brouillon de reprise était laissé en place : la nouvelle partie
    // repartait au milieu de l'ancienne.
    sessionStorage.removeItem('dessin-brouillon')
    sessionStorage.removeItem('dessin-bandes')
    void effacerBandesDessin()
    navigate('/jeu-dessin')
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <Decor variant="config-dessin" />

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">

        {/* ── HEADER ── */}
        <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')} />


        {/* ── TITLE ── */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          style={{ marginBottom: 20 }}
        >
          <h1
            className="titre-page"style={{ color: encre, marginBottom: 6 }}
          >
            {tr('Préparer le', 'Prepare the')} <span style={{ color: accent }}>{tr('rituel', 'ritual')}</span>
          </h1>
        </motion.div>

        <hr style={{ border: 'none', borderTop: `0.5px solid ${encre}`, opacity: 0.12, marginBottom: 20 }} />

        {/* ── BANDES ── */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} style={{ marginBottom: 18 }}>
          <SectionAide
            label={tr('Fragments', 'Fragments')} accent={accent} encre={encre}
            aide={<>{tr("Le dessin est découpé en bandes horizontales — tête, corps, jambes… Chacun dessine la sienne sans voir les autres, et l'assemblage final est la surprise.", 'The drawing is split into horizontal bands — head, body, legs… Each player draws their own without seeing the others, and the final assembly is the surprise.')}</>}
          />
          <div className="choix">
            {[2, 3, 4, 5].map(n => {
              const active = config.nbBandes === n
              return (
                <button
                  key={n}
                  onClick={() => setConfig(c => ({ ...c, nbBandes: n }))}
                  className={active ? 'choix-option choix-retenue' : 'choix-option'}
                >
                  {n}
                </button>
              )
            })}
          </div>
          {/* Ce que chaque bande dessinera — le joueur le retrouve sur son
              écran de passage. */}
          <p style={{ ...mono, fontSize: 14, letterSpacing: '0.01em', color: encre, opacity: 0.7, marginTop: 8 }}>
            {silhouette(config.nbBandes, langueActuelle())}
          </p>
        </motion.div>

        {/* ── AUTOUR DE LA TABLE ── */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.28 }} style={{ marginBottom: 18 }}>
          <div style={{ ...rubrique, color: encre, marginBottom: 12 }}>
            {tr('Autour de la table', 'Around the table')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 'clamp(4px, 1.6vw, 8px)', marginBottom: 12 }}>
            {slots.map((slot, i) => (
              <button
                key={i}
                onClick={() => cyclerSlot(i)}
                aria-label={slot === 'vide' ? tr('Ajouter un dessinateur', 'Add an artist') : tr('Retirer ce dessinateur', 'Remove this artist')}
                style={{
                  height: 62, minWidth: 0, padding: 0, borderRadius: 4, cursor: 'pointer',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 7,
                  border: slot === 'vide' ? `1px dashed ${encre}55` : 'none',
                  background: slot === 'vide' ? 'transparent' : encre,
                  color: slot === 'vide' ? encre : 'var(--reve-bg)',
                  transition: 'background 0.18s, color 0.18s',
                }}
              >
                {slot === 'vide'
                  ? <span aria-hidden style={{ ...mono, fontSize: 18 }}>+</span>
                  : <>
                      <span aria-hidden style={{ width: 11, height: 11, background: 'currentColor', borderRadius: 1 }} />
                      <span aria-hidden style={{ ...mono, fontSize: 13, fontWeight: 700 }}>{tr('Main', 'Hand')}</span>
                    </>}
              </button>
            ))}
          </div>
          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, color: encre, opacity: 0.80, fontStyle: 'italic', lineHeight: 1.55 }}>
            {cycleNote}
          </div>
          {joueurs > 1 && (
            <div style={{ ...mono, fontSize: 14, color: encre, opacity: 0.5, marginTop: 7, lineHeight: 1.55 }}>
              {tr("Passe l'appareil de main en main — chaque dessinateur replie l'écran avant de passer.", 'Pass the device from hand to hand — each artist hides the screen before passing it on.')}
            </div>
          )}
          {/* Les prénoms : l'écran de passage appelle « Léa » au lieu de
              « Joueur 2 ». Le même champ qu'au cadavre écrit. */}
          {joueurs > 1 && (
            <NomsDesMains
              sieges={siegesHumains} noms={noms}
              onNom={(siege, v) => setNoms(prev => prev.map((n, j) => (j === siege ? v : n)))}
              encre={encre} accent={accent}
            />
          )}
        </motion.div>

        {/* ── VISIBILITÉ ── */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }} style={{ marginBottom: 20 }}>
          <SectionAide
            label={tr('Visibilité', 'Visibility')} accent={accent} encre={encre}
            aide={<>{tr("Aveugle : chaque bande commence dans l'obscurité totale. Raccord : un mince raccord révèle la lisière du fragment précédent, pour prolonger les traits.", 'Blind: each band begins in total darkness. Joined: a thin strip reveals the edge of the previous fragment, so you can extend its strokes.')}</>}
          />
          <div className="choix mb-2" {...groupeRadio(tr('Visibilité', 'Visibility'))}>
            {([
              { id: 'aveugle', label: tr('Aveugle', 'Blind') },
              { id: 'raccord', label: tr('Raccord', 'Joined') },
            ] as const).map(v => {
              const active = config.visibilite === v.id
              return (
                <button
                  key={v.id}
                  {...optionRadio(active)}
                  onClick={() => setConfig(c => ({ ...c, visibilite: v.id }))}
                  className={active ? 'choix-option choix-retenue' : 'choix-option'}
                >
                  {v.label}
                </button>
              )
            })}
          </div>
        </motion.div>

        {/* ── CTA ── */}
        <BarreAction>
          <button onClick={demarrer} className="btn-primaire w-full">
            {tr('Commencer le dessin', 'Start drawing')}
          </button>
        </BarreAction>

      </div>
    </PageTransition>
  )
}
