import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import { Decor, useReve } from '../reve'
import { mono } from '../lib/typo'
import { useSound } from '../hooks/useSound'
import { lireSerie, type Serie } from '../utils/streak'
import { rearmerRappelSiActif } from '../utils/notifications'
import { libelleSerie } from '../lib/attribution'
import { sceauDuJour, libelleAcheve } from '../lib/jourLocal'
import { tr, langueActuelle } from '../i18n'
import { pavesAccueil } from '../lib/nuances'
import { papierDeLaFeuille } from '../lib/papier'

const ONBOARDING_KEY = 'cadavre-onboarding-done'
export default function Accueil() {
  const navigate = useNavigate()
  const seance = useReve()
  const { jouer } = useSound()
  // L'ouverture de l'accueil = le passage du jour : on pointe la série une fois.
  // La série ne se pointe plus à l'OUVERTURE : elle comptait les fois où
  // l'on poussait la porte, pas les poèmes écrits. C'est le dernier
  // fragment du cadavre du jour qui l'incrémente désormais (`Jeu.tsx`).
  const [serie] = useState<Serie>(() => lireSerie())
  /*
    LE SCEAU DU JOUR, LU EN LOCAL.

    Le commentaire du sceau promettait « ✧ en attente, ✦ une fois écrit »,
    et le glyphe était codé ✧ en dur : aucun état n'était lu. Il l'est
    maintenant, sans requête dans le cas ordinaire — l'appareil sait où sa
    main est posée et ce qu'il a déplié.

    La seule question posée au registre — « le poème où j'ai écrit est-il
    scellé ? » — ne part que si ce poème existe, passé l'heure de la
    révélation et pas encore ouvert. Le module est chargé à la demande :
    l'accueil ne tire pas le client Supabase pour une ligne qui, le plus
    souvent, n'a rien à dire.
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

  useEffect(() => {
    const prevHtml = document.documentElement.style.overflow
    const prevBody = document.body.style.overflow
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    // Si le rappel quotidien était activé, on s'assure qu'il est toujours armé.
    rearmerRappelSiActif()
    return () => {
      document.documentElement.style.overflow = prevHtml
      document.body.style.overflow = prevBody
    }
  }, [])

  function nav(to: string) {
    jouer('clic')
    navigate(to)
  }

  const c = seance?.colorSchema
  const accent = c?.hex ?? '#b22c20'
  const encre = c?.encre ?? '#0f0805'
  const colorLabel = c?.name ?? ''
  const num = String(((seance?.seed ?? 0) % 999) + 1).padStart(3, '0')
  const idxBiais = seance?.idxBiais ?? -1
  const angleBiais = seance?.angleBiais ?? 0
  const letters = 'Exquis'

  const bg = c?.bg ?? '#0f0805'
  // Les quatre modes de jeu : l'accent du jour et trois nuances de lui (voir le bloc des pavés).
  const pavés = pavesAccueil(accent, bg)
  // Le sceau du jour est un rond de papier posé là : la même feuille que le poème.
  const papier = papierDeLaFeuille(bg, encre)
  const ui: React.CSSProperties = mono

  const cadavreSide = seance?.symbolSide === 'right' ? 'left' : 'right'
  const exquisStyle: React.CSSProperties = cadavreSide === 'right'
    ? { paddingRight: 'clamp(2.8rem, 14vw, 5rem)', alignSelf: 'flex-end', textAlign: 'right' }
    : { paddingLeft: 'clamp(2.8rem, 14vw, 5rem)', alignSelf: 'flex-start', textAlign: 'left' }

  return (
    // `min-h-dvh` et non `h-dvh` : l'accueil tient dans un écran, mais sur un
    // Samsung réglé en grand texte, ou un téléphone de 320 points, un écran
    // FIXE coupait le pied de page — RÈGLES et RÉGLAGES devenaient
    // inatteignables. La page grandit plutôt que de couper.
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">

      <Decor variant="accueil" hideCitation hideSignature />

      {/* ── HEADER ──
           Une ligne au lieu de trois : le numéro et l'heure du rêve à
           gauche, l'ambiance du jour à droite — le mot entier est le bouton
           qui en tire une autre, et non plus la seule étoile. */}
      <div className="entete" style={{ zIndex: 10, gap: 12 }}>
        <span style={{
          ...ui, fontSize: 14, color: encre, opacity: 0.75,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
        }}>
          {serie.compte >= 2
            ? libelleSerie(serie.compte)
            : `N° ${num}${seance?.heure ? ` · ${tr('rêvé à', 'dreamt at')} ${seance.heure}` : ''}`}
        </span>
        <button
          onClick={() => seance?.retirer()}
          title={tr('Re-tirer un rêve', 'Draw a new dream')}
          aria-label={tr('Tirer une nouvelle ambiance', 'Draw a new ambience')}
          style={{
            ...ui, fontSize: 14, fontWeight: 700, color: accent,
            background: 'none', border: 'none', cursor: 'pointer',
            padding: '10px 0', whiteSpace: 'nowrap', flexShrink: 0,
          }}
        >✦ {colorLabel}</button>
      </div>

      {/* ── ZONE CENTRALE ── */}
      <div className="relative flex flex-col flex-1 justify-end" style={{ zIndex: 10 }}>

        <motion.div
          className="mb-3"
          style={exquisStyle}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.0, delay: 0.3 }}
        >
          <div
            className="font-fraunces font-black"
            style={{
              // Plancher à 4rem et mot insécable : à 320 points de large — un
              // Samsung en « grande taille d'affichage » y tombe — le
              // plancher de 5rem faisait passer le « s » à la ligne.
              fontSize: 'clamp(4rem, 22vw, 9rem)',
              whiteSpace: 'nowrap',
              lineHeight: 0.9,
              letterSpacing: '-0.02em',
              color: accent,
            }}
          >
            {[...letters].map((l, i) => (
              <span key={i} style={{
                display: 'inline-block',
                transform: i === (idxBiais % letters.length)
                  ? `rotate(${angleBiais}deg) translateY(${angleBiais > 0 ? 2 : -2}px)`
                  : 'none',
                transformOrigin: 'center bottom',
              }}>{l}</span>
            ))}
          </div>
        </motion.div>
      </div>

      {/* ── PLI — Citation + CTAs + Footer s'ouvrent comme une feuille pliée ── */}
      <motion.div
        style={{
          position: 'relative', zIndex: 10,
          transformPerspective: 900,
          transformOrigin: 'top center',
        }}
        initial={{ rotateX: -72, opacity: 0 }}
        animate={{ rotateX: 0, opacity: 1 }}
        transition={{ delay: 0.9, duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Ligne de pli — l'encre de la charnière */}
        <div style={{
          height: 10,
          marginBottom: 6,
          background: `linear-gradient(to bottom, transparent, ${encre}12 49%, ${encre}22 50%, transparent)`,
        }} />

        {/* ── CITATION ── */}
        {seance?.citation && (
          <div style={{ marginBottom: 14 }}>
            <span style={{
              fontFamily: "'Playfair Display', serif", fontSize: 17, lineHeight: 1.5,
              color: encre, display: '-webkit-box', fontStyle: 'italic',
              overflow: 'hidden', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            } as React.CSSProperties}>
              {seance.citation.t}
            </span>
            <div style={{
              ...ui, fontSize: 14, color: encre, opacity: 0.7, marginTop: 3,
            }}>
              {seance.citation.a}
            </div>
          </div>
        )}

        {/* ── CTA ──
             QUATRE PAVÉS, DEUX RANGS — les quatre portes du même jeu.

             Le mode en ligne et l'Atelier étaient des cadres vides, d'un
             autre corps et d'un autre espacement que les deux cadavres : on
             lisait deux boutons de jeu suivis de deux liens d'une autre
             famille. Ce sont pourtant des modes de jeu au même titre. Ils
             prennent donc la forme des cadavres — pavé plein, texte couleur
             du papier, même corps, même graisse, même espacement. Les ✧
             partent : ils distinguaient l'Atelier des autres, et c'est ce
             qu'on ne veut plus.

             UNE couleur, et ses nuances. L'accent du jour est sur le cadavre
             écrit ; le dessiné, le mode en ligne et l'Atelier portent trois
             variations de lui, de la plus proche à la plus lointaine — même
             teinte, même saturation, la clarté seule change, à pas égal
             (`pavesAccueil`, `lib/nuances.ts`). Le premier jet donnait à
             chaque mode un des quatre accents de l'ambiance : quatre tons qui
             « diffèrent trop », a jugé l'auteur, et une page qui se lisait
             comme un nuancier. Ce schéma-ci a été retenu parmi quatre,
             construits et photographiés sur les sept ambiances.

             Le texte est la couleur du papier : une nuance n'est gardée que
             s'il s'y lit à 4,5:1, et l'échelle part des deux côtés de l'accent
             quand l'un manque de place — un prune foncé sur papier clair ne
             tourne plus au noir, il s'éclaircit aussi.

             La hiérarchie ne tient plus au contour mais à la HAUTEUR. Les
             deux cadavres sont le jeu d'origine et ouvrent la grille à
             62 px ; le second rang descend à 50. Même voix, un cran
             plus bas — on voit d'abord les cadavres, ensuite le reste.

             Depuis le 31 décembre les deux rangs dépassent 44 px de dessin
             (62 et 50) et portent une tranche : le pavé s'enfonce sous le
             doigt (`.pave`). `accueil.spec.ts` balaie toujours l'écart
             entre les rangs au pixel par `elementFromPoint`. */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 8px',
          marginBottom: 8,
        }}>
          {[
            { label: tr('Cadavre Écrit', 'Written Cadavre'), path: '/config',        haut: true,  fond: pavés[0] },
            { label: tr('Cadavre Dessiné', 'Drawn Cadavre'), path: '/config-dessin', haut: true,  fond: pavés[1] },
            { label: tr('Mode en ligne', 'Online mode'),     path: '/online',        haut: false, fond: pavés[2] },
            { label: tr("L'Atelier", 'The Workshop'),        path: '/atelier',       haut: false, fond: pavés[3] },
          ].map(({ label, path, fond, haut }) => (
            <button
              key={path}
              onClick={() => nav(path)}
              className="pave"
              style={{
                minWidth: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: fond, color: bg,
                ...ui, fontSize: 'clamp(14px, 4.3vw, 17px)', fontWeight: 700,
                minHeight: haut ? 62 : 50, padding: '0 0.4em',
                border: 'none', cursor: 'pointer',
                borderRadius: 4, whiteSpace: 'nowrap',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* ── FOOTER ──
             Le cadavre du jour tient la colonne du MILIEU, entre les quatre
             entrées du pied. Il occupait d'abord toute la largeur au-dessus
             des boutons de jeu, où il pesait autant que « Cadavre écrit » —
             or ce n'est pas un mode de jeu de plus, c'est un rendez-vous. Au
             centre, il est vu sans rien écraser : le sceau d'un almanach au
             milieu de sa page. */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr auto 1fr',
          gap: '4px 0', paddingBottom: 4, alignItems: 'center',
        }}>
          {[
            { label: tr('Recueil', 'Collection'), path: '/bibliotheque', col: 1, row: 1 },
            { label: tr('Galerie', 'Gallery'),  path: '/galerie',       col: 3, row: 1, align: 'right' },
            { label: tr('Règles', 'Rules'),   path: '/aide',          col: 1, row: 2 },
            { label: tr('Réglages', 'Settings'), path: '/reglages',      col: 3, row: 2, align: 'right' },
          ].map(({ label, path, align, col, row }) => (
            <button
              key={path}
              onClick={() => nav(path)}
              style={{
                ...ui, fontSize: 16,
                color: encre, opacity: 0.85, fontWeight: 600,
                background: 'none', border: 'none', cursor: 'pointer',
                textAlign: (align as 'right') ?? 'left',
                padding: '10px 0',
                gridColumn: col, gridRow: row,
              }}
            >
              {label}
            </button>
          ))}

          {/* Le sceau du jour.
              Premier jet : le QUANTIÈME en Bodoni, « 16 », au motif qu'il
              dirait « aujourd'hui » sans l'écrire, comme le « N° 1.42 ·
              MMXXVI » de l'en-tête. Illisible : entre RECUEIL, GALERIE,
              RÈGLES et RÉGLAGES, un nombre nu peut être un compte, une
              version, un numéro de feuillet. Le procédé ne marche dans
              l'en-tête que parce que le mot « N° » l'accompagne.
              Le mot d'abord, donc. L'état tient dans la marque : ✧ en
              attente, ✦ une fois écrit — c'est déjà le vocabulaire de la
              série, « ✦ 2ᵉ nuit de suite ». */}
          <button
            onClick={() => nav('/poeme-du-jour')}
            aria-label={sceau.ecrit
              ? tr('Le poème du jour — ta main est posée', 'The poem of the day — your hand is in')
              : tr('Le poème du jour', 'The poem of the day')}
            title={sceau.ecrit
              ? tr('Le poème du jour — ta main est posée', 'The poem of the day — your hand is in')
              : tr('Le poème du jour', 'The poem of the day')}
            style={{
              gridColumn: 2, gridRow: '1 / 3',
              justifySelf: 'center', alignSelf: 'center',
              width: 68, height: 68, borderRadius: '50%',
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center', gap: 1,
              background: papier.couleur, boxShadow: papier.ombre, cursor: 'pointer',
              border: 'none',
            }}
          >
            <span style={{ fontSize: 17, lineHeight: 1, color: accent }}>{sceau.ecrit ? '✦' : '✧'}</span>
            <span style={{
              ...ui, fontSize: 14, fontWeight: 700, lineHeight: 1.2,
              color: accent,
            }}>
              {tr('Jour', 'Day')}
            </span>
          </button>
        </div>

        {/*
          TON POÈME EST ACHEVÉ — une ligne, pas une pastille.

          Le seul mécanisme qui fait revenir chaque jour tenait dans un rond
          de 52 px qui ne changeait jamais. La nouvelle la plus désirable du
          jeu — le poème où tu as écrit s'est refermé — ne se lisait nulle
          part sur l'écran le plus vu. Petites capitales, onze pixels, la
          couleur de l'accent : la voix de la revue, pas un chiffre rouge.
          Elle mène au poème lui-même, plié, et s'éteint dès qu'on l'a
          déplié.
        */}
        {sceau.acheve && (
          <button
            onClick={() => nav(`/poeme-du-jour?jour=${sceau.acheve!.jour}`)}
            style={{
              display: 'block', width: '100%', textAlign: 'center',
              ...ui, fontSize: 15, fontWeight: 700,
              color: accent, background: 'none', border: 'none', cursor: 'pointer',
              padding: '4px 0 6px', lineHeight: 1.5,
            }}
          >
            {libelleAcheve(sceau.acheve, new Date())}{'\u00a0→'}
          </button>
        )}

      </motion.div>

    </PageTransition>
  )
}
