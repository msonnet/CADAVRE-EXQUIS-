import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import CadavreGrave from '../components/CadavreGrave'
import { Action } from '../components/Interface'
import { poserCadavre, useReve } from '../reve'
import { mono, phrase } from '../lib/typo'
import { useSound } from '../hooks/useSound'
import { lireSerie, type Serie } from '../utils/streak'
import { rearmerRappelSiActif } from '../utils/notifications'
import { libelleSerie } from '../lib/attribution'
import { sceauDuJour, libelleAcheve } from '../lib/jourLocal'
import { tr, langueActuelle } from '../i18n'

const ONBOARDING_KEY = 'cadavre-onboarding-done'

/** « Jeudi 31 décembre » ; en anglais « Thursday 31 December ». */
function dateDuJour(d = new Date()): string {
  const en = langueActuelle() === 'en'
  const s = d.toLocaleDateString(en ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')
  const dite = !en && d.getDate() === 1 ? s.replace(' 1 ', ' 1er ') : s
  return dite.charAt(0).toUpperCase() + dite.slice(1)
}

/**
 * L'accueil est la couverture de la revue (maquette validée le 31 décembre,
 * `scripts/temoins/affiches/`) : le titre coupé en syllabes à gauche, un
 * cadavre de gravures à droite, sur une feuille pliée en trois. Une seule
 * action en aplat, « Écrire » ; le reste se lit, sans boutons.
 */
export default function Accueil() {
  const navigate = useNavigate()
  const seance = useReve()
  const { jouer } = useSound()
  // La série ne se pointe pas à l'OUVERTURE : elle compte les poèmes écrits,
  // pas les portes poussées. C'est le dernier fragment du cadavre du jour qui
  // l'incrémente (`Jeu.tsx`).
  const [serie] = useState<Serie>(() => lireSerie())
  /*
    L'ÉTAT DU POÈME DU JOUR, LU EN LOCAL.

    Sans requête dans le cas ordinaire — l'appareil sait où sa main est posée
    et ce qu'il a déplié. La seule question posée au registre — « le poème où
    j'ai écrit est-il scellé ? » — ne part que si ce poème existe, passé
    l'heure de la révélation et pas encore ouvert. Le module est chargé à la
    demande : l'accueil ne tire pas le client Supabase pour une ligne qui, le
    plus souvent, n'a rien à dire.
  */
  const [sceau, setSceau] = useState(() => sceauDuJour(langueActuelle(), new Date()))
  useEffect(() => {
    if (!sceau.aVerifier) return
    let vivant = true
    import('../lib/jour')
      .then(m => m.dernierJourScelle())
      .then(() => { if (vivant) setSceau(sceauDuJour(langueActuelle(), new Date())) })
      .catch(() => { /* registre muet : on ne dit rien plutôt que de supposer */ })
    return () => { vivant = false }
  }, [])

  // Premier lancement : au lieu d'un onboarding lu, on emmène directement le
  // joueur dans une partie Découverte (il vit une révélation avant qu'on lui
  // demande quoi que ce soit). La Découverte marque l'intro comme vue → ceci
  // ne se déclenche qu'une seule fois, jamais en boucle.
  useEffect(() => {
    let vu = true
    try { vu = localStorage.getItem(ONBOARDING_KEY) === '1' } catch { /* ignore */ }
    if (!vu) navigate('/decouverte', { replace: true })
  }, [navigate])

  // Si le rappel quotidien était activé, on s'assure qu'il est toujours armé.
  useEffect(() => { rearmerRappelSiActif() }, [])

  function nav(to: string) {
    jouer('clic')
    navigate(to)
  }

  const num = String(((seance?.seed ?? 0) % 999) + 1)
  const plis = seance ? poserCadavre(seance.cadavre) : null
  const mot: React.CSSProperties = { ...mono, color: 'inherit', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }

  return (
    // `min-h-dvh` et non `h-dvh` : la page grandit plutôt que de couper son
    // pied, sur un petit écran réglé en grand texte.
    <PageTransition className="page-carnet accueil flex flex-col min-h-dvh safe-top safe-bottom">

      {/* Le numéro — ou la série — est le bouton qui tire une autre affiche :
          un autre papier, un autre cadavre. */}
      <div className="entete" style={{ zIndex: 10 }}>
        <button
          onClick={() => seance?.retirer()}
          title={tr('Tirer une nouvelle ambiance', 'Draw a new ambience')}
          aria-label={tr('Tirer une nouvelle ambiance', 'Draw a new ambience')}
          className="entete-retour"
        >
          {serie.compte >= 2 ? libelleSerie(serie.compte) : `N° ${num}`}
        </button>
        <span>{dateDuJour()}</span>
      </div>

      {/* ── LA COUVERTURE ── */}
      <div className="accueil-scene">
        <div className="accueil-planche">
          <h1 aria-label="Cadavre Exquis" style={{ margin: 0 }}>
            <span aria-hidden className="accueil-cadavre">Ca<br />da<br />vre</span>
            <span aria-hidden className="accueil-exquis">Exquis</span>
          </h1>
          {seance && plis && (
            <>
              <div className="pli accueil-pli" style={{ top: `calc(${(plis.cou + 8).toFixed(1)} * var(--u))` }} />
              <div className="pli accueil-pli" style={{ top: `calc(${(plis.hanches + 4).toFixed(1)} * var(--u))` }} />
              <div className="accueil-cou">
                <CadavreGrave cadavre={seance.cadavre} jouable />
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── CE QU'ON VIENT FAIRE ── */}
      <Action
        onClick={() => nav('/config')}
        corps={47}
        style={{ zIndex: 10 }}
        aria-label={tr('Écrire un cadavre exquis, seul, à table ou avec les voix', 'Write an exquisite corpse, alone, at the table or with the voices')}
        note={<span style={{ ...mono, fontStyle: 'normal', fontSize: 17.5, lineHeight: 1.05, display: 'block', whiteSpace: 'pre-line' }}>
          {tr('seul, à table\nou avec les voix', 'alone, at the table\nor with the voices')}
        </span>}
      >
        {tr('Écrire', 'Write')}
      </Action>

      <nav aria-label={tr('Les autres modes de jeu', 'Other game modes')} className="accueil-modes" style={{ zIndex: 10 }}>
        {[
          { label: tr('Dessiner', 'Draw'), path: '/config-dessin' },
          { label: tr('En ligne', 'Online'), path: '/online' },
          { label: tr("L'Atelier", 'The Workshop'), path: '/atelier' },
        ].map(({ label, path }) => (
          <button key={path} onClick={() => nav(path)} style={{ ...mot, fontSize: 'min(31px, 8vw)', lineHeight: 1, minHeight: 52 }}>
            {label}
          </button>
        ))}
      </nav>

      {/* Le poème du jour n'est pas un mode de plus, c'est un rendez-vous : une
          phrase, qui dit où il en est. Achevé, elle mène au poème lui-même. */}
      <button
        onClick={() => nav(sceau.acheve ? `/poeme-du-jour?jour=${sceau.acheve.jour}` : '/poeme-du-jour')}
        style={{
          ...phrase, fontSize: 'min(18px, 4.9vw)', lineHeight: 1.2, textAlign: 'left', zIndex: 10, position: 'relative',
          color: 'inherit', background: 'none', border: 'none', borderTop: '2px solid', padding: '9px 0 5px', cursor: 'pointer',
        }}
      >
        {sceau.acheve
          ? libelleAcheve(sceau.acheve, new Date())
          : sceau.ecrit
            ? tr('Le poème du jour : ta main est posée', 'The poem of the day: your hand is in')
            : tr('Le poème du jour attend ta main', 'The poem of the day awaits your hand')}
      </button>

      <nav aria-label={tr('Le reste du carnet', 'The rest of the notebook')} className="accueil-pied" style={{ zIndex: 10 }}>
        {[
          { label: tr('Recueil', 'Collection'), path: '/bibliotheque' },
          { label: tr('Galerie', 'Gallery'), path: '/galerie' },
          { label: tr('Règles', 'Rules'), path: '/aide' },
          { label: tr('Réglages', 'Settings'), path: '/reglages' },
        ].map(({ label, path }) => (
          <button key={path} onClick={() => nav(path)} style={{ ...mot, fontSize: 16.5, lineHeight: 1.1, minHeight: 38 }}>
            {label}
          </button>
        ))}
      </nav>
    </PageTransition>
  )
}
