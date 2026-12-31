import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import { useSound } from '../hooks/useSound'
import { chargerPoemes } from '../db'
import type { Poeme } from '../types'
import { VOICE_IDS, nomDeVoix } from '../data/voiceIds'
import { EPIGRAPHES } from '../data/epigraphes'
import { registreDesVoix, type FicheVoix, type VersDeVoix } from '../lib/registreVoix'
import { EnTete, Titre } from '../components/Interface'
import { mono, phrase, rubrique } from '../lib/typo'
import { tr, langueActuelle } from '../i18n'

/**
 * Le registre des voix — l'index des contributeurs, à la manière d'une revue.
 *
 * Les voix n'avaient ni visage ni mémoire : un nom en italique dans les
 * coutures, puis plus rien. On ne pouvait pas retrouver celle qui avait
 * écrit le vers qu'on aimait, ni savoir qu'on l'avait croisée trois fois.
 *
 * ── Ce que la page est, et ce qu'elle refuse d'être ───────────────────────
 *
 * Les quarante-six places sont imprimées, numérotées dans l'ordre fixe du
 * registre ; celles des voix qu'on n'a pas rencontrées restent en blanc,
 * sans nom. Ce n'est PAS une collection à compléter : aucun compte « sur
 * 46 », aucune rareté, aucun badge. Un index de revue ne félicite personne,
 * il dit qui a écrit dans ces pages.
 *
 * Le tirage ne change pas : on ne choisit pas une voix d'ici, on ne la
 * rappelle pas à la table. La fenêtre de vingt parties reste la règle, et
 * l'anonymat de l'Atelier jusqu'au dernier vers aussi.
 *
 * Tout est relu dans le recueil local (Dexie). Rien ne part au serveur.
 */

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(tr('fr-FR', 'en-GB'), {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

/** « N° 06 » — la place au registre, sur deux chiffres comme une cote. */
function cote(n: number): string {
  return `N° ${String(n).padStart(2, '0')}`
}

function libelleSeances(n: number): string {
  return `${n} ${n === 1 ? tr('séance', 'séance') : tr('séances', 'séances')}`
}

/**
 * Ce que la voix a écrit, posé dans son vers quand on le connaît : le vers
 * entier, et sa part en gras. On voit d'un coup ce qui est à elle et où elle
 * l'a cousu — c'est la signature d'une voix d'atelier.
 */
function VersSigne({ v }: { v: VersDeVoix }) {
  // La place vient du registre, qui suit l'ordre des mains : chercher le
  // texte ici marquait sa première occurrence, parfois écrite par une
  // autre main. Sans place connue, on montre la part seule.
  if (v.ligne && v.debut !== undefined) {
    const i = v.debut, fin = i + v.texte.trim().length
    return <>{v.ligne.slice(0, i)}<strong style={{ fontWeight: 800 }}>{v.ligne.slice(i, fin)}</strong>{v.ligne.slice(fin)}</>
  }
  return <strong style={{ fontWeight: 800 }}>{v.texte}</strong>
}

export default function RegistreVoix() {
  const navigate = useNavigate()
  // Le paramètre arrive DÉJÀ décodé par le routeur. Le décoder une seconde
  // fois faisait planter la page sur /voix/%25 (« % » seul n'est pas une
  // séquence valide) : le carnet se déchirait sur une adresse mal tapée.
  const { id } = useParams<{ id?: string }>()
  const { jouer } = useSound()
  const [poemes, setPoemes] = useState<Poeme[]>([])
  const [chargement, setChargement] = useState(true)

  const langue = langueActuelle()

  useEffect(() => {
    chargerPoemes()
      .then(setPoemes)
      .catch(console.error)
      .finally(() => setChargement(false))
  }, [])

  const registre = useMemo(() => registreDesVoix(poemes), [poemes])

  // Changer de fiche ne doit pas laisser le regard au milieu de la page
  // précédente : la fiche commence en haut, comme une page qu'on tourne.
  useEffect(() => { window.scrollTo(0, 0) }, [id])

  const aller = (chemin: string) => { jouer('clic'); navigate(chemin) }

  const numero = id ? VOICE_IDS.indexOf(id as typeof VOICE_IDS[number]) + 1 : 0

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <div style={{ position: 'relative', zIndex: 10, paddingBottom: 32 }} className="flex flex-col flex-1">
        <EnTete retour={id ? tr('Le registre', 'The register') : tr('Mes poèmes', 'My poems')} onRetour={() => aller(id ? '/voix' : '/bibliotheque')}>
          {numero > 0 && <span>{cote(numero)}</span>}
        </EnTete>
        {chargement
          ? <p style={{ ...phrase, margin: '24px 0' }}>{tr('On ouvre le registre', 'Opening the register')}<span className="points-attente" aria-hidden /></p>
          : id
            ? <Fiche id={id} fiche={registre.get(id)} langue={langue} aller={aller} />
            : <Index registre={registre} langue={langue} aller={aller} />}
      </div>
    </PageTransition>
  )
}

// ── L'index ─────────────────────────────────────────────────────────────────

function Index({ registre, langue, aller }: {
  registre: Map<string, FicheVoix>
  langue: 'fr' | 'en'
  aller: (chemin: string) => void
}) {
  const n = registre.size
  return (
    <>
      <Titre>{tr('Le registre des voix', 'The register of voices')}</Titre>
      <p style={{ ...phrase, margin: '16px 0 20px', maxWidth: '19em' }}>
        {n === 0
          ? tr(
              "Aucune voix rencontrée. Chaque voix qui écrit dans un de tes poèmes prend ici sa place, avec ce qu'elle a écrit.",
              'No voice met yet. Every voice that writes in one of your poems takes its place here, with what it wrote.',
            )
          : n === 1
            ? tr('Une voix rencontrée dans tes poèmes.', 'One voice met in your poems.')
            : tr(`${n} voix rencontrées dans tes poèmes.`, `${n} voices met in your poems.`)}
      </p>

      <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {VOICE_IDS.map((vid, i) => {
          const f = registre.get(vid)
          if (!f) return null
          const epi = EPIGRAPHES[vid]
          return (
            <li key={vid} className="ligne-galerie" style={{ padding: 0 }}>
              <button
                type="button"
                onClick={() => aller(`/voix/${encodeURIComponent(vid)}`)}
                style={{
                  display: 'grid', gridTemplateColumns: '58px minmax(0, 1fr)', width: '100%', textAlign: 'left',
                  background: 'none', border: 'none', color: 'inherit', padding: '10px 0 16px', cursor: 'pointer', minHeight: 44,
                }}
              >
                <span style={{ ...rubrique, fontSize: 40, lineHeight: 0.84 }}><span className="sr-only">N° </span>{i + 1}</span>
                <span>
                  <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
                    <span style={{ fontFamily: "'Bodoni Texte', serif", fontWeight: 700, fontSize: 21, lineHeight: 1.12 }}>{nomDeVoix(vid, langue)}</span>
                    <span style={{ ...mono, fontSize: 15, flexShrink: 0 }}>{libelleSeances(f.seances)}</span>
                  </span>
                  {epi && <span style={{ ...phrase, display: 'block', fontSize: 16, lineHeight: 1.28, marginTop: 4 }}>{langue === 'en' ? epi.en : epi.fr}</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      {/* Les places en blanc. C'étaient quarante lignes vides sous les voix
          rencontrées, cinq écrans à faire défiler pour ne rien lire : une
          planche de cotes dit la même chose d'un regard. Muette pour le
          lecteur d'écran — le compte, au-dessus, l'a déjà dit. */}
      {n < VOICE_IDS.length && (
        <div aria-hidden="true" style={{ marginTop: 26 }}>
          <p style={{ ...rubrique, margin: '0 0 12px' }}>{tr('Encore en blanc', 'Still blank')}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', border: 'solid', borderWidth: '2px 0 0 2px' }}>
            {VOICE_IDS.map((vid, i) => (
              <span key={vid} style={{
                ...mono, fontSize: 16, height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: 'solid', borderWidth: '0 2px 2px 0', background: registre.has(vid) ? 'var(--reve-ink)' : 'none',
              }}>
                {registre.has(vid) ? '' : i + 1}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

// ── La fiche ────────────────────────────────────────────────────────────────

function Fiche({ id, fiche, langue, aller }: {
  id: string
  fiche: FicheVoix | undefined
  langue: 'fr' | 'en'
  aller: (chemin: string) => void
}) {
  // Une place en blanc reste en blanc, même ouverte par son adresse : le
  // registre ne nomme que les voix qui ont écrit dans tes poèmes.
  if (!fiche) {
    return (
      <>
        <Titre>{tr('En blanc', 'Blank')}</Titre>
        <p style={{ ...phrase, fontSize: 21, margin: '18px 0' }}>
          {tr('Cette place du registre est encore en blanc.', 'This place in the register is still blank.')}
        </p>
      </>
    )
  }

  const epi = EPIGRAPHES[id]
  return (
    <>
      <Titre>{nomDeVoix(id, langue)}</Titre>
      {epi && <p style={{ ...phrase, fontSize: 23, lineHeight: 1.24, margin: '18px 0 0' }}>{langue === 'en' ? epi.en : epi.fr}</p>}
      <p style={{ ...mono, fontSize: 16, margin: '16px 0 30px' }}>
        {tr('Première séance le', 'First séance on')} {formatDate(fiche.premiere)}, {libelleSeances(fiche.seances)}
      </p>

      <h2 style={{ ...rubrique, margin: '0 0 10px' }}>{tr('Dans tes poèmes', 'In your poems')}</h2>
      <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {fiche.vers.map((v, k) => (
          <li key={k} className="ligne-galerie" style={{ padding: 0 }}>
            <button
              type="button"
              onClick={() => aller(`/bibliotheque/${encodeURIComponent(v.poemeId)}?coutures`)}
              style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', color: 'inherit', padding: '10px 0 16px', cursor: 'pointer', minHeight: 44 }}
            >
              <span style={{ ...phrase, display: 'block', fontSize: 21, lineHeight: 1.2 }}><VersSigne v={v} /></span>
              <span style={{ ...mono, display: 'block', fontSize: 15, lineHeight: 1.2, marginTop: 5 }}>
                {v.partage ? `${tr(`À ${v.partage} voix`, `${v.partage} voices`)}, ` : ''}
                {v.poeme || tr('Sans titre', 'Untitled')}, {formatDate(v.date)}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </>
  )
}
