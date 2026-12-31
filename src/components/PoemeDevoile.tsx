import React, { useEffect, useMemo, useRef, useState } from 'react'
import Depli, { type VoletPapier } from './Depli'
import VersEncre from './VersEncre'
import FeuillePliee from './FeuillePliee'
import { partitionDuPoeme, finDuDepli, DUREE_DEPLI } from '../lib/rythme'
import { CADAVRE_DROITE, composerAffiche, compositionDe, enCapitale, placeLibre } from '../lib/affichePoeme'
import type { Cadavre } from '../reve'
import CadavreGrave from './CadavreGrave'
import { tr } from '../i18n'

/**
 * Le dévoilement du poème : le papier s'ouvre, et les vers sont dessus.
 *
 * Le feuillet est plié en volets — jusqu'à cinq, un par vers quand le poème
 * est court, ce qui retrouve exactement le pliage d'origine d'un cadavre
 * exquis à trois ou quatre mains. Un volet s'ouvre et montre le vers qu'il
 * porte ; le suivant s'ouvre quand le précédent a eu le temps d'être lu.
 *
 * Jusqu'au 8 novembre il y avait deux gestes : le papier, puis l'encre, qui
 * attendait que le volet soit presque à plat. L'auteur : « le mot met trop de
 * temps à apparaître quand le papier se déplie ». Les fragments d'un cadavre
 * exquis sont écrits AVANT d'être pliés ; le mot est donc déjà sur le volet
 * (`finDuDepli`, `rythme.ts`). `VersEncre` garde la mise en page du vers et sa
 * copie pour le lecteur d'écran, sans son masque.
 *
 * Avec `papier` — la fin de partie — c'est la FEUILLE PLIÉE (`FeuillePliee`,
 * maquette validée par l'auteur le 11 novembre) : le poème arrive en paquet
 * fermé, on le déplie au doigt, pli par pli, ou d'un toucher. Les volets sont
 * les bandes de la feuille ; la première porte l'en-tête (`entete`), la
 * dernière le pied. Aucun son. Sans `papier` — le salon, le poème du jour,
 * qui n'ont pas encore de feuille —, l'ancien dépli au rythme de la partition.
 *
 * `rythme.ts` tient la partition : c'est lui qui sait qu'un vers d'un mot doit
 * tomber vite et laisser un silence, et que le poème entier doit passer en
 * huit secondes qu'il en ait trois ou quarante.
 *
 * ── Ce qui se passe si on ne veut pas regarder ────────────────────────────
 *
 * Une belle animation qu'on subit une deuxième fois est pire qu'une animation
 * bancale. Le premier appui n'importe où pose le poème entier d'un coup, sans
 * rien empêcher d'autre — on n'intercepte pas le geste, on l'écoute. Une
 * touche du clavier fait de même : l'appui au pointeur laissait le clavier
 * sans moyen d'abréger. Et `prefers-reduced-motion` court-circuite la
 * séquence complète.
 *
 * ── Ce qui vient après le poème ───────────────────────────────────────────
 *
 * `onFini` est le signal que la page attend pour faire monter ses actions.
 * `apres` rend, sous chaque vers, ce que la page veut y poser — les
 * coutures : elles se posent SUR le poème au lieu d'en recopier une
 * seconde liste en dessous.
 */

interface Props {
  /** Les vers du poème, un par ligne, dans l'ordre. */
  lignes: string[]
  /** Tant que c'est faux, rien n'est rendu : le rideau n'est pas levé. */
  actif: boolean
  /** Appelé quand le premier volet se pose — l'haptique (sans feuille). */
  onPremierVolet?: () => void
  /** Appelé une fois le dernier mot posé, ou dès que le dévoilement est sauté. */
  onFini?: () => void
  /** Le style de la feuille : sa couleur d'encre. */
  style?: React.CSSProperties
  /** Rendu sous le vers d'indice i — les coutures, une fois le poème posé. */
  apres?: (i: number) => React.ReactNode
  /** La feuille de papier (`lib/papier.ts`). Absent : les volets d'avant. */
  papier?: VoletPapier & { grainDos?: string }
  /** Posé d'avance : la feuille arrive ouverte, rien à déplier (la page du poème, au recueil). */
  pose?: boolean
  /** Le pied de la feuille, porté par le dernier volet : il arrive avec lui. */
  pied?: React.ReactNode
  /** L'en-tête de la feuille, porté par le premier volet (feuille pliée seulement). */
  entete?: React.ReactNode
  /** Un pli de la feuille s'est posé — la vibration (feuille pliée seulement). */
  onPliPose?: () => void
  /** Le cadavre gravé, à droite du poème : chaque bande en découvre sa tranche. */
  cadavre?: Cadavre
  /** Ce qui est imprimé au dos du paquet fermé. */
  couverture?: React.ReactNode
  /** La feuille s'ouvre d'elle-même : on vient de toucher le feuillet fermé. */
  lance?: boolean
}

/** La tranche du cadavre qui revient à une bande (`--haut`, posé par `FeuillePliee`). */
function Tranche({ cadavre }: { cadavre: Cadavre }) {
  return (
    <div aria-hidden style={{ position: 'absolute', inset: '0 -18px', overflow: 'hidden', pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', right: `${CADAVRE_DROITE}cqw`, width: 0, top: 'calc(14px - var(--haut, 0px))', ['--u' as string]: 'min(0.86px, 0.225cqw, calc(var(--feuille-h, 540px) / 620))' }}>
        <CadavreGrave cadavre={cadavre} />
      </div>
    </div>
  )
}

const mouvementReduit = () =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function PoemeDevoile({
  lignes, actif, onPremierVolet, onFini, style, apres, papier, pied, entete, onPliPose, pose, cadavre, couverture, lance,
}: Props) {
  // La feuille pliée, qu'on déplie au doigt ; sans papier, l'ancien dépli.
  const paquet = !!papier
  const [saute, setSaute] = useState(false)
  const reduit = useMemo(mouvementReduit, [])
  const immediat = !!pose || saute || reduit

  const affichees = useMemo(() => lignes.map((l, i) => (i === 0 ? enCapitale(l) : l.trim())), [lignes])
  // Chaque morceau dans sa lettre (`lib/affichePoeme.ts`).
  const composition = compositionDe(affichees)
  const grave = composition === 'grand' && affichees.length >= 3 ? cadavre : undefined
  const lettres = useMemo(
    () => composerAffiche(affichees, { composition, part: grave ? (i => placeLibre(grave, i, affichees.length)) : 0.9 }),
    [affichees, composition, grave],
  )

  const partition = useMemo(() => partitionDuPoeme(affichees), [affichees])
  const fin = finDuDepli(partition)
  const nPanneaux = partition.panneaux.length

  // L'instant où le rideau s'est levé, gardé une fois pour toutes. Le
  // minuteur de fin repartait de zéro à chaque nouvelle partition — or la
  // correction d'accord arrive PENDANT l'écriture et change les lignes :
  // `onFini` tombait alors en retard d'autant, et avec lui tout ce que la
  // page fait attendre derrière le poème.
  const leve = useRef<number | null>(null)
  if (actif && leve.current === null) leve.current = Date.now()
  // Abrégé au doigt, et non au clavier — voir plus bas.
  const parAppui = useRef(false)

  // Le premier appui n'importe où pose le poème. On écoute la phase de
  // capture sans rien empêcher : le bouton qu'on visait s'enfonce quand même.
  useEffect(() => {
    // La feuille pliée écoute elle-même ses gestes, et dit quand elle est ouverte.
    if (!actif || immediat || paquet) return
    const sauter = (e: Event) => { parAppui.current = e.type === 'pointerdown'; setSaute(true) }
    const ecoule = Date.now() - (leve.current ?? Date.now())
    const retirer = () => {
      window.removeEventListener('pointerdown', sauter, { capture: true })
      window.removeEventListener('keydown', sauter, { capture: true })
    }
    // Le poème posé de lui-même, on cesse d'écouter. L'écoute survivait à la
    // séquence : le premier appui sur COUTURES ou sur le guide « abrégeait »
    // un poème déjà écrit, et le feuillet se remontait sous le doigt.
    const finie = setTimeout(() => { retirer(); onFini?.() }, Math.max(0, fin + 240 - ecoule))
    const premierPose = onPremierVolet && nPanneaux > 0
      ? setTimeout(onPremierVolet, Math.max(0, partition.panneaux[0].ouverture + DUREE_DEPLI - ecoule))
      : undefined
    window.addEventListener('pointerdown', sauter, { capture: true })
    window.addEventListener('keydown', sauter, { capture: true })
    return () => {
      clearTimeout(finie)
      clearTimeout(premierPose)
      retirer()
    }
  }, [actif, immediat, fin]) // eslint-disable-line react-hooks/exhaustive-deps

  /*
    Abrégé AU DOIGT, `onFini` attend que le clic soit passé.

    La page fait monter ses actions à `onFini` — « SCELLER AU RECUEIL » juste
    sous la carte. Or au toucher, le clic que le navigateur synthétise après
    `touchend` tombe sur ce qui est SOUS le doigt à cet instant : un appui
    sous la carte, pour abréger, aurait pressé le bouton apparu entre le
    toucher et le relâcher (le piège du rabat, `Rabat.tsx`). On laisse donc
    passer ce clic, puis on prévient. Un geste sans clic — on a fait défiler
    — ne retient rien plus d'une demi-seconde.
  */
  useEffect(() => {
    if (!actif || !immediat) return
    if (!parAppui.current) { onFini?.(); return }
    let fait = false
    const prevenir = () => { if (!fait) { fait = true; onFini?.() } }
    const apresClic = () => { setTimeout(prevenir, 0) }
    window.addEventListener('click', apresClic, { capture: true, once: true })
    const filet = setTimeout(prevenir, 500)
    return () => {
      window.removeEventListener('click', apresClic, { capture: true })
      clearTimeout(filet)
    }
  }, [actif, immediat]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!actif) return null

  const dureeDepli = DUREE_DEPLI / 1000

  // Un vers, rendu de la même façon dans les deux dépliages.
  const unVers = (i: number) => {
    const t = partition.vers[i]
    return (
      <React.Fragment key={i}>
        <VersEncre
          texte={affichees[i] || ''}
          lu={lignes[i]?.trim()}
          debut={t.debut / 1000}
          duree={t.duree / 1000}
          // Le mot est déjà sur le volet : c'est le pli qui le montre.
          immediat
          style={lettres[i]?.style}
        />
        {apres?.(i)}
      </React.Fragment>
    )
  }
  // En grand, chaque morceau a sa bande, haute comme une part de la feuille.
  const bande = (contenu: React.ReactNode, p: number) => (
    <div style={composition === 'grand'
      ? { position: 'relative', minHeight: `clamp(84px, ${Math.round(128 / nPanneaux)}cqw, ${Math.round(500 / nPanneaux)}px)`, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '12px 0 10px' }
      : { position: 'relative', padding: p === 0 ? '6px 0 8px' : '16px 0 8px' }}
    >
      {grave && <Tranche cadavre={grave} />}
      {/* Le cadavre tient la droite : un mot ne s'imprime pas sur lui. */}
      <div style={{ position: 'relative', maxWidth: grave ? '65%' : undefined }}>{contenu}</div>
    </div>
  )

  if (paquet && papier) {
    return (
      // La clé change à l'appui qui abrège : la feuille se remonte, posée.
      <div key={immediat ? 'pose' : 'paquet'} style={{ containerType: 'inline-size', ...style }}>
        <FeuillePliee
          bandes={partition.panneaux.map((panneau, p) => (
            <React.Fragment key={p}>
              {p === 0 && entete}
              {bande(panneau.lignes.map(unVers), p)}
              {p === nPanneaux - 1 && pied}
            </React.Fragment>
          ))}
          papier={{
            couleur: papier.couleur, dos: papier.dos ?? papier.couleur, sombre: papier.sombre,
            ombre: papier.ombreFeuille ?? 'none', ombreVolet: papier.ombre, grain: papier.grain, grainDos: papier.grainDos,
          }}
          bord={papier.bord}
          encre={(style?.color as string) ?? '#000000'}
          pose={immediat}
          onOuvert={() => onFini?.()}
          onSauter={parAppuiAuDoigt => { parAppui.current = parAppuiAuDoigt; setSaute(true) }}
          onPliPose={onPliPose}
          couverture={couverture}
          lance={lance}
          invite={tr('Tire la feuille pour la déplier', 'Pull the sheet to unfold it')}
        />
      </div>
    )
  }

  return (
    // La clé change à l'appui qui abrège, et c'est ce qui pose le poème.
    // Sans elle, un appui EN COURS de séquence ne posait rien : les mots
    // déjà lancés recevaient une transition nulle et se figeaient à
    // mi-masque — « il reste du givre sur la v » — et les volets suivants
    // restaient couchés. Seul un appui avant le premier mot marchait, et
    // c'est le seul que la mesure faisait. On remonte donc le feuillet
    // déjà ouvert, d'un coup.
    <div key={immediat ? 'pose' : 'encre'} style={{ containerType: 'inline-size', ...style }}>
      {partition.panneaux.map((panneau, p) => (
        <Depli
          key={p}
          delai={panneau.ouverture / 1000}
          duree={dureeDepli}
          immediat={immediat}
          // Sur la feuille de papier, le premier volet est plié sous
          // l'en-tête : son bord haut est un pli, lui aussi.
          pli={papier ? true : p > 0}
          papier={papier}
          rang={p}
        >
          {bande(panneau.lignes.map(unVers), p)}
          {p === nPanneaux - 1 && pied}
        </Depli>
      ))}
    </div>
  )
}
