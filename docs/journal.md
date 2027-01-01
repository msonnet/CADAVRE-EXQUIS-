# Journal du projet — Cadavre Exquis

Ce fichier garde l'histoire détaillée des chantiers : ce qui a été mesuré,
décidé, corrigé, et pourquoi. Il a quitté `CLAUDE.md` le 10 novembre 2026,
à la demande de l'auteur, pour que chaque session ne relise plus 126 Ko
d'historique : `CLAUDE.md` ne garde que l'état, les règles et une carte qui
renvoie ici.

**À lire quand on touche à une partie du jeu** : cherchez sa section
ci-dessous (les titres sont ceux d'avant, inchangés) avant de la modifier.
Le texte est recopié tel quel ; les renvois « voir … » désignent des
sections de ce fichier.

## Modèle économique — l'abonnement « L'Encrier »

Le jeu est **gratuit et entier**. Écrire à plusieurs, dessiner, publier en
galerie, consulter ses créations : rien de tout cela n'appelle un serveur
facturé, rien n'est compté.

**Trois actes coûtent de l'argent réel** et sont donc les seuls limités :

| Acte | Moteur | Coût réel |
|---|---|---|
| Illustration grand format | FLUX pro 1.1 | 0,040 $ |
| Partie entière où l'IA écrit | Sonnet 4.6 + Opus 4.8 | ~0,020 $ |
| Lecture surréaliste d'un dessin | Sonnet 4.6 + vision | ~0,008 $ |
| *(photo de profil)* | FLUX schnell | 0,003 $ |

**Essai offert une fois**, à la création de l'identité : **2 illustrations,
8 parties avec les voix, 3 lectures de dessin** — soit **0,264 $** au
maximum, donc un point mort à **5,8 %** des installations abonnées un mois
si tout est consommé. `src/__tests__/essaiOffert.test.ts` le **mesure** :
plafond de coût à 0,30 $, et les valeurs du client doivent égaler les
`DEFAULT` de la migration.

Deux mouvements le 22 septembre, en sens contraire. Les **illustrations de
5 à 2** (−0,12 $) : à cinq elles pesaient les deux tiers de l'acquisition,
pour l'acte qu'on comprend dès la première. Les **parties de 5 à 8**
(+0,06 $) : les voix demandent d'y revenir pour se faire aimer. La
générosité s'est donc DÉPLACÉE des images vers les voix, elle n'a pas
seulement diminué — et elle l'a fait là où la dépense est **unique**, la
goutte hebdomadaire de l'encrier étant, elle, ce qu'on a gardé bas.

Et **l'essai n'est pas attaché à une personne mais à une identité
anonyme** : une réinstallation, un effacement des données du site, un
nouveau téléphone, et il se rouvre. Ce n'est pas une dépense par joueur,
c'est une dépense par remise à zéro, et rien ne la borne — raison de plus
pour qu'elle soit petite.

**Quatre sources, et l'ordre où l'on y puise est une décision.**

| source | ce qu'elle donne | se renouvelle ? |
|---|---|---|
| **encrier** | 1 partie avec les voix / semaine | lundi UTC, perdue si non bue |
| **essai** | 2 images, 8 parties, 3 lectures | jamais — offert une fois |
| **flacon** | des images achetées (4 ou 12) | jamais — permanent |
| **abonnement** | sans compter, sous plafonds | mensuel ou annuel |

- **Parties : l'encrier d'abord, l'essai ensuite.** Son fond périt le lundi,
  l'essai ne périt pas ; on boit ce qui va se perdre.
- **Images : essai d'abord, flacon ensuite.** Ni l'un ni l'autre ne périt,
  donc on dépense ce qui est offert avant ce qui est acheté. Brûler un
  flacon payé pendant que l'essai dort serait un tour de passe-passe.
- **Une génération ratée retourne à SON bocal.** Rendre une image de flacon
  à l'essai serait un vol invisible — d'où `usage_events.source`, qui a
  remplacé le booléen `sur_essai`.

**Ce que l'encrier rend chaque semaine, et pourquoi c'est UNE partie.** Un
mur qu'on franchit une fois s'oublie : le joueur part au lieu de s'abonner,
d'autant qu'une porte gratuite est juste à côté — le poème du jour, qui lui
donne de vraies autres mains tous les jours. Un encrier qui se remplit, lui,
se ressent chaque semaine.

Ce fond coûte **1,04 $ par an** et par actif non abonné, et s'autofinance
dès **1,9 %** d'abonnés parmi eux ; à deux parties par semaine il en
faudrait 3,6 %, à trois **5,4 %** — au-dessus de ce que le freemium obtient
d'ordinaire, et le coût y monte AVEC le succès. **Ce qu'on rend se relève,
jamais ne se baisse** : le reprendre fabrique les notes à une étoile. On
part donc bas.

**Le mot « encrier » porte trois choses** — la source hebdomadaire, le
dispositif entier, l'abonnement — et c'est assumé : l'encrier EST le
récipient, ce qu'il contient de base est la goutte qui revient, l'essai et
le flacon sont ce qu'on y verse en plus. Le nom précédent était « la
ration », juste comptablement et faux de ton : un mot de pénurie dans une
application qui parle de feuillets et de coutures. Dans les Règles, la
ligne s'écrit donc **« L'ENCRIER SE REMPLIT »** et non « L'ENCRIER » — une
action, pour qu'elle ne répète pas le titre de sa propre section.

**Le flacon, et pourquoi il ne vaut que pour les images.** Un flacon n'a de
sens que s'il se vide. À 0,020 $ la partie, un pack honnête à 2,99 € en
contiendrait des dizaines — des mois de jeu, jamais racheté, et il
remplacerait un abonnement possible par une pièce. À 0,040 $ l'illustration,
douze se boivent. **Les images sont le flacon, les voix sont l'abonnement.**

**Abonnement** : 4,99 €/mois ou 39,99 €/an. Voix de l'IA et lectures de
dessins illimitées, 2 illustrations grand format par jour.

| | |
|---|---|
| Revenu net mensuel | 4,58 $ (après les 15 % Apple) |
| Coût d'un abonné moyen | ~0,80 $/mois → marge 83 % |
| Coût de l'abonné qui sature tous les plafonds | ~2,70 $/mois → marge 41 % |
| Point mort, essai consommé à FOND | **5,8 %** des installations abonnées un mois (7,1 % avant le 22 septembre) |
| Point mort, essai consommé à moitié | ~2,9 % |

Le point mort ci-dessus ne couvre que l'**inférence**. Il ignore les coûts
fixes — Vercel Pro, Supabase Pro, les 99 $/an d'Apple — soit de l'ordre de
45 $/mois, c'est-à-dire **une dizaine d'abonnés avant le premier euro**. Et
le taux de consommation de l'essai est le paramètre dont tout dépend : on ne
le connaîtra pas avant le lancement.

Aucune publicité, aucun identifiant publicitaire, aucun bandeau de
consentement : le 4+ est conservé sans discussion.

**Marche à suivre pour la mise en vente :**
[`docs/mise-en-vente-encrier.md`](docs/mise-en-vente-encrier.md) — les six
phases restantes, les valeurs exactes à recopier, les points de contrôle.

### Où ça vit

- `supabase/migrations/20260730000010_abonnement.sql` — tables `acces` et
  `usage_events`, RPC `etat_acces` / `consommer_acces` / `rendre_acces` /
  `poser_abonnement` / `crediter_flacon`, plus les deux constantes
  `ration_hebdo()` et `semaine_courante()`. **Migration à appliquer.**
  Éprouvée le 22 septembre sur un Postgres 16 jetable : onze scénarios
  joués — ordre des sources, idempotence, semaine qui tourne, webhook
  rejoué, restitution au bon bocal, plafond de l'abonné.
- `src/lib/reserves.ts` — `ESSAI_OFFERT` et `ENCRIER_HEBDO`, **sans une
  seule importation** : les mesures unitaires ET les tests de bout en bout
  sous Node doivent pouvoir les lire sans entraîner le client Supabase.
- `api/_acces.ts` — les plafonds journaliers (`PLAFOND_JOUR`) et le point de
  passage unique. C'est là que se règlent tous les cadrans économiques.
- `api/acces.ts` — état du joueur (GET) et ouverture d'une partie IA (POST).
- `api/revenuecat.ts` — webhook du magasin, **seul** endroit où le statut
  d'abonné s'écrit et où un flacon se crédite. Le flacon est traité AVANT
  le contrôle d'`expiration_at_ms` : un consommable n'expire pas, il n'en
  porte aucune, et le garde le jetterait comme un événement malformé —
  Apple aurait débité, le joueur n'aurait rien reçu, et les journaux
  diraient « ignoré ».
- `api/_revenuecat.ts` — lecture directe chez RevenueCat, pour « Restaurer
  mes achats » après une réinstallation.
- `src/lib/acces.ts` · `src/lib/achats.ts` · `src/hooks/useAcces.ts` ·
  `src/components/MurAbonnement.tsx` — le côté joueur.

### Deux portes, et l'une se pousse volontairement

Le mur ne s'ouvrait que sur un REFUS : pour acheter un flacon, il fallait
d'abord se voir refuser une illustration. Personne ne pouvait remplir son
encrier à l'avance — et, depuis que les Règles annoncent « LE FLACON », le
jeu promettait un objet introuvable dans toute l'application.

**« REMPLIR L'ENCRIER » vit donc dans les Réglages**, sous le solde, visible
tant qu'on n'est pas abonné. Il ouvre le même panneau avec le motif
`'visite'` — un troisième cas qui n'élargit PAS `MotifRefus` : ce type dit
« pourquoi on a dit non », et une visite volontaire n'est pas un non. Le
panneau change alors de titre (« Remplir l'encrier ») et ne prétend plus que
la réserve est épuisée.

**Le bouton s'affiche même hors natif**, où aucun achat n'est possible : le
panneau dit alors où les achats vivent. Mieux vaut un chemin qui explique
qu'un mot promis dans les Règles et qu'on ne trouve jamais.

Corrigé au passage : le solde des Réglages n'annonçait que l'ESSAI. Il
cachait donc au joueur les images qu'il venait d'acheter. Il additionne
maintenant les trois réserves, comme le libellé sous les boutons.

### Principes tenus

- Le statut d'abonné ne vient **jamais** du client : il est écrit par le
  webhook, lu par le serveur, seulement reflété par l'app.
- Une partie se règle **à son ouverture**, jamais en cours de route — un
  poème ne s'interrompt pas au huitième vers.
- Toute génération ratée **rend** ce qu'elle a pris.
- Réseau injoignable : on laisse passer. Mieux vaut une partie de trop qu'un
  joueur bloqué par une coupure.
- **Registre injoignable = passage libre**, côté serveur aussi. Un refus n'a
  de sens que si la comptabilité a répondu ; si elle manque (base en panne,
  migration pas encore appliquée), refuser fermerait le jeu pour tout le
  monde sans rapporter un centime. Tant que la migration n'est pas passée,
  l'app fonctionne donc exactement comme avant, en gratuit intégral.

## L'Atelier — gelé le 27 août 2026

Six chantiers de mesure, quatre instruments, quatre gardes. **Gelé dans cet
état** : la suite du projet est administrative.

| instrument | garde | ce qu'il a corrigé |
|---|---|---|
| `src/lib/determinants.ts` | `GardeOuverture` | douze vers d'affilée ouvrant sur « le » ou « la » |
| `src/lib/formes.ts` | `GardeFormes` | quinze propositions complètes de suite, puis sept listes sur seize |
| `src/lib/metrique.ts` | `GardeMetrique` | zéro vers de dix mots ou plus, à toutes les tables |
| `src/lib/lexique.ts` | `GardeLexique` | zéro vers sur vingt-deux sans un mot savant |

**La méthode, si le chantier reprend un jour.** Une monotonie ne se corrige
que si on sait la compter : d'abord l'instrument, ensuite la cause, jamais la
reformulation de consigne. Reformuler n'a JAMAIS marché dans ce projet — le
boucher rendait « le persillé » huit fois sur huit, l'adverbe « obliquement »
onze fois sur seize. Seul un tirage par appel, ou une garde qui compte les
cases, y arrive.

**Mesure de clôture**, atelier du 27 août à trente-six voix : 19 % d'articles
définis, cinq familles de forme sur sept, vers de 1 à 10 mots, une dizaine de
mots savants sur vingt-deux vers. À la lecture, neuf ou dix vers dignes d'être
gardés — contre zéro deux jours plus tôt.

## Le carnet — la récolte

Un recueil n'est pas vingt poèmes générés : c'est trois cents vers récoltés
puis assemblés à la main. Le moteur produisait dix-huit vers gardables par
séance et il n'existait aucun moyen de les garder.

- `◇ GARDER` sous chaque ligne des coutures, en fin de partie, dans la
  bibliothèque, au poème du jour et en galerie
  (`src/components/BoutonRecolte.tsx`).
- `/recolte` — le carnet : les vers de toutes les séances, réordonnables à la
  flèche, avec leur provenance, copiables et exportables en `.txt` — et,
  depuis le 2 octobre, reliés en feuillet du recueil (« Le carnet compose »).
- Table Dexie `recolte` (version 4), API dans `src/db/index.ts`. L'ordre est
  celui du médium, pas celui des dates : un recueil se compose.

L'entrée n'apparaît dans la bibliothèque que si le carnet contient quelque
chose — un carnet vide n'est pas une invitation, c'est un reproche.

## Le dévoilement — le dépli et l'encre

L'ancienne révélation tenait dans une ligne : `delay: 0.3 + i * 0.55`. Chaque
vers attendait la même chose, qu'il fasse un mot ou dix. Sur le poème d'atelier
à trente-sept vers, le dernier apparaissait à **20,1 s**, après 4,8 s
d'assemblage qu'on ne pouvait pas interrompre. Ce n'était pas une animation,
c'était une attente.

- **Le dépli** (`src/components/Depli.tsx`) — le feuillet est plié en volets,
  jusqu'à cinq, charnière en haut, `rotateX(-92°)` qui tombe à plat. Un volet
  par vers quand le poème est court : c'est exactement le pliage d'origine d'un
  cadavre exquis à trois ou quatre mains. La pliure SUBSISTE, faible, une fois
  le poème posé — le feuillet garde la marque d'avoir été plié.
- **L'encre** (`src/components/VersEncre.tsx`) — le vers n'apparaît plus en
  fondu : un masque le découvre mot après mot, à la vitesse d'une main. Par mot
  et jamais par lettre (mille nœuds animés tueraient un vieil iPhone).
- **La partition** (`src/lib/rythme.ts`) — le seul module qui se mesure. Le
  souffle du vers décide de son temps : `metrique.ts` compte ses mots, un vers
  court tombe vite et laisse un silence, un vers long se déroule.
  **Le plancher est un temps absolu, jamais un ratio** : un mot ne paraît
  jamais en moins de 58 ms, quelle que soit la longueur du poème. Première
  version : le plancher était en ratio (22 % de la vitesse naturelle), ce qui
  donnait 25 ms par mot sur un poème d'atelier — un clignotement, pas une
  écriture.
- **On n'anime que ce qu'on regarde** (`VERS_ANIMES = 9`). Un vers lisible
  coûte au moins un tiers de seconde ; trente-sept vers lisibles coûtent vingt
  à vingt-cinq secondes, quoi qu'on règle. Or l'écran d'un téléphone en montre
  neuf. La tête reçoit le rythme entier ; le reste du poème est porté par un
  dernier volet qui s'ouvre sur un texte déjà écrit — ce que fait une vraie
  feuille qu'on déplie. **Toute longueur tient donc en 10,7 s**, à 128–145 ms
  par mot.
- **Toute séquence est interruptible** : un appui n'importe où pose le poème
  entier. Une belle animation qu'on subit une deuxième fois est pire qu'une
  animation bancale.

`src/components/PoemeDevoile.tsx` compose le tout ; `FinDePartie` et
`FinOnline` l'appellent. Rien n'a été ajouté aux dépendances — framer-motion
était déjà là, c'était un manque de dessin, pas de librairie.

**Corrigé au passage, et c'était un plantage :** sous
`prefers-reduced-motion: reduce`, `RevealAssemblageTexte` calculait une durée
négative au treizième fragment et l'API Web Animations refusait. La page de fin
plantait entièrement — personne ne l'avait ouverte avec le réglage actif.

### La feuille de papier, et le mot déjà sur le volet — 8 novembre

Planche témoin comparative montrée à l'auteur (`docs/direction-artistique.md`,
chantier 3), puis intégrée à la fin de partie.

- **Le mot est DÉJÀ sur son volet.** L'auteur : « le mot met trop de temps à
  apparaître quand le papier se déplie ». L'encre attendait que le volet soit
  ouvert aux trois quarts (0,9 s sur 1,15 s) : le papier descendait vide. Les
  fragments d'un cadavre exquis sont écrits avant d'être pliés ; c'est le pli
  qui les montre. `VersEncre` est posé `immediat` (mise en page, lettrine,
  copie pour l'oreille, sans masque) ; la lettrine ne tombe plus, son son
  part quand le premier volet se couche. Le poème est posé à
  `finDuDepli` (dernier volet à plat) ; les temps d'encre de `rythme.ts`
  restent la mesure du souffle qui ESPACE les volets.
- **Une feuille, et non une carte** (`lib/papier.ts`, `VoletDePapier` dans
  `Depli.tsx`). Plus de liseré rouge : un papier posé, plus clair que le fond
  sur les ambiances claires, un papier noir sur les sombres, avec son ombre.
  Les volets sont des faces OPAQUES qui débordent la marge (un pli traverse
  la feuille), prennent l'ombre debout, et la feuille S'ALLONGE de leur
  projection : elle arrive en paquet, l'en-tête et les tranches des volets
  fermés dessous, comme à l'écran d'écriture. Le pied est écrit sur le
  dernier volet. Plis au repos faibles, creux et arête en alternance.
- **Le grain est gardé**, très faible, dessiné au canvas (aucun fichier) ;
  `GRAIN = false` dans `lib/papier.ts` le retire.
- **Un volet fermé est transparent, jamais `visibility: hidden`** : sans
  quoi la copie du vers pour le lecteur d'écran disparaissait jusqu'à
  l'ouverture de son volet. Trouvé par `fin-de-partie.spec.ts`.
- **Le tampon « ACHEVÉ » a été refusé par l'auteur.** Ne pas le reproposer.
- Le salon et le poème du jour reçoivent le mot déjà sur le volet, mais pas
  encore la feuille : ils n'ont pas de carte, leur mise en page est à
  dessiner à part.

### La feuille pliée, au doigt — intégrée le 11 novembre

La maquette validée par l'auteur (`scripts/temoins/depli-au-doigt/paquet.html`,
plan « moderne », points 1 et 4 ; le cheminement est dans
`docs/direction-artistique.md`) entre à la **fin de partie**.

- **La physique** vit seule et se mesure : `lib/paquet.ts` (pesanteur, air,
  rebond, souplesse du papier, course du doigt), `paquet.test.ts`.
  **La feuille** : `components/FeuillePliee.tsx`. `PoemeDevoile` la prend
  quand il reçoit `papier` (la fin de partie) ; le salon et le poème du
  jour, qui n'ont pas encore de feuille, gardent l'ancien dépli au rythme
  de la partition. `VoletDePapier` (`Depli.tsx`) n'est plus appelé.
- **La feuille arrive fermée**, on ne voit que le dos du papier
  (`papierDeLaFeuille` donne désormais `dos`). Tirée vers soi, chaque pli se
  dresse et retombe sous son poids en découvrant sa bande ; un toucher
  déplie tout, pli après pli. L'en-tête est sur la première bande
  (`entete`), le pied sur la dernière ; la page ne peint plus de papier,
  c'est la feuille qui le fait, bande par bande.
- **Muette** : la lettrine ne sonne plus (« définitivement le son ne me
  convient pas »). **Un pli posé vibre** (`vibrer('tick')`) — Android
  seulement tant que `@capacitor/haptics` n'est pas branché.
- **Ce qui tient de l'ancien dévoilement, et que les parcours vérifient** :
  un appui AILLEURS que sur la feuille, ou PENDANT que les plis tombent, ou
  une touche du clavier pose le poème entier ; l'appui qui abrège ne presse
  pas l'action qui monte sous le doigt ; mouvement réduit, rien à déplier ;
  le lecteur d'écran lit tout le poème à tout moment (une bande pas encore
  découverte est TRANSPARENTE, jamais cachée ; le rabat, lui, est caché au
  lecteur et disparaît une fois tout ouvert) ; le poème se copie une seule
  fois.
- **Décidé sans maquette, à dire à l'auteur** : si personne ne touche au
  paquet, il esquisse le geste deux fois puis **s'ouvre de lui-même au bout
  de huit secondes** (`REGLAGES.autoOuverture`). Un joueur qui ne comprend
  pas le geste voit quand même son poème.
- **Trouvé par les parcours avant de livrer** : les bandes encore pliées
  ont déjà leur place, transparentes, sous le paquet — un appui sur cet
  espace vide comptait comme un appui sur la feuille et dépliait pli par
  pli au lieu de tout poser (la règle : c'est la table, donc « ailleurs »).
  Et un poème d'UN vers n'a qu'une bande : la feuille s'ouvrait d'emblée
  sans prévenir la page, et les actions n'arrivaient jamais.
- `devoilement.spec.ts` : les deux parcours de l'ancien mécanisme (le volet
  qui tourne, les tranches sous la feuille) sont remplacés par « le mot est
  déjà sur sa bande quand le pli la découvre » et « la feuille arrive
  fermée, et le doigt la déplie pli par pli » (tiré à peine, il se referme ;
  tiré franchement, il découvre une bande ; un toucher déplie le reste).

### Le dessin plié, au doigt — intégré le 11 novembre

La maquette validée (`scripts/temoins/dessin-3d/maquette.html`, plan
« moderne », point 4 ; cinq passages avec l'auteur, dans
`docs/direction-artistique.md`) remplace le balayage de `RevealDessin`, au
dessiné local (`FinDessin`) comme au salon (`FinOnline`).

- **La même feuille que le poème** : `FeuillePliee` reçoit `dessin` — une
  course fixe de 150 px par pli (une bande est six fois plus haute qu'un
  vers), le papier au ralenti (`lenteurDe`, le pendule plus long), dix
  lamelles, et une VUE qui suit : elle ne bouge pas sous le doigt, glisse
  quand un pli se pose pour montrer la bande suivante entière, son nom
  compris (`cadreDe`). Les réglages sont dans `REGLAGES_DESSIN`
  (`lib/paquet.ts`), mesurés par `paquet.test.ts`.
- **Les bandes sont celles de l'assemblage** : l'image assemblée est
  découpée aux coutures qu'il rend ; chaque main est nommée dans le coin de
  sa bande (« TÊTE — NADJA » ; la partie seule quand la table n'a pas de
  prénoms ; au salon, le pseudo). Le BAS de la feuille porte « CADAVRE
  DESSINÉ · 2 MAINS · date » et replie les jambes : trois mains, trois plis.
- **Le papier est celui du dessin**, lu sur l'image même (une rangée de
  pixels tout en bas, la marge sous le dernier trait, à la médiane) : lisse,
  kraft, parchemin ou ardoise. L'ombre est celle de la table
  (`papierDuDessin`). Le nom des mains prend l'accent de l'ambiance, ramené
  au contraste du papier.
- **Ouvert** : la vue reste 0,9 s sur les jambes, puis recule en 1,3 s sur
  le dessin entier (68 % de la hauteur, la lecture garde au moins 190 px) ;
  la lecture arrive dessous, puis « TOUCHER POUR CONTINUER » sous la
  lecture. Sans lecture à venir, le dessin prend l'écran.
- **Muet** : le son de révélation (`jouer('revelation')`) et la vibration
  d'ensemble ne sont plus joués au dessin ; chaque pli posé vibre
  (`vibrer('tick')`, Android tant que `@capacitor/haptics` n'est pas branché).
- **Comme au poème** : un appui à côté du paquet, ou pendant que les plis
  tombent, ou une touche, pose le dessin entier d'un coup — et cet appui ne
  quitte pas la révélation dans la foulée ; il s'ouvre de lui-même au bout de
  huit secondes ; mouvement réduit, rien à déplier.
- **Les parcours** (`lecture-dessin.spec.ts`, six) : les trois anciens posent
  d'abord le dessin. Le premier passait jusqu'ici sur la copie de « LA
  LECTURE SE FAIT » de la page de fin, DESSOUS la révélation — il vise
  maintenant celle de la révélation. Trois nouveaux : plié puis déplié d'un
  toucher (noms, bas de feuille, lecture sous le dessin entier) ; tiré à
  peine il se referme, un appui à côté pose tout sans quitter ; mouvement
  réduit. `devoilementDessin.test.ts` mesurait `objectFit: 'contain'` dans
  le texte du composant : il mesure désormais que le dessin reculé tient
  entier dans l'écran.

### Retouche, même jour : « trop rapide quand on le fait manuellement »

L'auteur, après l'essai du poème et du dessin : le dépli au doigt va trop
vite ; l'automatique (un toucher) lui convient. Mesuré sur le dessin, un
geste vif de 220 px en 64 ms : le papier suivait le doigt EXACTEMENT, puis
repartait avec toute la vitesse du geste (jusqu'à 40 rad/s) — le pli se
retournait en un dixième de seconde, le suivant claquait derrière.

- **Le papier ne va jamais plus vite qu'un pli qui tombe**
  (`REGLAGES.vitesseDoigt`, 6 rad/s, `suivreDoigt`) : un geste lent le mène
  toujours exactement ; un geste vif le voit se dresser à son rythme,
  avec un léger retard (`suiviDoigt`, 0,06 s) qui lui donne du poids. Au
  dessin, le ralenti du grand papier s'y ajoute.
- **Lâché, il part du côté où le DOIGT l'a mené** (`elanAuLacher`), pas du
  côté où le papier, en retard, penche encore — avec juste l'élan qu'il
  faut pour passer la verticale, puis son poids. Sa vitesse est celle du
  papier, plus celle du geste.
- **Tiré loin d'un geste**, les plis suivants tombent à leur tour jusqu'à
  la bande où le doigt est allé, au rythme de la cascade.
- Mesuré après, même geste : le premier pli du dessin se pose en 1,15 s
  (0,7 s pour un toucher) ; au poème, un pli entier mené au plus vite
  prend une demi-seconde. `paquet.test.ts` le tient (quatre mesures).
- Les maquettes (`depli-au-doigt/paquet.html`, `dessin-3d/maquette.html`)
  gardent l'ancien suivi : le jeu fait foi.

### Retouche, même jour : l'écran « se reconstitue » durait un éclair

L'auteur : au dessiné, après la dernière bande, « la transition se fait
mal » entre « Le cadavre se reconstitue… » et la révélation ; « il faut que
l'écran de chargement dure plus longtemps, 2-3 secondes, sinon on comprend
rien ». L'assemblage ne prend que quelques dixièmes de seconde : l'écran
passait avant d'être lu. Et au passage, la page révélée montait SOUS la
révélation qui apparaissait, et poussait le texte vers le haut.

- **Au moins 2,8 s** (`DUREE_RECONSTITUTION`, `FinDessin.tsx`). Ce n'est
  pas une attente de la lecture (décision du 30 septembre, tenue) : elle
  part pendant ce temps, et n'en arrive que plus tôt.
- **Un fondu** : l'écran s'efface en 0,5 s pendant que la révélation arrive
  par-dessus en 0,6 s ; la page révélée attend qu'il soit parti
  (`AnimatePresence mode="wait"`). Vu image par image dans le jeu : plus de
  saut.
- Le salon avait déjà son rideau de trois secondes (`FinOnline`) : inchangé.

## Le recueil s'ouvre en feuille — 11 novembre

La maquette retenue par l'auteur (`scripts/temoins/recueil-feuille/
maquette.html`, plan « moderne », point 3 ; « c'est mieux, chantier
suivant ») entre dans le jeu, l'aller puis le retour.

- **La page du poème montre le poème sur SA feuille**, déjà dépliée, comme
  à la fin de partie : la même `PoemeDevoile`, posée d'avance (`pose`), les
  mêmes bandes une par main, le même papier, la même lettrine. L'en-tête
  « CADAVRE EXQUIS · date » est en haut de la feuille, le compte, la forme
  et l'heure à son pied ; « — LE CADAVRE — » s'en va, la feuille le dit.
  **Un changement** : fermées, les coutures laissaient la phrase d'un seul
  tenant au recueil (« Un pli par main », 30 septembre) ; la feuille porte
  désormais toujours ses bandes, comme à la fin de partie. Les coutures,
  ouvertes, se posent sous chaque vers, sur la feuille.
- **Le voyage** (`lib/voyage.ts`, `FeuilletVoyageur.tsx`) : la ligne
  touchée devient papier et se soulève, le reste du recueil s'efface autour
  d'elle (0,38 s) ; la page du poème reprend la main, le feuillet glisse à
  sa place en 0,75 s et grandit jusqu'à la feuille entière, le texte de la
  ligne s'effaçant pendant que celui de la feuille apparaît ; l'en-tête
  arrive, puis les actions (1,53 s en tout). Sans son. Un appui le
  termine ; mouvement réduit, la page s'ouvre sans voyage ; « ⟡ COUTURES »
  ouvre la page comme avant.
- **Le relais vit en mémoire, pas dans l'historique** : revenu par
  « précédent » ou rechargé, on ne rejoue rien. Le feuillet est un portail
  au-dessus de tout, caché au lecteur d'écran — la page dessous est la
  vraie.
- **À dire à l'auteur** : un poème ILLUSTRÉ a son image au-dessus de la
  feuille ; le feuillet glisse donc plus bas, vers le bas de l'écran. La
  maquette n'avait pas d'illustration.
- **Le retour, même jour** (« ok fais le retour ») : « ← MES POÈMES »
  rejoue le chemin à l'envers, 1,4 fois plus vite (0,82 s sur la page du
  poème, puis 0,27 s au recueil) : les actions et l'en-tête s'effacent, la
  feuille redevient feuillet et rapetisse jusqu'à sa ligne, le recueil
  réapparaît autour et le feuillet s'y repose. Le recueil revient défilé
  là où on l'avait laissé (`defile`) : sans cela, la ligne n'était plus à
  sa place. Venue autrement que par le voyage, la page revient comme avant.
- **Les parcours** : `carte-recueil.spec.ts` (quatre de plus : le voyage, un
  appui qui le termine, mouvement réduit, le retour). Deux mesures de
  `fin-de-partie.spec.ts` lisaient les vers comme des lignes de texte nu
  (`#poeme-detail > div`) : elles lisent désormais les vers de la feuille ;
  ce qu'elles tiennent ne change pas (les vers partent du même bord ; la
  lettrine fait une ligne, 42 px contre 36).

### La galerie aussi — même jour

L'auteur : « fais la même chose pour la galerie ». La galerie n'a pas de
page par poème : une entrée se déplie sur place, sous son titre. Le même
geste y est donc joué SUR PLACE (`EntreeGalerie.tsx`), sans maquette à
part — c'est la transposition demandée du voyage retenu, à montrer.

- **Le poème sur sa feuille**, déjà dépliée, comme au recueil et à la fin
  de partie (une bande par main, le papier de l'ambiance, la lettrine),
  sans en-tête ni pied : la tête de l'entrée porte déjà la signature et la
  date. Sans titre, la tête ouverte se réduit à l'incipit (`incipitDe`) :
  la règle du 1ᵉʳ octobre tient, le poème n'est pas écrit deux fois.
- **Le voyage** : la ligne touchée devient papier et se soulève, puis
  glisse sous le titre et grandit jusqu'à la feuille ; la place s'ouvre
  avec elle (les entrées suivantes descendent au même pas), la tête
  reparaît pendant que le texte du feuillet s'efface ; les coutures et les
  réactions arrivent après. **Refermer** refait le chemin à l'envers, plus
  vite. Pas de fuite du reste : on ne quitte pas la page. Un appui termine
  le voyage ; mouvement réduit, l'entrée s'ouvre d'un coup ; une autre
  entrée ouverte pendant le voyage l'arrête.
- Les planches (dessins) ne changent pas. La page publique d'un auteur
  (`/u/…`) prend le même geste : elle est faite des mêmes entrées.
- `galerie.spec.ts` : un parcours de plus (l'aller, la feuille, la tête
  réduite, le retour). Les neuf autres passent tels quels.

## Les polices — auto-hébergées depuis le 11 septembre 2026

Toute la typographie venait de `fonts.googleapis.com` par un `<link>`.
Pendant l'audit du 10 septembre ce chargement a échoué et `document.fonts`
est resté **vide** : l'app est tombée en police système, identité comprise.
Sur une PWA installable, hors ligne ou en réseau dégradé, c'est l'état normal
du jeu dans un train.

- **Trois familles au maximum, et c'est une règle** — Bodoni Moda, Playfair
  Display, Raleway. En fontes **variables**, sous-ensembles `latin` +
  `latin-ext` : 12 fichiers, 428 Ko dans `public/fonts/`. En statique il en
  aurait fallu quinze pour les mêmes graisses.
  `src/__tests__/polices.test.ts` tient le plafond : une quatrième famille
  se glisse vite, et sur une PWA chaque famille est précachée pour toujours.
- **Caveat retirée le 12 septembre.** Une seule occurrence dans tout le
  dépôt — le « № 477 » griffonné sur le collage MERZ — pour 102 Ko, soit un
  cinquième du poids typographique. Remplacée par Playfair en italique, qui
  écrit déjà tout le reste de ce collage. L'alias Tailwind `caveat` n'était
  employé nulle part.
- `src/polices.css` — les `@font-face`, `font-display: swap`, les
  `unicode-range` de Google inchangés.
- Précachées par le service worker (`globPatterns` contenait déjà `woff2`) :
  101 entrées au lieu de 86.
- La règle `runtimeCaching` vers Google est retirée — elle n'avait plus
  d'objet.
- **Effet de bord qui compte** : un `<link>` vers Google transmettait l'IP du
  joueur à chaque chargement, sous un écran de Réglages affichant « AUCUN
  TRACKING · AUCUNE DONNÉE VENDUE ». La promesse cesse d'être contredite.

`Fraunces` n'a jamais été chargée : `tailwind.config.js` l'aliase sur Bodoni
Moda. Rien ne manquait, mais le nom trompe à la lecture.

## Le clavier logiciel — `src/lib/clavier.ts`

Les champs de saisie n'avaient aucun attribut de contrôle du clavier. Sur
iOS, l'absence d'`autocapitalize` vaut `sentences` : chaque fragment saisi
commençait par une majuscule. Or un fragment est presque toujours un MILIEU
de vers — d'où les « Vacille », « Calcaire », « La cire durcit » plantés au
milieu d'une phrase dans toute la galerie de production.

Deux régimes, parce qu'il y a deux gestes :

| | `autocapitalize` | `autocorrect` | `enterkeyhint` |
|---|---|---|---|
| `CLAVIER_FRAGMENT` — un morceau de vers | `none` | `off` | `done` |
| `CLAVIER_VERS` — une phrase entière | `sentences` | `off` | `send` |

Quatre champs les emploient : la case du cadavre écrit (`Jeu`), celle du
salon (`JeuOnline`), le fragment et le vers entier de l'atelier
(`JeuAtelier`). `spellcheck` reste actif — souligner une faute est utile, la
corriger sans demander ne l'est pas. **La taille de 20 px ne se touche
pas** : sous 16, iOS zoome à la mise au point.

## Le vocabulaire — « voix » ne compte plus les cases

L'audit disait que « voix » désignait trois choses. Vérifié : **deux**. Le
cadavre écrit convoque les mêmes quarante-six personas que l'atelier
(`Jeu.tsx` importe `VOICE_IDS`), donc « VOIX IA », « la voix écrit en
secret », « SCELLER CETTE VOIX » et « voix 2 · L'horloger » sont tous justes
et **restent**. Seul le COMPTE mentait — « 5 VOIX » sur une partie jouée
seul, où il n'y a qu'une main.

- `libelleMorceaux(structureId, n)` — « 5 FRAGMENTS », et « 11 VERS » à
  l'atelier **comme en vers libre**, les deux structures où
  `reconstruirePoeme` joint les cases par des retours à la ligne. Le vers
  libre avait été oublié au premier passage : le recueil annonçait
  « 2 FRAGMENTS » pour un poème de deux vers, vu à l'écran pendant le lot 11. « fragment » plutôt que « case » :
  c'est le mot de l'écran d'entrée et du champ de saisie.
- `libelleMains(n)` — « 4 MAINS » pour de vraies personnes, dans un salon.
  « main » est déjà le mot maison : « la main te revient ».
- Le second compte de la bibliothèque est **retiré** : il additionnait les
  cases de tous les poèmes, or une case d'atelier est un vers. Aucun mot
  n'était vrai pour les deux.
- `RevealAssemblageTexte` exige désormais son `libelle` : seul l'appelant
  sait ce qu'il compte, et le repli permettait de l'oublier.

Corrigé au passage : le recueil affichait « 11 VOIX » pour un poème
d'atelier là où la fin de partie affichait « 11 VERS ».

## Le tactile et le décor — lots 7 et 8 de l'audit

**Aucune cible sous 44 px.** La classe est posée GLOBALEMENT sur
`button, a[href], [role=button]` dans `src/index.css` : énumérer les fautifs
les corrigeait aujourd'hui, la règle les corrige aussi demain. Un
pseudo-élément centré, étiré au plus grand des deux — la taille réelle ou
44 px — reçoit les appuis sans rien déplacer dans le flux. Les dix écrans
ont été capturés avant/après avec un tirage d'ambiance fixé : pas un pixel
de déplacé. `e2e/cibles-tactiles.spec.ts` mesure la zone d'appui réelle,
pseudo-élément compris.

**La vignette d'ambiance cède la place** (`useEcarterDuTexte`, `Decor.tsx`).
Elle garde son placement libre — c'est lui qui fait qu'aucun écran ne
ressemble au précédent — et perd seulement le droit de mordre : elle mesure
ce qu'elle recouvre et se décale en spirale jusqu'au premier emplacement
libre. Deux pièges rencontrés, tous deux écrits dans le code :
- un `MutationObserver` est nécessaire — le décor se monte avant le contenu,
  et à l'Atelier le champ est remonté à chaque tour ;
- la mesure doit geler la transition de 450 ms, sinon effacer le décalage
  lance une animation et l'on mesure une cible en mouvement.

**Le lot 6 (fondus) n'a pas été fait, et c'est délibéré.** Mesuré : le bouton
d'action est utilisable en 0 à 313 ms sur les cinq écrans (accueil 313,
préparatifs 44, atelier 0, en jeu 15, acte I 29). Les « 4 à 6 secondes » du
rapport ne se reproduisent pas ; les cascades décoratives se jouent derrière
un contenu déjà lisible.

## L'ambiance, le passage, la promesse — lots 12, 10 et 14

**L'ambiance tient à la journée** (`CLE_AMBIANCE`, `reve/Decor.tsx`). Elle
était retirée à chaque rechargement — mesuré N° 935 puis N° 767 — sous un
écran de Réglages qui annonce « Chaque jour, une ambiance est tirée au
sort ». La graine est stockée avec SON JOUR (local, comme la série) et n'est
retirée que si le jour a changé. « Nouvelle ambiance » réécrit les deux, si
bien qu'un tirage volontaire tient jusqu'au lendemain.

**Plus d'écran de passage en solo** (`RIDEAU_SOLO`, `Jeu.tsx`). L'écran
« Joueur 1. — C'EST PARTI → » s'intercalait avant chaque acte même à une
seule main : quatre tapes inutiles par partie. Le rideau reste — la
respiration entre les actes fait partie du rythme — mais il annonce
« Acte III. », trace un trait qui se remplit, et se lève seul en 1,1 s. À
plusieurs il attend toujours le geste : c'est lui qui garantit qu'on ne voit
pas la case du voisin.

**La promesse d'anonymat ne se contredit plus.** « tu ne sauras jamais
lesquelles parlent » devient « leurs noms ne te seront rendus qu'au dernier
vers » — les COUTURES cessent d'être un démenti pour devenir la récompense
annoncée.

## L'accessibilité — `src/lib/a11y.ts`, lots 17 et 16

Relevé le 12 septembre sur six écrans : **zéro** groupe sémantique dans toute
l'application, et cinq boutons sans aucun nom. Les sélecteurs étaient des
suites de `<button>` dont l'un est teinté — à l'œil on voit lequel est
choisi, au lecteur d'écran on entend sept boutons sans rapport.

- `groupeRadio()` / `optionRadio()` — sept sélecteurs les emploient :
  structure, visibilité (écrit, atelier, dessin), mode, validation, outils et
  tailles du studio. `role="radio"` et non `aria-pressed` : un bouton pressé
  est un interrupteur indépendant, une radio appartient à un groupe où l'on
  ne choisit qu'une chose. Le lecteur annonce « 2 sur 3 » au lieu de
  « activé ».
- `zoneVivante` — le compteur `VERS VII / XI` et « LES VOIX ÉCRIVENT ».
  C'était la seule chose qui disait qu'un tour était passé, et elle ne le
  disait à personne.
- Les cinq boutons muets étaient les **tailles de trait** du studio, pas les
  outils : ceux-là portaient déjà un `title`. Ils ont maintenant les deux.
- `:focus-visible` était **déjà** traité (`index.css`) — rien à faire.

**Lot 16 · la prémisse du rapport est fausse.** Les trois libellés PARTAGER /
COUTURES / IMAGE sont déjà exclusifs : un seul `activeSection` les gouverne,
ouvrir IMAGE ferme COUTURES. Et `role="tablist"` serait un mensonge d'un
autre genre — PARTAGER est une action, pas un onglet. Ce qui manquait
vraiment : `aria-controls`, pour que `aria-expanded` dise enfin QUOI s'ouvre.

## L'accord de la dislocation — `src/lib/accord.ts`, lot 15

Le vers que l'audit désigne comme le seul vraiment raté d'une séance de onze :
**« il devient givré la rue, lait »**. Ce n'est pas de l'étrangeté, c'est une
faute, et elle se lit comme un bug — le surréalisme repose sur une syntaxe
CORRECTE appliquée à des images impossibles.

Deux fautes structurelles, pas lexicales : la tête (« il devient ») est tirée
AVANT que le nom (« la rue ») existe, et la virgule de dislocation manque.

**La correction se fait à la couture**, seul endroit qui voit à la fois la
tête et le nom. Aucune consigne ne peut faire accorder « givré » à « la rue » :
celle qui écrit l'adjectif ne verra jamais le nom, c'est le principe du jeu.
`corrigerAccords` (le modèle, à la fin, si le réseau répond) reste en second
rideau.

**Ce module ne touche à rien quand il n'est pas sûr** : élision (« l'ombre »),
nom nu, adjectif hors règles, adjectif invariable — on laisse. Un accord
inventé est pire que l'accord manquant, parce qu'il est invisible à la
relecture.

Mesuré sur 200 vers par table et trois tailles de table, engendrés par les
vrais gabarits : **5 dislocations, 4 fautives avant, 0 après**, 1 non jugée.
Limite connue : l'adjectif APPOSÉ à un groupe nominal plus loin dans le vers
n'est pas accordé — il faudrait les rôles, pas le texte.

## Emporter le recueil — `src/lib/recueil.ts`, lot 20

**Le rapport se trompe** en écrivant que le poème « part chez Supabase » :
`sauvegarderPoeme` écrit dans Dexie et aucun appel n'envoie un poème au
serveur. Seules les publications en galerie y vont, et ce sont des copies. Sa
conclusion tient quand même, et elle est plus sévère : il n'existe **nulle
part** une seule copie de la bibliothèque.

Deux fichiers, parce qu'ils ne servent pas à la même chose — un `.txt`
lisible (le livrable) et un `.json` qui se relit (la sauvegarde). Sans le
second, l'export serait un souvenir et non une sauvegarde.

`restaurerRecueil` remet tout dans UNE transaction : une restauration
interrompue laisserait une bibliothèque à moitié écrasée.

**Le bouton REMETTRE s'affiche même quand la bibliothèque est vide** — c'est
le test qui l'a imposé. Il était d'abord conditionné à avoir des poèmes, si
bien qu'il disparaissait exactement quand on en a besoin : après avoir tout
perdu.

## La carte du Recueil — lot 11

Le rapport la désigne comme le point faible du produit, et la mesure lui
donne raison. Relevé avant :

    « le vernis · PHRASE ÉTOFFÉE · 5 voix · 14 SEPTEMBRE 2026 »

là où le poème dit « le vernis craquelé avale une lampe sourde ».

- **Le premier VERS et non le premier fragment.** `extraitPoeme` lisait
  `cases[0].texte` ; `premierVers` reconstruit le poème et en prend la
  première ligne. Un recueil où l'on ne reconnaît pas ses propres poèmes
  n'est pas un recueil.
- **La vignette de l'illustration**, quand elle existe seulement — une case
  grise en attente vaudrait moins que rien. `alt` vide : elle est
  décorative, le nom du poème est juste à côté.
- **« ⟡ COUTURES » sur chaque carte**, vers `?coutures` — un paramètre d'URL
  et non un état de navigation, pour qu'il survive au rechargement et se
  partage. Les coutures sont la meilleure page du produit et il fallait deux
  gestes pour y arriver.
- Deux boutons **côte à côte et non imbriqués** : un bouton dans un bouton
  n'est pas du HTML valide, et le clavier n'y arrive jamais.

## Le solde de l'encrier — lot 13

La réserve d'essai n'était lisible que dans les Réglages, écran qu'un joueur
n'ouvre pas avant de jouer. Il découvrait donc la limite **au moment du
refus**, ce qui fait passer un modèle annoncé pour un piège.

`src/components/SoldeEncrier.tsx` l'écrit là où la dépense se décide : sous
« Ouvrir la séance » à l'Atelier, avant le bouton de la table du cadavre
écrit, en tête du panneau IMAGE. Petites capitales, onze pixels — la voix de
la revue, pas une bannière. `src/lib/solde.ts` porte le libellé, à part,
parce qu'il se mesure.

**Trois silences, et ils comptent.** L'abonné ne voit rien — il n'y a rien à
compter. Le **registre muet** ne montre rien non plus : le principe tenu
partout est que la comptabilité injoignable laisse passer, et afficher un
chiffre qu'on n'a pas reçu reviendrait à l'inventer — il serait faux
exactement pour celui qui a déjà consommé. **Aucune identité encore** : la
réserve est intacte par définition, on l'annonce telle quelle, sans ouvrir
d'identité ni entamer l'essai.

Une séance « Seul » et une table sans voix n'affichent rien. La lecture
surréaliste d'un dessin non plus : elle se lance toute seule à l'arrivée, il
n'y a pas d'appui à précéder.

## La fiche d'installation — lot 18

Le manifeste n'avait ni `id`, ni `shortcuts`, ni `screenshots` : Android
n'affichait que l'invite minimale — une ligne et un bouton — pour une
application dont c'est le seul étalage.

- **`id: '/'`** — sans lui l'identité installée est déduite de `start_url`.
  Le jour où celle-ci changerait, le navigateur croirait à une AUTRE
  application et en proposerait une seconde, avec son propre stockage. Or
  toute la bibliothèque vit dans IndexedDB : le joueur retrouverait une app
  vide en croyant ouvrir la sienne. **Cette chaîne ne se change plus.**
- **Trois captures**, de vraies captures prises au 540 × 960, écartées du
  précache (`globIgnores`) — le service worker reste à 103 entrées. Android
  exige un **rapport constant** entre les captures étroites : une seule d'un
  autre format et il les écarte toutes, en silence. Le test le mesure.
- **Deux raccourcis** — le cadavre écrit et l'Atelier. Pas le mode en ligne :
  il exige un salon, donc un code, donc quelqu'un d'autre.
- **`overscroll-behavior: none`** sur `html, body`. Le rebond découvre le
  fond de la webvue, blanc sous WKWebView : une bande claire sur les
  ambiances sombres. On supprime le geste plutôt que de repeindre un fond qui
  se négocie entre trois couches. Le « tirer pour recharger » part avec, et
  c'est voulu — un geste de trop rechargeait la page, et un fragment saisi
  n'y survit pas. **Non reproduit** : il n'y a pas d'iOS dans l'environnement
  de travail, c'est le correctif standard et l'écran natif tranchera.

## Le poème du jour — une chaîne, une main, un vers

**UN seul poème par jour et par langue.** Chaque main qui passe y ajoute un
vers à la suite, en ne voyant que le **dernier mot** du vers précédent. À
minuit UTC la chaîne se scelle et se dévoile : on apprend alors de quoi on
faisait partie, et entre quelles mains le sort vous a mis.

**Une main, un vers, un jour.** C'est la règle entière.

### Deux modèles abandonnés avant celui-là

1. **Chacun son poème sur une amorce commune.** Ce n'était pas un cadavre
   exquis : chaque poème était écrit par une seule main qui voyait tout ce
   qu'elle écrivait. La porte d'entrée du jeu aurait été le seul mode qui
   n'est pas le jeu.
2. **Des poèmes à quatre sièges, en parallèle.** Défaut de fond : en fixant
   la TAILLE, on faisait du NOMBRE de poèmes la variable d'ajustement. À deux
   cents joueurs, « LE poème du jour » désignait trente-trois parties privées
   et le mot « le » mentait.

On inverse : **le poème n'a pas de taille, il grandit avec la foule.** Sa
longueur EST le nombre de gens venus — un joueur cinq vers, deux cents
joueurs deux cents vers. Rendements croissants : le poème à deux cents mains
ne pouvait pas exister à six.

### La première main reçoit l'amorce ENTIÈRE

Premier jet : l'écho valait `dernierMot(amorce)` même quand la chaîne était
vide, par symétrie avec les autres tours. « la cire » devenait « cire » — et
l'on jetait justement ce qui avait été donné. Une amorce n'est pas un vers
dont on prend la queue : c'est une graine, et une graine se donne entière.
Le déterminant en fait partie, il oriente le genre et le nombre de ce qui
suivra.

Les mains suivantes, elles, ne voient toujours qu'un mot.

### L'écho, et non l'aveuglement total

Voir le vers entier qui précède, c'est du **renga** : chacun répond, le texte
converge, il devient sage — Breton pliait le papier pour empêcher cela. Mais
l'aveuglement TOTAL sur deux cents vers donne un texte qui se disloque.
L'écho — le dernier mot seulement — est le régime que le jeu nomme déjà
(`visibilite: 'dernier-mot'`) : assez pour accrocher, pas assez pour diriger.

### L'aveuglement est tenu par les DROITS

Un vers ne se lit qu'une fois la chaîne scellée, ou s'il est le sien
(politique RLS). L'API ne renvoie qu'un mot. L'écran ne pourrait pas tricher
même s'il le voulait. **Ce n'est pas une politesse d'affichage, c'est le pli
du papier**, et il est posé à trois endroits.

### Ce que les voix font, et c'est peu

Elles complètent au **plancher de cinq vers, au scellement seulement**. Au-delà,
aucune voix n'intervient — la longueur doit rester la mesure de la journée.
**Cinq appels par langue et par jour au maximum, donc dix en tout**, et zéro
dès cinq joueurs dans chaque langue : **l'encrier n'est pas concerné**, le
rendez-vous ne décompte rien à personne. (On a longtemps écrit « quatre » :
le chiffre supposait qu'au moins une main humaine soit passée, et oubliait
qu'il y a une chaîne par langue. Une journée entièrement déserte en anglais
est l'état ordinaire d'un jeu qui commence.) Chaque voix reçoit
l'écho comme tout le monde ; une voix qui verrait le poème écrirait une chute.

### Le jour est UTC, et c'est une conséquence

Dès que les vers circulent, le jour LOCAL devient impossible : un joueur à
Lisbonne à 00 h 30 serait déjà sur la journée suivante et ne pourrait pas
s'asseoir à la même table qu'un joueur à Paris. Minuit UTC, soit 01 h ou 02 h
à Lamastre selon la saison. L'ambiance et la série, elles, restent locales.

### Où ça vit

- `api/_amorces.ts` — les 41 amorces, trois formes (déterminant + nom,
  + adjectif, + verbe) et le tirage en file. **Côté serveur** : une amorce
  calculée par le client serait une donnée que le client contrôle.
  Garde-raccord à 4 — à 1, la même amorce revenait parfois à deux jours
  d'écart (0,17 % des retours, deux fois l'an). Mesuré : min 5, médiane 41.
- `api/_jour.ts` · `api/jour.ts` — l'état, la pose d'un vers, la collision de
  rang tranchée par la base puis rejouée.
- `api/cleanup.ts` — le cron **quotidien**, à 00 h 30 UTC : il nettoie les
  salons expirés PUIS scelle les poèmes des jours écoulés. Ne scelle jamais
  le jour en cours. `portailOuvert` en garde la porte : sans secret elle
  n'ouvre plus **qu'en dehors de la production**, depuis que le scellement
  appelle le modèle. Le prix est assumé — tant que `CRON_SECRET` n'est pas
  posé chez Vercel, rien ne se scelle, et c'est une panne qui se voit.
- `src/lib/jourLogique.ts` — les règles côté client. **Elles sont en double
  avec le serveur, et c'est voulu** : le client anticipe pour refuser un vers
  de douze mots sans aller-retour, le serveur TRANCHE. Onze mesures tiennent
  les deux copies d'accord, parce qu'une duplication qui dérive serait pire
  qu'une duplication assumée.
- `src/lib/jour.ts` · `src/pages/PoemeDuJour.tsx` — le côté joueur.
- `supabase/migrations/20260917000010_cadavre_du_jour.sql` — **appliquée** le
  21 septembre 2026.

### L'amorce se donne entière — et la règle ne vit plus qu'à un endroit

La première main reçoit la graine complète, « la cire » et non « cire » ; les
suivantes ne voient qu'un mot. La règle était écrite **trois fois** côté
serveur, et la correction n'en avait touché qu'une : restaient la première
voix d'une journée déserte et le vers qui remplace un rang 1 retiré, qui
rendaient tous deux « cire ». `echoPour(amorce, versPrecedent)` la porte
désormais seule, et deux mesures la tiennent d'accord avec `echoDe` du client.

### Deux limites du plan Hobby, apprises à la dure

Elles ne se voient pas depuis l'application : le build échoue, et le
déploiement PRÉCÉDENT reste servi. Les anciennes routes répondent
normalement pendant que les nouvelles sont en 404, et rien ne dit qu'une
version d'il y a une semaine tourne. **Le seul endroit où la panne est
visible est le statut du commit sur GitHub.**

- **Un déclenchement de cron par jour.** Un `5 * * * *` est rejeté AVANT la
  construction : échec en six secondes, aucun log, et un lien générique vers
  la page de tarification au lieu d'un lien vers un déploiement.
- **Douze fonctions serverless par déploiement.** Le projet en comptait dix ;
  le poème du jour en ajoutait trois. C'est pourquoi le scellement vit dans
  `cleanup.ts` plutôt que dans sa propre route — deux travaux de fin de
  journée, un seul cron, aucun des deux ne répond à un joueur.

### Bornes du vers

Neuf mots au plus, cent caractères : c'est la borne que `GardeMetrique` tient
déjà à l'Atelier. Une main qui écrirait trois phrases écrirait le poème des
autres à leur place. `nettoyerVersDeVoix` impose la même aux voix — sinon la
chaîne serait injuste avant d'être belle.

### Le signalement descend au vers

Celui de la galerie porte sur une publication entière, qui appartient à son
auteur. Ici les vers circulent chez des inconnus : un vers déplacé entre dans
LE poème du jour, celui de tout le monde.

**Un vers retiré est REMPLACÉ, jamais effacé.** Un trou casserait les rangs,
et l'écho qu'a reçu la main suivante ne voudrait plus rien dire. Le vers
devient un vers de voix écrit sur le MÊME écho — la main d'après répondait à
ce mot-là, elle continue d'y répondre. Ce qui disparaît, c'est le lien vers
la personne : `main_id` et `pseudo` sont vidés.

**Deux signalements, et le premier part par courriel.** À un seul, n'importe
qui ferait tomber chaque vers du poème l'un après l'autre — une main par
vers, et « un signalement par main et par vers » n'y changerait rien. À
deux, il faut deux comptes d'accord.

On ne signale **jamais le sien** : ce serait un moyen de récrire le poème des
autres après coup. Ni celui d'une **voix** : elle n'a pas de main à protéger,
et un vers de voix qui déplaît est un défaut de gabarit, qui se corrige à la
source. `api/signaler-vers.ts`, table `jour_signalements`.

### Le rendez-vous est inscrit dans le tutoriel, à deux endroits

- **Les Règles** (`/aide`) portent une quatrième entrée, « Le poème du
  jour », à côté du cadavre écrit, du dessiné et de l'Atelier. Quatre
  points — une main un vers, l'amorce, l'écho, le scellement — et un bouton
  qui y mène.
- **Le dernier écran du guide** se refermait seul en 2,6 s. C'était bien tant
  qu'il ne disait qu'« au revoir » ; ça ne l'est plus depuis qu'il porte la
  seule chose qu'on veut qu'un joueur retienne. **Un message qui s'efface
  avant d'être lu n'est pas un message** : il attend maintenant un geste, et
  propose le poème du jour. C'est le moment où le joueur vient de finir
  quelque chose et cherche la suite.

### Le poème scellé arrive PLIÉ — 24 septembre

Le poème d'hier s'affichait à plat, tout de suite : on lisait la chose la
plus attendue du rendez-vous comme on lit une liste. Trois états désormais —
le feuillet fermé, le dépli, le feuillet ouvert avec ses coutures.

**On n'a pas écrit une seconde animation de papier.** Celle de
`PoemeDevoile` est mesurée (toute longueur en 10,7 s), interruptible d'un
appui, et elle honore déjà `prefers-reduced-motion`. La réutiliser garantit
aussi que le poème du jour se dévoile **exactement** comme un poème de fin
de partie — c'est le même objet.

**`FeuilletPlie` — l'image qui était fausse au premier jet.** Les pliures
étaient étalées en travers d'un grand rectangle, une bande par volet. Mais
une feuille PLIÉE est courte : c'est ce que plier veut dire. Cinq bandes
vides de dix-neuf pixels donnaient la réglure d'un cahier, et le fond
transparent achevait de faire des traits dans le vide.

Ce qu'on voit d'un paquet fermé, ce sont les **tranches** des épaisseurs
empilées sous la face du dessus, chacune plus courte et plus pâle — la
perspective les raccourcit, l'ombre les mange. Trois pixels de retrait par
épaisseur : au-delà c'est un escalier, en deçà un bord épais. Et la feuille
a maintenant une **surface** (`${encre}09`), dérivée de l'encre pour
s'éclaircir sur les ambiances sombres et s'assombrir sur les claires.

**Le nombre de plis n'est pas décoratif** : il vaut exactement celui que
`plierEnPanneaux` ouvrira. Une feuille qui montre trois épaisseurs et
s'ouvre en cinq volets se dénonce comme un décor.

**Les coutures viennent après l'encre**, et c'est la promesse du jeu tenue à
la lettre — « leurs noms ne te seront rendus qu'au dernier vers ». Elles se
posent l'une après l'autre, dans l'ordre des rangs. Corrigé au passage : ton
vers était à 19 px contre 18, donc il SAUTAIT d'un pixel à l'instant précis
où le dépli cesse de l'écrire. Il se marque par la couleur, qui se fond sans
rien déplacer.

**Une fois ouvert, le poème reste touchable.** Il ne l'était plus : la
feuille s'ouvrait et devenait un bloc inerte. Le toucher masque désormais
les coutures — on lit le poème NU, ce qui est l'autre usage d'un poème —
et le retoucher les rend.

Le conteneur n'est PAS un bouton, et c'est délibéré : les ⚑ en sont, et un
bouton dans un bouton n'est pas du HTML valide. C'est un simple
gestionnaire de clic, une commodité au pointeur ; **la commande accessible
est « ⟡ COUTURES »**, qui fait exactement la même chose et que le clavier
atteint.

**Les coutures se DÉMONTENT**, elles ne se replient pas à hauteur nulle.
Premier jet : `height: 0` et `overflow: hidden` — le texte restait dans le
document, clippé et non absent, donc encore lu par un lecteur d'écran,
encore trouvé par la recherche de page, et le drapeau encore pressable.
Masquer n'est pas retirer, et ici c'est retirer qu'on veut. C'est la mesure
qui l'a dit : `innerText` contenait toujours « LE GREFFIER ».

**Le partage** passe par `usePartage`, le même crochet que la fin de partie
— une seule machine d'état plutôt que quatre qui dérivent. Le texte porte
la **mention des voix** dès qu'une machine a écrit, comme l'export du
recueil ; ce n'est pas décoratif ici, le plancher de cinq vers fait qu'un
poème peu fréquenté en contient presque toujours. Le JOUR sert de graine :
deux personnes qui partagent le même poème obtiennent la même affiche, ce
qui est la moindre des choses pour un texte écrit ensemble.

**Le feuillet ne se replie pas dans la même journée** (`cadavre-jour-deplie`,
qui retient LE JOUR et non un booléen, comme la graine d'ambiance). La règle
du dévoilement vaut ici : une belle animation qu'on subit deux fois est pire
qu'une animation bancale. Seul « lire le poème entier » la rejoue — le joueur
vient de demander à voir plus, la séquence est la réponse à son geste.

### La notification du scellement — locale, et pourtant juste

Une notification locale est planifiée à l'avance : elle ne peut pas savoir
qu'un poème vient de se sceller, et le vrai push (FCM, APNs, déclencheur
serveur) est un chantier d'un autre ordre.

Mais on n'en a pas besoin pour dire la vérité. Au moment où une main pose son
vers, on sait deux choses avec certitude : que le poème se scellera à minuit
UTC, et à quel rang cette main y est entrée. L'annonce est donc planifiée au
**lendemain 9 h locales** — après le scellement, jamais avant. Neuf heures et
non minuit : le poème se ferme à 01 h ou 02 h à Lamastre, et on ne réveille
personne pour un poème.

Elle ne part qu'à qui a écrit, et **ne demande aucune autorisation** : un
joueur qui pose son premier vers n'a pas à recevoir une demande dans la
foulée. S'il a déjà armé le rappel du soir, il est d'accord ; sinon on se
tait. `annoncerScellement` dans `src/utils/notifications.ts`.

## Les couleurs des rubriques, et la place de l'Atelier — 24 septembre

**Cinq rubriques, trois couleurs.** La page des Règles distingue le cadavre
écrit, le dessiné, l'Atelier, le poème du jour et l'Encrier — et n'avait que
l'accent, le second et l'encre. L'Atelier et le poème du jour étaient tous
deux en encre, l'Encrier et le cadavre écrit tous deux en accent : deux
paires jumelles qui n'ont rien à voir.

Chaque ambiance porte **quatre** accents ; on n'en exposait que deux.
`ColorSchema` gagne `tierce` et `quarte`, pris dans le MÊME pool et à la
suite — la page reste dans la palette du jour au lieu d'emprunter ailleurs.

L'attribution veut dire quelque chose : les deux premières rubriques
reprennent **la couleur du bouton de leur mode** sur l'accueil, on les
reconnaît avant de lire. L'**Encrier garde l'encre**, et c'est le seul choix
qui n'est pas arbitraire — c'est son nom.

**Le piège, trouvé par la mesure et pas à l'œil.** Sur les trois ambiances
SOMBRES — minuit, encre, argile — le quatrième accent **est** la couleur de
l'encre : le crème du papier y joue les deux rôles. Quatre couleurs pour
cinq rubriques. Plutôt qu'inventer une teinte — ce serait décider de
l'identité visuelle à la place de son auteur — `horsEncre()` prend le
**`hover`** de cet accent, une couleur écrite dans la palette, conçue comme
sa voisine claire. La règle vaut pour les quatre accents et non pour le
dernier seulement : l'indice de départ est tiré au sort, la collision tombe
n'importe où dans la file.

`src/__tests__/couleursRubriques.test.ts` balaie **les sept ambiances × les
quatre points de départ** : cinq couleurs distinctes, toutes au-dessus de
4,4:1 sur le fond. Deux captures d'écran n'auraient prouvé que deux tirages.

**L'Atelier remonte sur l'accueil.** Il vivait sous le pied de page, en
11 px à 35 % d'opacité — donc **moins visible que « RÉGLAGES »**. Un
quatrième mode de jeu ne peut pas être plus discret qu'un lien utilitaire :
le code décrivait son ambition (« entrée discrète ») et non sa place dans la
hiérarchie. Il est passé sous « Mode en ligne », d'abord cerné plutôt que
plein — **règle remplacée le 8 octobre, voir « Les quatre pavés de
l'accueil »**. Sa couleur reste la `tierce`, celle que les Règles lui donnent.

### Les quatre pavés de l'accueil — 8 octobre

L'auteur : « Mode en ligne » et « L'Atelier » étaient trop différents des
deux cadavres. Deux cadres vides, d'un autre corps (17 et 15 px contre
14,82) et d'un autre espacement : on lisait deux boutons de jeu suivis de
deux liens d'une autre application. Ce sont quatre modes de jeu.

- **Une seule famille** : grille 2 × 2 de pavés pleins, même corps
  élastique, 0,06 em, rayon 3, texte couleur du papier. Les ✧ partent.
- **La hiérarchie tient à la hauteur**, plus au contour : les deux
  cadavres à 0,9 em, le second rang à 0,65 em. Écart de 8 px entre les
  rangs et non 6 : à 320 points les DEUX rangs ont moins de 44 px de
  dessin (41 et 35), leurs zones d'appui débordent dans l'écart de 1,6 et
  4,7 px, et à 6 elles se chevauchaient.
- **Une couleur et ses nuances** — l'auteur, le même jour : « les 4 tons
  diffèrent trop. C'est 1 couleur dominante + variations de la couleur ».
  Le premier jet donnait à chaque pavé un des quatre accents de
  l'ambiance. Désormais l'accent du jour est sur le cadavre écrit, et les
  trois autres pavés en sont des nuances : même teinte, même saturation,
  la clarté seule change, à pas égal, de la plus proche à la plus
  lointaine (`pavesAccueil`, `src/lib/nuances.ts`, en OKLCH). Une nuance
  n'est gardée que si le texte, couleur du papier, s'y lit à 4,5:1 ;
  l'échelle part des deux côtés de l'accent quand l'un manque de place, et
  s'élargit au-delà de 0,14 de clarté seulement si le pas tombait sous
  0,06 (les crèmes des ambiances sombres, le rouge sang sur lin).
- Le schéma « répartie », choisi par l'auteur parmi quatre construits et
  photographiés sur les sept ambiances (les trois autres : plus ample, en
  sourdine, en teintes voisines). Avant lui, la forme : quatre variantes
  jugées sous trois angles (identité, hiérarchie, accessibilité) ;
  écartées, quatre pavés égaux, pavés teintés, trois étages pleine
  largeur.
- `couleursRubriques.test.ts` balaie les 28 tirages **par
  `composerSeance`**, désormais exportée — le vrai code, pas une recopie :
  l'accent tel quel sur le cadavre écrit, contraste ≥ 4,5, teinte à 4° au
  plus de l'accent (mesuré 1,8), voisins à ΔE 6 au moins (mesuré 7,0),
  clarté à 0,35 au plus de l'accent. `e2e/accueil.spec.ts` exige la même
  typographie pour les quatre, leurs deux navigations, et balaie l'écart
  au quart de pixel par `elementFromPoint` à 320, 360 et 390 points — ce
  balayage échoue à un écart de 6 px. Ses bouchons Supabase passent par un
  prédicat d'hôte.
- **Les Règles gardent leurs cinq couleurs** : seule la première, l'accent,
  y rejoint l'accueil. Cinq nuances d'une couleur ne sépareraient plus cinq
  rubriques.

**Trouvé en route, non corrigé** : l'ancienne mesure des cinq rubriques
passe l'accent principal par `horsEncre`, ce que `Decor` ne fait pas.
Quand le crème ouvre le tirage (minuit, encre, argile, un départ sur
quatre), les Règles peignent « Cadavre écrit » et « L'Encrier » du même
crème, et la mesure, qui dit « cinq distinctes », le cache. Décision
d'identité en attente de l'auteur.

## La conformité — 22 septembre 2026

Trois textes s'appliquent, et **aucun ne dépend de la taille de l'éditeur**.
Vérifiés dans la source, pas dans les récapitulatifs qui circulent.

**Apple n'a AUCUNE clause sur l'IA.** Les App Review Guidelines ont été
lues : rien sur l'IA générative, la divulgation ou l'étiquetage. Les
récapitulatifs 2026 qui l'affirment se trompent. En revanche le
**questionnaire de classification d'âge**, lui, demande explicitement
comment les assistants IA influencent la fréquence de contenu sensible —
et c'est un chantier **hors du code**.

### `/conditions` — ce qui manquait le plus

Le jeu n'avait que `/privacy`, plus un lien vers l'**EULA standard
d'Apple**, qui est une licence LOGICIELLE et ne dit rien du contenu. Or :

- **Apple 1.2** exige, pour toute app hébergeant du contenu de ses joueurs,
  des conditions disant qu'**aucun contenu répréhensible n'est toléré** et
  que les auteurs abusifs sont exclus. Motif de rejet courant.
- **DSA article 14** exige des conditions claires, et **article 16** un
  canal de notification ouvert. L'exemption micro-entreprise ne couvre que
  la **section 3** : 14 et 16 valent pour tout hébergeur.

Douze paragraphes, bilingues, au registre de `/privacy`. Liés depuis les
Réglages à côté de la confidentialité, et depuis le mur — où l'EULA d'Apple
reste, sous le nom de « Licence », parce que la 3.1.2 l'attend et qu'elle ne
remplace pas les conditions.

**Trois paragraphes demandent un juriste** et ne sont pas des descriptions
du code : la licence de publication (§4), la limitation de responsabilité
(§11), le droit applicable (§12).

### Le canal « illicite » — DSA art. 16

`api/signaler-vers.ts` exigeait un compte. Le DSA veut que **toute
personne** puisse notifier un contenu illicite. Les deux tiennent ensemble
parce qu'ils ne portent pas sur la même chose :

- `motif: 'illicite'` — **ouvert, sans identité**, traité AVANT le contrôle
  du jeton. Il ne retire **rien** : il écrit au modérateur. Un canal anonyme
  capable de faire tomber un vers serait une arme, et le texte demande que
  la notification PARVIENNE, pas qu'elle exécute.
- tous les autres motifs — un compte, deux signalements pour retirer.

`jour_signalements` exige `main_id NOT NULL` et la migration est en
production : le canal ouvert n'est donc **pas persisté**. Conséquence
assumée et traitée — `prevenirModerateur` rend désormais un booléen, et un
courriel qui n'est pas parti répond **503** au lieu de 200. Une notification
perdue ne doit pas passer pour reçue ; les conditions donnent l'adresse de
contact comme second chemin.

### Le marquage des textes de synthèse — AI Act art. 50

Applicable **depuis le 2 août 2026**. L'obligation de marquer les sorties
**ne remonte pas au fournisseur du modèle** : elle est portée par qui met le
système sur le marché sous son nom.

- La sauvegarde `.json` portait **déjà** `cases[].auteur` — le lisible par
  machine existait.
- Le `.txt`, lui, sortait nu. `mentionIA()` (`src/lib/attribution.ts`) s'y
  ajoute, **seulement quand une voix a écrit** : l'apposer partout la
  viderait de son sens et mentirait dans l'autre sens.
- **L'image partagée ne porte encore rien.** Elle est composée au canvas et
  y poser une mention touche à l'identité visuelle — décision en attente.

### Ce qui reste hors du code

- [ ] **Le questionnaire d'âge**, et la décision 4+ / 13+. Un jeu 4+ où un
      modèle écrit du texte libre ET où des inconnus écrivent ensemble : le
      4+ a peu de chances de tenir. **C'est ce qui peut faire recaler la
      soumission**, et « le 4+ est conservé sans discussion » est écrit à
      plusieurs endroits de ce fichier — à réécrire le jour où il bouge.
- [ ] **Faire relire `/conditions` par un juriste.**
- [ ] Trancher **fournisseur ou déployeur** au sens de l'AI Act : pas de
      fine-tuning, mais mise sur le marché sous son nom.

## L'audit du 30 septembre — le lot bloquant

Cinq défauts qui auraient fait échouer le jeu dans les mains d'un joueur,
et que ni les tests ni le web ne voyaient : ils n'existent que dans
l'application installée, ou qu'à plusieurs.

**iOS ne défilait pas.** `ios.scrollEnabled: false` figeait le document :
les préparatifs, dont le bouton « Commencer la séance » tombe sous le pli
sur un iPhone, étaient inatteignables. La webvue défile ; le rebond reste
coupé en CSS. `contentInset: 'never'` : c'est la page qui pose ses retraits.

**Les zones sûres passent par `--sa-*`** (`index.css`). Les webviews Android
antérieures à la 140 rendent `env(safe-area-inset-*)` faux ; Capacitor 8
injecte les vraies valeurs dans `--safe-area-inset-*`, lues en premier.
`telephone.test.ts` interdit tout `env()` direct ailleurs.

**Tout téléphone.** Mesuré de 320 à 430 points, FR et EN, seize routes :
aucun débordement horizontal. L'accueil n'a plus de hauteur FIXE — un
Samsung en « grande taille d'affichage » descend vers 320 points et perdait
son pied de page. « Exquis » est insécable, le « CADAVRE » vertical est
borné par la hauteur (écrans 16:9). Limite assumée : à 320 × 568, le seul
premier iPhone SE — hors iOS 16 — le mot frôle encore la citation.

**Les fichiers sortent** (`lib/emporter.ts`). `<a download>`,
`jsPDF.save()` et `window.open(blob:)` ne font RIEN dans une webvue, et
Android n'a pas `navigator.share` : PARTAGER affichait « ✓ PARTAGÉ » sans
rien envoyer, et l'export du recueil — la seule sauvegarde — ne créait
aucun fichier. En natif, le fichier est écrit dans le cache (le seul
dossier que le FileProvider d'Android expose) et confié à la feuille du
système. Imprimer, en natif, passe par le PDF — la feuille propose
« Imprimer ». `emporter.test.ts` interdit tout contournement.

**Une partie en ligne finissait toujours** (`lib/tablee.ts`). Une garde
« au moins une case par joueur » protégeait le dessin, mais valait aussi à
l'écrit : une phrase courte à quatre mains s'arrêtait à la troisième case
et ne finissait jamais. Le salon annonce désormais les mains qui n'auront
pas de case, et le vers libre en donne au moins une à chacune.

**Le salon et le poème du jour entrent au recueil** (`lib/versRecueil.ts`),
avec les NOMS des mains. Identifiant par salon ou par jour, jamais de
doublon. Le poème du jour n'entre que chez qui y a posé un vers, et sans
geste : « deux gestes sous le poème, et pas un de plus ».

**Le lien d'un salon garde son code** (`lib/invitation.ts`). « INVITER À LA
TABLE » envoie un lien ; un invité sans identité passe par
`/online?salon=KX7Q`, qui le lui dit et le ramène au salon dès qu'il a un
nom de plume. Avant, le code se perdait en route.

## Le lot des petits gains — 30 septembre

**Les voix du poème du jour écrivent comme celles de l'Atelier**
(`api/_vers.ts`). Deux copies d'une consigne générique — « Écris UN vers
de poésie surréaliste » — sur le modèle des fragments, une réponse prise
telle quelle. C'est ce que l'Atelier a abandonné. Désormais : le modèle
des vers entiers, la persona avec son cadran (45 % métier), l'empreinte,
trois propositions et `choisirProposition`, la longueur tirée de 3 à 8
mots. `claude.ts` n'est PAS touché — on importe ses deux fonctions de
sortie. `versDeVoix.test.ts` tient l'empreinte mot pour mot d'accord avec
l'Atelier. **Non essayé avec une vraie clé** : le premier scellement après
déploiement sera la mesure.

**Chaque bande sait quelle partie du corps elle dessine** (`lib/corps.ts`).
Les libellés dormaient dans un tableau que rien n'affichait. De deux à
sept bandes — le salon va jusqu'à sept mains.

**La Découverte donne la parole à deux voix** (`lib/decouverte.ts`). Le
commentaire annonçait deux voix, la configuration une : le joueur écrivait
deux fragments sur trois et la voix un seul mot. Le guide suit le nouvel
ordre — « LA VOIX SUIVANTE », puis « Une seconde voix » qui écrit la fin,
et le panneau porte le bouton qu'il recouvrirait. **Défait le 14 octobre à
la demande de l'auteur** — voir « La Découverte, et le genre des voix ».

**L'anglais.** L'Atelier anglais attelait ses vers en français (« il est
pale the lamp ») : la dislocation y devient l'exclamative poétique — « how
grand the silence » — et les prépositions se traduisent. La phrase de
Breton sortait « the corpse exquisite shall drink the wine new » : l'ordre
anglais passe par la case `article-adj` (« the exquisite ») puis le nom.

## Le lot des grands gains — 30 septembre

**Le dessin se découvre entier, couture par couture** (`RevealDessin`,
`lib/devoilementDessin.ts`). `objectFit: cover` rognait la tête ou les
pieds d'un dessin plus haut que l'écran ; le balayage suivait trois tiers
fixes quel que soit le nombre de bandes ; et l'écran n'ouvrait qu'après la
lecture du modèle — jusqu'à vingt secondes d'attente. Le dessin est
contenu, le balayage s'arrête sur les vraies coutures (l'assemblage les
rend), la lecture arrive quand elle arrive et prend la place que le dessin
lui cède en remontant. De deux à sept bandes, sous cinq secondes.

**Un pli par main** (`lib/plis.ts`). Une phrase courte ou étoffée se
recomposait en UNE ligne : le dépli n'ouvrait qu'un volet. Elle se déplie
désormais un fragment par bande, comme la feuille dépliée ; la correction
d'accord retrouve ses bandes en comptant les mots. Le recueil, le partage
et l'export gardent la phrase d'un seul tenant. **C'est un changement
d'apparence du feuillet de fin de partie** — réversible en une ligne.
La lettrine est une capitale : un « l » en Bodoni se lisait comme un trait.

**Les sons de papier — retirés le 1er octobre, à la demande de l'auteur.**
Un essai de bruit filtré (pli, feuille, plume, un son par volet du dépli)
avait remplacé le silence du dépli ; il sonnait mal et il est retiré en
entier. Les sons du jeu sont revenus à leur état d'origine. **Ne pas
réintroduire de son sans l'accord de l'auteur.** Reste le réglage : le
bouton son de l'écran de jeu et du studio ne coupait rien ; il coupe
désormais tous les sons (`audio/reglageSons.ts`, lu par `useSound`), et
une ligne SONS — ACTIVÉS / SILENCE — vit dans les Réglages.

**L'almanach** (`almanach()`, `lirePoemeScelle()`). Seul le poème de la
veille se relisait. Les trente derniers jours scellés se listent sous le
poème, chacun s'ouvre plié, avec son dépli et ses coutures ; « ← LE
DERNIER » ramène. La clé `cadavre-jour-deplie` retient désormais plusieurs
jours (l'ancienne valeur, un jour seul, se lit encore). Un poème ancien où
l'on a écrit entre aussi au recueil.

## La table locale — 1er octobre

Plusieurs mains sur un seul téléphone. Relevé avant : « Passe le téléphone
à Joueur 2 », des coutures signées « joueur 1 » — et « joueur 1 » même en
solo, où il n'y a que toi —, et des préparatifs revenus à « 1 main, 1 voix »
après chaque partie à trois.

**Les mains ont des prénoms** (`lib/table.ts`, `components/NomsDesMains.tsx`).
Facultatifs, une ligne par siège humain dès deux mains ; vide, la main garde
son numéro. Ils ne créent aucun champ : `Case.pseudo` (et `moi` en solo)
existaient pour le salon, et `attribution` les lit — le prénom passe
désormais AVANT le numéro. Le rideau appelle « Nadja », son corps se réduit
avec la longueur (à 18vw, « Christophe » sortait de l'écran à 320 points).
L'export `.txt` du recueil porte « Mains : Nadja, Léa ». Le dessiné reçoit
le même champ et le même rideau.

**La dernière table est retenue** (`derniere-table`, `localStorage`) :
sièges, prénoms, structure, visibilité, mode. Un prénom PAR SIÈGE et non par
main — un siège qui devient voix puis redevient main retrouve le sien.

**« UNE AUTRE, À LA MÊME TABLE »** (`lib/lancerTable.ts`). À plusieurs, c'est
le bouton principal de fin de partie : « Sceller au recueil » ne faisait que
mener à la bibliothèque, le poème y était déjà. Seul, il reste ce qu'il
était — le guide le désigne — et la relance est un lien. Les deux portes
passent par `ouvrirTable` : une table où une voix écrit se règle à son
ouverture, le raccourci ne contourne pas l'encrier.

**Chaque voix a sa réserve** (`data/reserveVoix.ts`). Hors ligne, toutes
les cases d'une partie tombaient dans un stock commun — « chavire »,
« vacille », « la nuit garde tout » — sous « Le cartographe écrit… ». Trois
fragments par famille et par voix, tirés à la main du lexique et des gestes
de `_voices.ts`, cinq familles (celles des grilles), deux langues. Le
commun ne sert plus que quand la voix n'a rien, et l'étiquette le dit :
« RÉSERVE DU CARTOGRAPHE », ou RÉSERVE nue. Corrigé au passage : les
coutures écrivaient « voix 2 · meteorologue » — l'identifiant brut.

**Au lecteur d'écran, la case dit ce qu'elle demande** : `aria-describedby`
vers l'acte et la consigne. Une zone vivante, posée en premier enfant des
quatre écrans du jeu pour que React la garde, annonce le rideau, la voix qui
écrit et la main qui reprend. « TOUCHER POUR CONTINUER » est un vrai bouton,
et le focus s'y pose.

**Trouvé en route, non corrigé** : le trait d'union ASCII n'a pas de dessin
dans la Bodoni auto-hébergée (« Marie-Christine » s'affichait « Marie
Christine »). Contourné pour les prénoms par le trait d'union typographique ;
la police elle-même n'est pas touchée.

### La relecture — ce que la première passe avait laissé

**Les prénoms ne partent pas en galerie** (`casesPourGalerie`,
`lib/publier.ts`). Une case de la table locale porte désormais « Nadja » ;
`publierPoeme` envoyait les cases telles quelles dans une table que la clé
anonyme lit. Des prénoms d'enfants devenaient une donnée publique. La
galerie ne montre aucune couture : `pseudo` et `moi` sont retirés, le
numéro de la main reste.

**À plusieurs, les coutures se dévoilent une à une** — le point 3 de la
proposition, d'abord oublié. Elles s'ouvraient d'un bloc : la question
« qui a écrit ça ? » était tranchée avant d'avoir été posée. Chaque
signature est voilée ; seule la SUIVANTE se touche (« QUI ? »), dans
l'ordre des cases, et le focus passe à la suivante. « TOUT DÉVOILER »
abrège. Le fondu est coupé sous `prefers-reduced-motion`. Seul, rien n'est
voilé : il n'y a rien à deviner.

**Les liens du bas ne se volent plus leurs appuis.** Hauts de 20 px à 4 px
d'écart, leurs zones de 44 px se chevauchaient, et la moitié basse de
« VOIR AU RECUEIL » menait aux préparatifs. Chacun a maintenant une boîte
réelle de 44 px. `cibles-tactiles` mesure les tailles, pas les
recouvrements : `table-locale.spec.ts` demande à `elementFromPoint` qui
reçoit l'appui, ligne par ligne.

**L'écran de fin du dessiné nomme les bandes** — « TÊTE — Nadja ». Le
prénom voyage avec la bande (`BandeDessin.nom`) ; rien ne s'affiche quand
personne n'en a donné. **Corrigé au passage, et c'était une perte de
dessin** : le rideau de passage restait touchable pendant son fondu de
sortie, si bien qu'un joueur qui posait aussitôt le crayon le relevait une
seconde fois. L'indice sautait une bande — celle de Léa disparaissait.

Et quatre retouches : un prénom d'un seul mot long (« Bartholomäusberger »)
ne se coupe plus au milieu du rideau — c'est le plus long MOT qui borne le
corps, mesuré à 0,6 em par lettre en Bodoni noir ; le recueil porte
l'étiquette « RÉSERVE DU … » comme la fin de partie (`EtiquetteReserve`) ;
pendant l'attente réseau de la voix, le focus se pose sur son nom au lieu de
BODY ; le siège reprend son carré — l'initiale ne départageait pas
« Marie-Christine » et « Maximilien ».

## Le pli à l'écriture — 1er octobre

Le geste central du jeu — écrire sans voir, sur une feuille pliée — se
jouait sur un formulaire, et « sceller » ne scellait rien. La consigne
grammaticale était le héros de l'écran (2,4 rem de Bodoni), l'écho des
autres mains une citation de 17 px, la case une boîte à cadre d'accent
arrondie — ce cadre était l'anneau de focus global, qu'un champ de texte
porte toujours. SCELLER écrasait la case (`scaleY: 0`,
`filter: brightness(0.7)`) puis coupait l'écran, même sous
`prefers-reduced-motion`. Le pli n'existait qu'au dévoilement.

**Le papier, en pièces réutilisables** (`components/Papier.tsx`) — celles de
`FeuilletPlie`, sorties de lui : `Tranches`, `FaceFermee`, `Feuillet`,
`Bande`, `EchoDuPli`. `FeuilletPlie` et `Depli` les emploient désormais ;
`JeuOnline` les posera à son tour. Mêmes règles et aucune autre : tranches
d'un pixel, surface `${encre}09`, ombre noire très faible, aucune texture.

**L'écran d'écriture est le feuillet en cours.** Au-dessus, une tranche par
case scellée — trois tours, trois épaisseurs (`tranchesDuFeuillet`, retrait
ramené à 2 px au-delà de huit : le vers libre va jusqu'à douze). Sur la
lèvre du dernier pli, l'écho en Bodoni d'accent, comme au poème du jour ; en
aveugle, le pli sans mot. La consigne descend en rubrique — « — VERBE
CONJUGUÉ — » en petites capitales — avec ses exemples en italique lisible.
La case devient la bande : plus de cadre, un filet d'écriture qui prend
l'accent au focus. Le champ cite l'écho dans `aria-describedby`.

**SCELLER rabat la bande** (`components/Rabat.tsx`, `lib/pli.ts`). Le dépli
joué à l'envers : charnière haute, `rotateX` jusqu'à −92°, l'ombre noire qui
monte, `transform` et `opacity` seulement. Sur la tranche reste exactement
ce que la visibilité transmet — rien, le dernier mot, la case — et c'est
`resteDuPli`, la MÊME fonction que lisent l'écran suivant et la voix.
Premier jet : la courbe du dépli rembobinée à la lettre ; mesuré, 16 % de
l'angle à 70 % du temps — la bande semblait ne pas répondre à l'appui.

**Mesuré, de l'appui à l'écran suivant** (`mesure-sceau`, sans bridage /
CPU ×4) : avant 458–476 ms / 500–604 ms, **même sous mouvement réduit** ;
après 445–455 / 507–530 ms, et **56–63 ms** sous mouvement réduit. La suite
part à 0,4 s de l'appui sans attendre la dernière trame — attendre ajoutait
50 à 70 ms par tour. Un appui ou une touche abrège le rabat. Aucun son
ajouté.

**L'écran de passage à plusieurs montre la feuille qu'on se passe** :
`FaceFermee`, une tranche par case scellée, et sur la face « 3 FRAGMENTS
SOUS LE PLI » — jamais un mot de ce qui est dessous. Le libellé reste
« Passe le téléphone à » : c'est le geste réel.

**L'appui qui abrège ne traverse pas l'écran de passage** — trouvé par le
contradicteur, au doigt seulement. On abrégeait sur `pointerdown` : l'écran
changeait entre le toucher et le relâcher, et le clic que le navigateur
synthétise après `touchend` tombait sur « C'EST À MOI → », déjà sous le
doigt. La main qui venait d'écrire ouvrait la case de la suivante — trois
fois sur trois, à 0, 100 et 250 ms. À la souris rien ne se voyait : la cible
d'un clic y est l'ancêtre commun du presser et du relâcher. On abrège donc
sur le CLIC, consommé en capture ; et un doigt posé pendant le rabat arme un
avaleur du clic suivant qui survit au composant, parce que l'horloge de
0,4 s peut passer la main pendant que le doigt est encore posé (posé à
330 ms, relâché à 480 : traversé sans l'avaleur). `rabat.spec.ts` le
mesure au toucher par CDP, le doigt tenu 80 ms — `touchscreen.tap` relâche
dans la même trame et ne voit rien.

**Et « C'EST À MOI → » ne se presse pas avant de paraître**
(`APPARITION_PASSAGE`, 0,7 s). Il était pressable dès le montage, à opacité
nulle : un doigt posé juste APRÈS l'horloge — plus de rabat pour l'avaler —
ouvrait encore la case de la main suivante, trois fois sur trois. Sans prise
tant qu'il n'est pas paru, le toucher tombe sur la page. C'est aussi ce qui
rendait les tests au doigt instables sous charge : leur doigt arrivait tard.

**Pas fait, et c'est délibéré** : la voix IA écrit toujours derrière ses
trois points ; le salon et le poème du jour n'ont pas encore leur rabat, ni
le salon son feuillet en cours. Les pièces sont prêtes ; ce lot s'en tenait
au cadavre écrit local. Le salon revient au groupe « en ligne » (l'écran de
tour en ligne), le poème du jour à la voie qui tient `PoemeDuJour.tsx`.

## La fin de partie — le poème parle d'abord — 2 octobre

**Les délais couraient depuis le montage**, donc sous le rideau
d'assemblage. Mesuré sur un atelier de onze vers : « SCELLER AU RECUEIL »
plein à 1,5 s, le rideau levé à 5,5 s, le dernier mot à 15,8 s — et le
titre du rideau qui traversait la carte pendant 400 ms. Au premier
lancement, le guide « La révélation » montait au même instant que l'encre.

Trois instants désormais, dans cet ordre : **le rideau SORTI**
(`onExitComplete`, un filet de 900 ms), **le dernier mot posé** (`onFini`
de `PoemeDevoile`, enfin branché), **le guide** 600 ms plus tard. Tout ce
qui suit le poème est ABSENT du document jusque-là, et non transparent :
un bouton invisible se presse quand même. Après : actions à 16,6 s, guide à
17,0 s, aucun croisement. Même ordre à `FinOnline`, côté écrit.

**Corrigé au passage, et c'était cassé depuis le dévoilement** : un appui
EN COURS de séquence ne posait rien. Les mots lancés recevaient une
transition nulle et se figeaient à mi-masque — « il reste du givre sur la
v » — et les volets suivants restaient couchés. Seul l'appui avant le
premier mot marchait, et c'est le seul que la mesure faisait. Le feuillet
se remonte désormais d'un coup (une clé). Une touche du clavier abrège
aussi. Et au doigt, `onFini` attend que le clic synthétisé soit passé :
sinon l'appui qui abrège, sous la carte, pressait « SCELLER » apparu entre
le toucher et le relâcher — le piège du rabat. Le minuteur de fin ne
repart plus de zéro quand la correction d'accord arrive en cours d'encre.
Et l'écoute se retire quand le poème s'est posé seul : elle survivait à la
séquence, si bien que le premier appui sur COUTURES « abrégeait » un poème
déjà écrit et remontait le feuillet entier sous le doigt.

**Le guide propose de rejouer** (`useTutoriel`, sept étapes au lieu de
neuf). Les visites de l'IMAGE, du PARTAGE et du RECUEIL sont remplacées par
un panneau, « La suite », et deux gestes : ENCORE UNE, et À PLUSIEURS, SUR
CE TÉLÉPHONE — `/config?mains=2`, deux mains et aucune voix
(`tableAPlusieurs`), donc une table que le mur n'arrête jamais. Les mains
d'une soirée précédente gardent leur siège, donc leur prénom ; ses voix,
elles, partent — le premier jet les gardait, et « aucune voix » ne valait
plus que pour la table par défaut. Le lien
discret mène au recueil et à la publication ; choisir de rejouer reprend le
guide au recueil, si bien que le rendez-vous du poème du jour n'est pas
perdu.

**La composition** (`lib/composition.ts`). Lettrine droite — elle héritait
de l'italique, et un « L » de Bodoni penché se lisait « / e vernis ».
Retrait des débords : la suite d'un vers rentre de 1,2 em, la lettrine
flotte dans le retrait (le flottant est un conteneur au corps du vers :
1,2 em au corps de la lettrine reculait trois fois trop). Le corps baisse
d'un cran au-delà de 28 signes et à l'Atelier — le poème d'atelier de
l'audit tient en dix-huit lignes au lieu de vingt et une, et chaque vers se
voit commencer. La surface de la carte est `${encre}09`, comme le feuillet
plié : le voile crème fixe grisait minuit et argile.

Le vers qui porte la lettrine la **contient** (`flow-root`). Au recueil,
où elle fait deux lignes de haut pour un corps de 17 px, elle débordait sur
le vers suivant, que son retrait négatif faisait partir à mi-chemin du
flottant — « cave où dorment… » quinze points à droite des autres.
La lettrine en deux lignes de haut à la fin de partie, convention des
revues, n'est PAS faite : un premier vers d'une ligne — le cas des phrases
pliées par main — laisserait un blanc sous lui.

**Les coutures se posent sur le poème** (`lignesDuFeuillet`, `lib/plis.ts`).
La forme du poème du jour : sous chaque vers, le rang et la main en petites
capitales (par le style, pas par le texte : le lecteur d'écran lit un nom),
et ◇ dans la marge pour garder le vers (`BoutonRecolte glyphe`). La liste
qui recopiait onze vers sous la carte est retirée, à la fin de partie, au
recueil et au salon ; « X — toi » aussi, une fonction de structure brute.
À plusieurs, « QUI ? » se pose sous le vers, toujours dans l'ordre.
`aria-controls` désigne la carte. Au recueil, ouvrir les coutures déplie la
phrase en ses bandes ; fermées, elle reste d'un seul tenant. Un poème sans
titre s'y nomme par son incipit, et « TOUCHER POUR NOMMER ».

**À l'oreille.** Chaque vers dessiné est caché au lecteur d'écran et doublé
d'une copie entière (`.sr-only`) : « Je marche » et non « J… e marche », et
plus de mots à opacité nulle sur lesquels VoiceOver pouvait s'arrêter. Le
titre est un `h1` qui reçoit le focus au lever du rideau ; la carte est un
article nommé « Le poème ». **Conséquence pour les mesures** : un vers a
DEUX nœuds texte pendant le dépli — `getByText(…).last()` est le dessin,
et un compte d'occurrences retire d'abord les `.sr-only`.

Le poème du jour hérite du doublage et du retrait ; son titre, « — LE
POÈME ACHEVÉ — », est un `h2` qui reçoit le focus quand on déplie : le
bouton « Déplier » disparaissait sous le doigt et le focus tombait sur BODY.

**Pas fait** : les titres d'affiche des autres écrans (préparatifs,
réglages…) ne sont pas encore des `h1`/`h2` — hors des fichiers de ce
groupe. Et le comportement de VoiceOver sur la copie `.sr-only` pendant le
dépli reste à écouter sur un iPhone.

## Le registre des voix — 1ᵉʳ octobre

Les voix n'avaient ni visage ni mémoire : un nom en italique dans les
coutures, puis plus rien. Aucune page ne les recensait, `/voix` retombait
sur l'accueil, et l'on ne pouvait pas retrouver celle qui avait écrit le
vers qu'on aimait.

**`/voix` — l'index des contributeurs, à la manière d'une revue.** Les
quarante-six places sont imprimées, numérotées dans l'ordre fixe de
`VOICE_IDS` (« N° 03 ») ; celles qu'on n'a pas rencontrées restent en
blanc, une cote et un filet, sans nom. Une voix rencontrée porte sa
lettrine — sa capitale en Bodoni, à l'accent, à côté du nom entier —, son
épigraphe et le nombre de séances. **Ce n'est pas une collection** : aucun
« sur 46 », aucune rareté, aucun badge. **`/voix/:id`** — la fiche : la
date de la première séance, et ce qu'elle a écrit dans tes poèmes, chaque
ligne menant au poème, coutures ouvertes.

- **Tout est relu du recueil local** (`lib/registreVoix.ts`, sans Dexie) :
  rien ne part au serveur, rien n'est écrit. Une voix ne reçoit que ce
  qu'elle a ÉCRIT — à l'Atelier sa case, posée dans son vers à l'accent ;
  la réserve n'est à personne.
- **La même voix sous trois écritures.** Le cadavre écrit, le salon et le
  poème du jour gardent l'IDENTIFIANT (« meteorologue »), l'Atelier le NOM
  affiché, dans la langue de la séance. `idDeVoix` les réunit, casse et
  apostrophe ignorées.
- **Les épigraphes** (`data/epigraphes.ts`) sont écrites à la main : un
  métier, un lieu, un objet. Elles ne paraphrasent JAMAIS l'enjeu, qui est
  le non-dit de la voix — `epigraphes.test.ts` le vérifie mot à mot contre
  `api/_voices.ts`. Les personas ne sont pas touchées.
- **L'entrée** vit dans la bibliothèque sous celle du carnet, et comme elle
  n'apparaît que si une voix a écrit dans un poème du recueil.
- **Les coutures du recueil** (`PoemeDetail`, `LienVoix`) font de chaque nom
  de voix un lien vers sa fiche. Pas en fin de partie : c'est encore le
  moment du dévoilement.
- **Pas de choix de voix à la table.** Le tirage et la fenêtre de vingt
  parties restent la règle, l'anonymat de l'Atelier jusqu'au dernier vers
  aussi.

**Corrigé au passage :** les coutures du cadavre écrit annonçaient
« voix · meteorologue » — l'identifiant nu, sans article ni accent — et la
fin d'un salon « via chimiste ». `nomAffiche` rend le nom, **dans la langue
courante** : en anglais, les coutures d'un Atelier joué en français disaient
« Le météorologue » et la fiche voisine « The meteorologist ». Un nom déjà
écrit dans la bonne langue garde sa graphie.

**Le contradicteur, et ce qu'il a mesuré au doigt.**
- **Deux noms empilés se volaient leurs appuis.** La zone de 44 px venait
  du `::after` global, centré sur un nom haut de 17 px : à 24 px d'écart,
  la zone du nom suivant couvrait la moitié basse du précédent — 28 % de
  « Le météorologue » ouvrait la fiche du graveur. `LienVoix` porte
  désormais ses 44 px dans sa propre boîte (bloc en ligne, douze pixels
  de marge intérieure, sans coupure), et les lignes de `MainsDuVers`
  prennent la hauteur d'une cible. **Mesurer la TAILLE des zones ne
  suffisait pas** : `registre-voix.spec.ts` balaie maintenant chaque nom
  par `elementFromPoint` et exige que chaque point mène à ce nom-là.
- La fiche soulignait la PREMIÈRE occurrence du texte de la voix — sur
  « le le le », le mot d'une autre main. Le registre calcule `debut` en
  suivant l'ordre des mains ; une case introuvable n'est pas soulignée.
- `/voix/%25` déchirait le carnet : le paramètre était décodé deux fois.
- La dernière place du registre s'écrivait sous « rêvé à … » : une marge
  basse de 48 px sert de pied de page.

## La galerie, une revue — 1ᵉʳ octobre

La vitrine publique se lisait comme un fil de réseau social. Relevé avant :
un titre de repli fait des cases collées par « · » et coupé à 48 signes
(« le vernis · craquelé · avale · une lampe… »), un corps à UN FRAGMENT PAR
LIGNE — le défaut que le lot 11 avait corrigé au recueil, resté entier
ici —, des boîtes à filet avec un « + », des réactions 🌙 et un œil 👁 qui
sortent en pictogrammes jaunes sur iOS, et des dessins en vignettes de
120 px dans un cadre blanc. Les coutures étaient dans la publication et ne
s'affichaient nulle part.

- **Un sommaire** (`components/EntreeGalerie.tsx`). Le titre, ou faute de
  titre l'incipit ENTIER, en Playfair italique ; la signature en petites
  capitales, « — MIREILLE · 29 SEPTEMBRE » ; un filet fin. Toucher le titre
  ouvre le poème recousu par `reconstruirePoeme`, débords en retrait. Un
  poème d'une seule ligne n'est pas écrit deux fois.
- **Les coutures, lues par un inconnu** (`attributionPubliee`). Au recueil
  une case humaine dit « toi » ; en galerie « toi » désignerait le LECTEUR.
  La main qui publie reprend donc son nom, les voix et les mains de salon
  se disent comme au recueil. Une case sans auteur (les anciennes
  publications de salon) dit « une main » : l'attribuer serait inventer.
- **Des signes, pas des emoji.** ☾ ✦ ❀ ⁂, chacun avec son mot en petites
  capitales ; la légende d'en tête est retirée. **Les clés en base ne
  changent pas** — « 🌙 » reste la valeur écrite, seul l'imprimé change, et
  les réactions passées restent comptées. « 🜔 » n'est dessiné par aucune
  des trois familles : le repli système en faisait « ⊖ », un signe moins.
  Les vues deviennent « 14 LECTURES », et zéro se tait.
- **Les dessins en planche** : deux colonnes à hauteur entière, légendées
  « PL. III — MIREILLE ». Ouverte, la planche **ne bouge pas** : ses
  détails s'ouvrent sous la rangée (voir plus bas).
- **La semaine des lecteurs** : trois poèmes retenus par les réactions des
  sept derniers jours, en tête, sans afficher de compte — un classement
  chiffré ferait un palmarès. Une panne n'affiche rien.
- **Les poèmes du jour**, second titre du sommaire, ajouté après coup —
  le premier passage s'était arrêté à la semaine. Les trois derniers
  numéros scellés, dans la langue active : leur amorce en italique et leur
  date, ni vers ni mains comptés. Chacun mène à `/poeme-du-jour?jour=…`,
  qui ouvre CE jour plié, comme l'almanach ; un jour inconnu retombe sur le
  dernier. Avant, la galerie ne menait qu'à la journée en cours, et les
  seuls poèmes du jeu écrits par une foule n'y figuraient nulle part.
- **`/u/Anonyme` n'existe plus** : la page cherchait par `ilike` et
  rassemblait tous ceux qui avaient publié sans compte. Le pseudo est
  échappé (`motifExact`) : « M_reille » ouvrait la page de Mireille.
- ⚑ et ⊘ restent dans l'état déplié ; le filtre de langue ne bouge pas. La
  recherche lit aussi le poème — chercher « baleine » ne trouvait pas « la
  baleine infirme », faute de titre.

### Le feuillet sait qu'il a été publié

La cause était plus basse que « réactions invisibles » : `publierPoeme` ne
rendait rien, `PoemeDetail` remettait `published` à faux au bout de deux
secondes, et le même poème pouvait partir trois fois en galerie.

- `publierPoeme` / `publierDessin` rendent un `LienPublication` (`id`,
  `date`), rangé dans le feuillet Dexie (`marquerPublie`). Le bouton cède la
  place à « ✓ PUBLIÉ EN GALERIE LE 22 SEPTEMBRE » et à ce que la publication
  a reçu (`MentionPublication`). Une publication que la base n'a plus —
  retirée par son auteur ou par la modération — détache le feuillet, et le
  bouton revient.
- **Le recueil** porte « ☾ 3 · 12 LECTURES » sous chaque carte publiée, et
  une ligne **LE COURRIER** dit ce qui est NOUVEAU depuis le dernier
  passage (relevé local `courrier-releve`). « depuis ton dernier passage »
  seulement s'il y a eu un passage relevé. Deux requêtes, quel que soit le
  nombre de feuillets.
- **Le Profil** liste ses publications — par `author_id`, un pseudo se
  change — et mène enfin à sa propre page `/u/…`.
- Rouvrir sa propre publication ne compte plus une lecture : c'est
  exactement le chiffre qu'on montre désormais à l'auteur.
- **Le salon publie ses coutures** : les cases partaient réduites à leur
  texte, un poème à quatre mains paraissait écrit par qui l'avait publié. Il
  part tel que le recueil le garde (`poemeDuSalon`), noms de plume compris,
  dans la langue de la table. Le dessin publié porte enfin `author_id` : son
  auteur ne pouvait pas le retirer.

**Trois silences, comme le solde de l'encrier** : registre muet, aucun
identifiant rendu, rien reçu — on ne montre jamais un chiffre qu'on n'a pas
lu. **Aucune migration** : `views_count`, `gallery_reactions` et la
lecture publique de `gallery` existent depuis le 27 mai.
`galerie.test.ts` et `e2e/galerie.spec.ts` le tiennent.

### Ce que la relecture a trouvé

- **Le nom volait le bas du titre.** La zone d'appui de 44 px, centrée sur
  une signature posée à 4 px sous le titre, remontait de treize pixels sur
  lui et l'emportait — elle vient après dans le document. Mesuré à 390 :
  toucher le bas de l'incipit ouvrait `/u/Mireille`, quatre entrées sur
  cinq. `a.lien-signature::after` s'étend vers le BAS seulement ; le poème
  ouvert et les détails de planche, positionnés, passent au-dessus d'elle.
- **La planche se réordonnait sous le doigt.** Pleine largeur à
  l'ouverture et `row dense` : toucher PL. II la faisait quitter sa case,
  PL. III y remontait, et le dessin revenait dessous à 860 px de haut.
  `Planches` insère les détails APRÈS la rangée, sans `dense` ;
  l'agrandissement passe par la visionneuse.
- **La semaine des lecteurs ne compte que ce qui compte** : les quatre
  réactions du jeu, une fois par lecteur et par publication. L'insertion
  est ouverte et `emoji` est un texte libre — cent lignes inventées
  hissaient un poème en tête. Cela borne la fraude sans l'empêcher (voir
  hors du code). Une publication supprimée quitte aussi ce sommaire.
- **`*` est un joker chez PostgREST** dans `ilike`, et aucun échappement
  ne l'en empêche : `/u/M*` rassemblait les M. Il devient `_`, et la page
  relit chaque ligne par `memePseudo`.
- **La fin d'un salon relit son feuillet.** `publishedGallery` repartait de
  faux à chaque montage : recharger rendait « ✦ GALERIE », et le poème
  repartait. Le dessin a désormais un feuillet par salon
  (`idDessinSalon`) ; publié, il entre au recueil avec son lien, comme le
  poème du salon y entre sans geste.

## Le partage — une porte, et une affiche qui tient — 1ᵉʳ octobre

Le partage est le seul objet du jeu vu HORS du jeu, et il ne menait nulle
part. Mesuré en générant pour de vrai l'affiche et la vidéo dans Chromium :
la vidéo calculait l'invitation et ne la dessinait jamais ; la feuille de
partage ne recevait qu'un fichier et un titre — sur une messagerie, rien sur
quoi appuyer ; l'invitation, « Ajoute ta main au cadavre. », était en dur en
français et sortait telle quelle sur l'affiche anglaise ; et un lien collé
dans une conversation s'affichait en adresse nue.

- **L'invitation mène au poème du jour** — « Ajoute ta main au poème du
  jour. » / « Add your hand to today's poem. » : le seul lieu où un inconnu
  peut ajouter sa main le jour même, sans compte ni salon. Elle se pose dans
  la dernière seconde et demie de la vidéo, une fois le dernier vers écrit :
  la miniature reste au poème.
- **La feuille emporte un texte** (`texteAccompagnant`) : l'invitation et
  `lienPublic('/poeme-du-jour')`. Sans feuille de partage, le presse-papiers
  reçoit le poème PUIS l'invitation et le lien. `partagerStory` passe
  directement par `emporterFichier` : `partagerImage` aurait récrit le
  presse-papiers derrière `usePartage`.
- **L'adresse imprimée vient de `PROD_API`**, et non plus d'une seconde
  copie du domaine dans `partager.ts`. Les balises de `index.html`, qui ne
  peuvent pas l'importer, sont tenues d'accord avec elle par un test.
- **L'aperçu du lien** : `og:*` et `twitter:*` en dur dans `index.html` —
  les robots ne lisent pas le JavaScript —, image ABSOLUE,
  `public/og-image.png` en 1 200 × 630 : l'Œil cousu et le nom, sur noir pur,
  centrés, parce que WhatsApp recadre au carré. Écartée du précache.
  **Pas d'`og:url`**, et c'est voulu : toutes les routes servent ce même
  fichier, et Facebook ou LinkedIn prennent `og:url` pour l'adresse de la
  carte — un lien `/salon/KX7Q` s'y regroupait sous la racine, code perdu.
  Sans lui, le robot garde l'adresse qu'il a chargée. La description reste
  en français : un HTML statique n'a qu'une langue.
- **L'écran d'entrée annonce la destination** (`destinationEntree`). Arrivé
  par `/poeme-du-jour`, `/salon/KX7Q` ou `/online?salon=KX7Q`, le rideau dit
  « LE POÈME DU JOUR » ou « SALON KX7Q » au lieu de « TOUCHER POUR ENTRER »,
  et se lève en 3 s au lieu de 4,2. On ne le saute pas : c'est la première
  seconde d'un nouveau venu, et elle porte l'identité.

**L'affiche se recompose sur une grille** (`lib/affiche.ts`). Avant : le
poème illustré posé dans 520–820, l'image SOUS lui jusqu'à 1860 — un poème
de trois vers entrait dans le passe-partout, la marque s'imprimait sur
l'illustration, l'invitation (1888) sur l'adresse (1882), toutes deux sur le
filet du cadre. Et l'en-tête à 192, la marque dans 1770–1882 : exactement ce
qu'une story recouvre, barre de progression en haut, champ de réponse en
bas, environ 250 px de chaque côté.

- **Tout ce qui se lit tient dans 250–1670.** Le cadre reste au bord : c'est
  un ornement. En-tête, invitation et marque à des ordonnées fixes (`Y`),
  les mêmes pour l'affiche et la vidéo.
- **Le poème illustré est une planche et sa légende** : l'image d'abord, le
  poème dessous, et l'image a la PRIORITÉ. Premier jet : le poème se
  mesurait d'abord et l'image prenait le reste, au plancher de 460 px —
  titre, trois vers et une 3:4 sortaient en 418 × 557, un timbre, 36 % de
  la surface d'avant la grille. Le contradicteur l'a vu sur les affiches
  régénérées. Désormais l'image vise 760 px (`IMAGE_CIBLE`) et ne descend
  jamais sous 620 (`IMAGE_MIN`) ; le poème prend le plus grand corps qui la
  laisse à sa cible (46, 40), sinon 34, et se coupe sur « […] » plutôt que
  de la rogner. Le titre de la planche perd son filet — le passe-partout,
  juste dessous, sépare déjà — et la planche remonte de 16 px vers
  l'en-tête. Mesuré : titre et trois vers **518 × 691** (1,5 fois la
  surface du premier jet) ; trois vers sans titre 591 × 788 ; un vers seul
  673 × 897. La contrepartie est assumée : un long poème illustré montre
  trois à cinq vers avant « […] », deux sous un titre de deux lignes. La
  lettrine cède sa place à l'image — voir plus bas.
- **Le contenu se pose au tiers optique**, pas au centre : un vers seul ne
  flotte plus au milieu de 700 px de papier.
- **Le filet de pli passe dans le blanc** entre deux lignes. Il était posé à
  une demi-interligne sous la ligne de base, donc dans les hampes de la
  ligne suivante — il barrait le « p » de « paupière », sur l'affiche comme
  dans la vidéo.
- Le libellé « — LECTURE — » de l'affiche d'un dessin restait en français ;
  la vidéo le traduisait déjà.
- **L'invitation se lit sur une image sombre.** Son accent était ramené à
  4,5:1 sur la couleur du VOILE, puis fondu à 80 % ; or à sa hauteur le voile
  n'est qu'à moitié opaque et l'image passe à travers : mesuré 3,0:1 sur la
  dernière image de la vidéo, la ligne la plus terne pour la phrase qu'on
  veut faire lire. En surimpression elle est tracée pleine, et son accent se
  règle sur la bande réellement peinte dessous (`accentSurImage`, lue une
  fois, au neuvième décile) : 4,6:1 au même relevé.
- **La lettrine garde son blanc** (`LETTRINE_ECART = 60`). La grille pose
  un vers à la hauteur de ses hampes, l'ancienne mise en page une
  interligne plus bas : au premier passage, 23 px seulement séparaient le
  pied du « L » de « la cire », qui semblait posé dessus. Vu sur l'affiche
  générée, pas déduit.

`affiche.test.ts` balaie huit poèmes × trois titres × cinq images (aucune
boîte ne se recouvre, toutes dans la zone sûre), la vidéo et sa
surimpression comme l'affiche. `partage-affiche.spec.ts` relève chaque
`fillText` réellement tracé, avec sa boîte d'encre, et chaque image posée —
pour l'affiche, et pour la DERNIÈRE image de la vidéo. Ses six mesures
échouent sur l'ancien code. `apercuLien.test.ts` lit `index.html`.

**Décision d'identité, prudente et réversible** : sur une affiche illustrée,
plus de lettrine — sous une planche, une capitale de 240 px ferait un second
titre et coûterait 200 px d'image. Sans illustration elle reste. Ni de filet
sous le titre de la planche. Les 800 px demandés AVEC un titre ne tiennent
pas dans la zone sûre : 1 032 px de contenu, dont le titre en prend 120, le
passe-partout 56, l'écart 44 et trois vers 137. L'alternative serait de
donner l'en-tête à la planche — monter l'image à 300 et passer le
« N° 098 · MMXXVI » dessous, comme le numéro d'une planche de livre :
environ 730 px au lieu de 691, pour déplacer la seule ligne commune à
toutes les affiches. Non faite. Le domaine
`-beta.vercel.app` reste aussi : il n'y en a pas d'autre, mais le jour où il
change, c'est `PROD_API` et les balises Open Graph.

**Non mesuré** : sur iOS, une feuille de partage qui reçoit un fichier ET un
texte peut proposer moins de destinations (« Enregistrer la vidéo »). C'est
l'appareil qui le dira.

## Le carnet compose — 2 octobre

Le carnet portait l'ambition du recueil — « trois cents vers récoltés puis
assemblés à la main » — et ne l'outillait pas. Deux flèches d'un rang :
remonter le 280ᵉ vers en tête coûtait 279 appuis. Une seule sortie, un
`.txt` : le vers assemblé ne devenait ni feuillet, ni affiche, ni
publication. Relevé avant : aucun chemin du carnet vers le recueil.

- **« COMPOSER »** (`Recolte.tsx`, cerné et non plein) ouvre un second
  régime. On touche les vers **dans l'ordre du poème** : l'ordre du toucher
  fait l'ordre du feuillet, le rang s'écrit dans la marge. Le vers du fond
  du carnet touché en premier ouvre le poème, sans un déplacement. La barre
  ANNULER / RELIRE est fixe — sur trois cents vers, elle doit rester sous
  le pouce.
- **Deux temps, pas un.** La relecture montre le feuillet d'un seul tenant,
  avec sous chaque vers la couture qu'il portera ; ↑ ↓ pour corriger
  l'ordre, ÔTER pour l'écarter. Un feuillet compte **deux vers au moins**
  (`PLANCHER_FEUILLET`) : un seul n'est que ce vers.
- **« RELIER EN FEUILLET »** (`relierEnFeuillet`, `lib/reliure.ts`)
  crée un **vers libre** du recueil, `origine: 'carnet'`. Il hérite de tout :
  dépli, affiche, illustration, galerie. La carte et l'en-tête disent
  **« RECUEILLI PAR TOI »** à la place de la structure.
- **Les coutures sont les provenances** : la date et le titre du poème
  d'origine à la place de la fonction, la signature gardée avec le vers à
  la place de l'auteur (`Case.signature`). `attributionEnMorceaux` la
  recoupe aux « · » : les noms de voix redeviennent des liens, mais
  seulement si TOUS en sont — un pseudo peut contenir le séparateur.
- **Relier copie.** Le carnet n'est pas touché ; un vers sert à deux
  feuillets, et deux reliures font deux poèmes.
- **Le carnet garde l'auteur** (`VersRecolte.auteur`), parce que le `.txt`
  du recueil appose la mention de l'IA d'après lui. Pour les vers gardés
  avant, `auteurDuVers` le retrouve dans le poème d'origine, puis par le
  compte de voix de l'Atelier ; faute de tout, seul un vers signé « toi »
  passe pour humain. Dans le doute la mention est due.
- **◇ GARDER au poème du jour**, dans la ligne des coutures, en petites
  capitales sans cadre (`BoutonRecolte compact`). Le carnet ne récoltait que
  ses propres coutures, alors que les vers des AUTRES font les meilleurs
  assemblages — et un visiteur qui n'a rien écrit n'emporte pas le poème.
  Le bouton arrête son clic : sans cela, toucher ◇ touchait aussi la
  feuille, qui démontait les coutures — et le bouton avec.

### La reprise — ce que la relecture contradictoire a trouvé

- **« toi » imprimé à chaque visiteur.** Un feuillet relié publié en galerie
  disait « 14 SEPTEMBRE 2026 — toi » à qui le lisait : la branche de la
  signature, posée en tête d'`attributionEnMorceaux`, court-circuitait
  `attributionPubliee`, qui remplace « toi » par le nom de celui qui publie.
  Mesuré : `{ texte: 'toi' }` pour un vers signé « toi », « toi et 3 voix »
  pour un vers d'Atelier.
- **La couture figée dans la langue de la reliure.** `fonction` portait la
  date déjà écrite en français, la signature « toi » ou « voix 2 ». La case
  garde désormais `provenance` en DONNÉES (date, titre), composée à
  l'affichage par `fonctionDeCase` ; la tête de signature se relit
  (`attributionSignee`) et se récrit dans la langue courante — `moi`, quand
  il est donné, prend la place de « toi ». Seuls les titres que l'app donne
  elle-même (« Poème du jour ») se traduisent ; un pseudo ne se traduit
  jamais.
- **◇ GARDER en galerie**, sous chaque ligne des coutures, forme compacte.
  Le bouton ne touche pas la planche : `CouturesPubliees` rendait déjà une
  ligne par vers. La signature gardée est celle que la ligne imprime — le
  nom de l'auteur, jamais « toi ».
- **Un feuillet relié ne propose plus de garder ses vers** : ils sont au
  carnet par construction. « ◆ GARDÉ » partout invitait à les retirer, et
  le second appui les réécrivait sous la date du feuillet, sans titre.
- **« EN TÊTE »** à la relecture, à côté de ↑ ↓ : sur trente vers, remonter
  le dernier coûtait vingt-neuf appuis. Une reliure ratée le dit
  maintenant, au lieu de rallumer le bouton en silence.
- **Le parcours du poème du jour gardait l'ajout du bouton, pas la
  non-propagation** : la sortie animée des coutures dure 0,2 s, et
  l'assertion passait pendant. Il attend désormais au-delà, et lit
  `aria-pressed` de « ⟡ COUTURES ».

### La fin du chantier — 3 octobre

- **« EN TÊTE » dans le carnet lui-même.** On l'avait laissé aux flèches
  d'un cran, au motif que composer passe par le toucher. Mais l'ordre du
  carnet est celui que COPIER et FICHIER emportent : le 280ᵉ vers y coûtait
  encore 279 appuis. `mettreEnTeteDeLaRecolte` lui donne un rang sous le
  plus petit — une seule écriture, comme les flèches, les autres ne bougent
  pas. La ligne passe à la ligne (`flex-wrap`) : à 320 points, cinq gestes
  n'y tiennent plus, LE POÈME descend plutôt que de sortir de l'écran.
- **◇ GARDER au salon** (`FinOnline`, coutures de l'écrit). Le constat
  nommait trois lieux où les vers des autres se lisent ; le salon était le
  dernier sans bouton — il fallait sortir au recueil pour garder un vers lu
  à table. La signature est celle du **feuillet que le recueil garde** du
  salon (`attribution` de sa case) : un vers gardé à table et le même gardé
  au recueil portent la même couture. Le bouton n'est posé qu'une fois ce
  feuillet relu — le lien vers le poème doit mener quelque part.

`composition.test.ts` (24 mesures, dont la reliure sous Dexie, la galerie,
l'autre langue et l'ordre du carnet) et quatre parcours (`carnet.spec.ts`,
`galerie.spec.ts`, `poeme-du-jour.spec.ts`, `salon-recolte.spec.ts`)
échouent sur l'ancien code. Le dernier bouchonne Supabase par un
**prédicat d'hôte** : le motif `**/supabase.co/**` des autres parcours ne
prend pas `placeholder.supabase.co` (il exige une barre avant
« supabase »), il ne bouchonnait donc rien.

## La lecture du dessin restait cachée — 7 octobre

Trouvé en tournant la vidéo promotionnelle, mesuré en temps réel : quand la
lecture surréaliste arrivait APRÈS que la révélation eut affiché « LA
LECTURE SE FAIT » — le cas ordinaire, le modèle met plusieurs secondes —,
elle ne s'affichait jamais. La sortie de l'attente héritait de sa pulsation
(`repeat: Infinity`) ; sous `AnimatePresence mode="wait"`, une sortie qui ne
finit pas retient l'entrée suivante. Le joueur restait devant l'attente
jusqu'à toucher l'écran. La sortie a maintenant sa propre durée
(`RevealDessin`). `e2e/lecture-dessin.spec.ts` échoue sur l'ancien code.

**Et elle était tronquée.** Quatre lignes au plus (`WebkitLineClamp`) : la
vraie lecture d'un dessin à trois vers, au format d'un téléphone, s'arrêtait
sur « qu'ils… ». Elle s'affiche désormais entière ; au-delà de 110 signes le
corps baisse d'un cran, et la zone défile en dernier recours plutôt que de
rogner. Le troisième parcours de `lecture-dessin.spec.ts` le mesure à
390 × 693 — en largeur de bureau, quatre lignes suffisaient et l'ancien code
passait. **Piège rencontré** : les parcours lisent `dist/` (`vite preview`) ;
sans `npm run build`, on teste l'ancienne version.

## Le studio du dessiné — 7 octobre

Les outils étaient de petites icônes plates à 42 % d'opacité, et le trait
était posé SEGMENT PAR SEGMENT : un outil translucide foncait à chaque
jointure et partout où il repassait sur lui-même — le « chapelet de perles »
vu sur le feutre bleu de la vidéo. Mesuré sur un aller-retour au feutre :
**80 niveaux d'écart** le long d'un même trait avant, **3 au plus** après.
L'auteur a demandé le niveau de Freeform ; quatre décisions prises avec lui :
réalisme habillé au jeu, une seule palette avec réglages au second toucher,
règle et formes redressées, nuancier à trois onglets.

- **Le moteur** (`lib/trait/`). Le trait en cours vit sur une COUCHE posée
  sur la feuille, redessinée entière à chaque image, puis versée d'un bloc
  au lever avec l'opacité de l'outil appliquée UNE fois (`rendu.ts`). Le
  contour d'épaisseur variable vient de `perfect-freehand` (MIT, la seule
  dépendance ajoutée). Pression réelle au stylet ; au doigt, la vitesse la
  remplace pour la plume, le crayon et l'aquarelle. Aucun `ctx.filter` :
  iOS ne le gère qu'à partir de Safari 18, l'app vise iOS 16.
- **Huit instruments** (`outils.ts`) : crayon, stylo (ligne égale), plume
  (effilée), feutre et aquarelle (qui teintent en « produit » sur papier
  clair, jamais sur l'ardoise), craie, aérographe, gomme. Le grain du
  crayon et de la craie est ANCRÉ AU PAPIER, pas au trait : repasser
  noircit les mêmes creux. Premier réglage de la craie : des taches
  séparées, on lisait un trait cassé.
- **La trousse** (`components/dessin/`). Instruments en SVG — fût d'ivoire,
  laiton, acier, la partie colorée prend la couleur de l'outil, chiffre de
  taille gravé ; l'outil choisi se soulève, son nom s'affiche un instant.
  Le SECOND toucher ouvre ses réglages : épaisseur au quart de pixel,
  opacité, aperçu tracé par le vrai moteur. Chaque instrument garde sa
  taille, son opacité et sa couleur (les deux premières survivent à la
  partie, `studio-reglages`).
- **Le nuancier** : Grille (douze teintes, de l'ombre à la lumière), Spectre,
  Curseurs RVB + code ; les huit ENCRES du jeu, les couleurs récentes, la
  pipette. Au salon, le choix du papier y reste en tête.
- **La règle** : un doigt la déplace, deux la tournent, l'angle s'affiche et
  s'aimante aux multiples de 15°. Un trait qui COMMENCE à moins de 28 px
  d'un bord le suit, décalé d'une demi-épaisseur — à côté du liseré, pas
  dessous. Ailleurs, le trait reste libre.
- **Les formes** (`redresser.ts`) : un trait tenu 0,6 s à la fin devient
  droite, ellipse, rectangle ou triangle, et l'écran le nomme. Un
  gribouillis reste un gribouillis : redresser à tort détruit un trait voulu.
- **Un seul studio pour deux pages** (`hooks/useStudio.ts`) : le dessiné
  local et le salon (`OnlineDrawingCanvas`) avaient chacun leur copie du
  moteur. `JeuDessin.tsx` passe de 1 313 à 898 lignes.

**Retouches après l'essai de l'auteur sur iPhone** : l'instrument levé
dépassait du plateau, pointe coupée par le bord — il se lève désormais DANS
le plateau, à 3 px du bord ; le plateau n'est plus un ivoire fixe mais le
papier éclairci (un plateau blanc trouait le kraft) ; « ↩ » et « ↪ »
sortaient en emoji bleus sous iOS, ils sont dessinés (`Fleche.tsx`).

**Corrigé en route** : glisser au stylet ou à la souris sélectionnait le
texte de l'écran ; le voile du nuancier, pendant sa sortie animée, avalait
le premier trait posé juste après. `e2e/studio-dessin.spec.ts` (5 parcours)
et `trait.test.ts` (17 mesures) le tiennent.

**Pas fait** : le remplissage, le zoom de précision repensé et le lissage
réglable, que l'auteur n'a pas retenus. Le studio n'a pas été essayé sur un
vrai iPhone ni avec un Apple Pencil — la pression réelle n'est vérifiée
qu'en lecture de code.

## Le lancement — ce qui relevait du code — 14 octobre

Ce que l'auteur a demandé de corriger avant de sortir : tout ce qui, dans
le code, empêchait de mettre le jeu entre des mains inconnues.

**Les images : le sang reste, seule la nudité explicite est censurée**
(`api/illustration.ts`) — la règle de l'auteur. Mesuré sur FLUX pro 1.1 :
à `safety_tolerance` 2 (le défaut) et 3, un chevalier ensanglanté et une
Vénus de Botticelli sortent NOIRS ; à 4 les deux passent. Le premier jet
avait mis 2 — il aurait censuré le sang. C'est donc 4, un cran plus strict
que le 5 d'origine, et la consigne de la description visuelle n'admet le
nu qu'en beaux-arts, jamais explicite (ni sexe, ni acte). Une image
écartée arrive noire avec `has_nsfw_concepts` : elle est rendue à son
bocal et dite (« écartée par le filtre — essaie un autre style »), au lieu
d'un carré noir décompté. Le portrait (`api/avatar.ts`) garde le filtre de
FLUX schnell, allumé par défaut, désormais écrit.

**La convenance** (`src/lib/convenance.ts`, `api/_convenance.ts`,
`cadavre_inconvenant` en base). Partout où l'on écrit pour des inconnus :
le vers du poème du jour (`refusDuVers(texte, langue)`, motif
`inconvenant`), le nom de plume (profil et chaise de salon), le fragment
d'un salon PUBLIC, et la publication en galerie (titre, cases, nom).
- Injures, haine et pornographie, pas le registre familier : « merde » et
  « cul-de-sac » passent, comme « cône », « viole », « salopette »,
  « baiser », « chatte ». Listes par langue — « bite » mord en anglais,
  « retard » est un délai en français. Un nom de plume passe les trois.
- Le texte est réduit à un squelette (accents, chiffres-lettres, points et
  soulignements pris pour des blancs), chaque mot admet ses lettres
  doublées, les mots épelés sont recollés. Mot à mot, jamais en
  sous-chaîne, sauf cinq racines sans aucun sens honnête.
- **Trouvé par l'épreuve SQL** : « xX_salope_Xx » passait — le
  soulignement était effacé et soudait les mots. C'est un séparateur.
- Trois copies, comme les règles du poème du jour : `convenance.test.ts`
  tient les listes et les verdicts d'accord, migration comprise.
- La table locale n'est pas filtrée : on y écrit entre soi.

**Le salon** (`src/lib/salonEnLigne.ts`).
- **Le signal du tour** sonnait à chaque fragment des autres tant qu'on
  n'avait pas joué — donc quand ce n'était PAS son tour — et se taisait
  quand la main revenait, l'état « soumis » étant remis à zéro une image
  trop tard. Il suit maintenant le passage de « pas mon tour » à « mon
  tour », jamais au chargement (`signalDeTour`).
- **« ✦ IA »** appelait les voix sans jeton ni partie réglée : 401 à chaque
  fois. Il règle une partie avec les voix par main et par salon au premier
  appel (`partieDuSalon`, reçu gardé d'un rechargement à l'autre) et ouvre
  le mur de l'encrier si la réserve est vide.
- **Revenir par le code** : une main de la partie y revient, même
  commencée ; seuls les inconnus sont refusés (`destinationDuCode`). Le
  salon ne s'assoit plus à une table qui n'attend plus — il changeait le
  nombre de mains en plein jeu.
- **Privé par défaut.** « Créer un salon privé » est toujours proposé ;
  la table publique ne s'ouvre que par le bouton qui le dit.
- **Retirer une main** : « ✕ » puis « RETIRER ? », pour l'hôte, tant que
  la table attend. La main est d'abord inscrite parmi les `exclus` (elle
  ne peut plus se rasseoir), puis sa chaise est levée ; elle voit « L'hôte
  t'a retiré de cette table ». Sans la migration, l'écran le dit.

`salon-lancement.spec.ts` (5 parcours) relève ce que l'écran ENVOIE : la
liste des exclus avant la chaise, `is_public: false`, le reçu présenté à
`/api/claude` égal à celui réglé, et un seul reçu pour deux appels.

**Pas fait** : `gallery_reactions` reste ouverte à tous (la clé de lecteur
n'est pas une identité : la durcir demande un compte pour réagir). L'écran
de tour en ligne n'a pas reçu le pli du jeu local.

## La Découverte, et le genre des voix — 14 octobre

**Le joueur écrit le premier et le dernier fragment, la voix celui du
milieu** (`lib/decouverte.ts`, une voix au lieu de deux). L'auteur : « l'ia
joue 2 fois tandis que le joueur une seule. Il faut faire l'inverse ». La
première partie apprenait que le jeu se joue sans soi ; le joueur encadre
maintenant la voix, et ferme le poème sans savoir ce qu'elle a mis entre
les deux. Le panneau « Une seconde voix » est retiré ; le guide retrouve
« La voix écrit en secret » puis « Le dernier fragment ».

**Le pronom s'accorde au nom, plus au mot « voix »** (`pronomsDeVoix`,
`data/voiceIds.ts`). L'écran de la voix imprimait « elle dépose son
fragment » sous « Le cartographe », et « NE PAS LA DÉRANGER ». En anglais,
« it lays down its fragment » sous un nom de personne. Désormais « il » /
« elle », « le » / « la », « his » / « her » ; la notice reste « it ».

**La parité : vingt-trois femmes, vingt-deux hommes, et la notice.** Avant,
quarante-quatre noms masculins sur quarante-six, y compris là où le
français n'en demande rien (« Le photographe », « Le somnambule ») ; une
seule femme, la collecteuse. Dix-huit noms changent, et les personas
d'`api/_voices.ts` disent le même genre (« Tu es une cartographe ») :
la météorologue, la chimiste, la détective, la médecin, la musicienne, la
cartographe, la télégraphiste, la somnambule, la traductrice, la
spéléologue, la bouchère, la photographe, la funambule, la lexicographe,
l'épistolière, la convalescente, la graveuse, la prisonnière ; et
l'archiviste, l'entomologiste, l'alchimiste, épicènes, deviennent des
femmes par la persona et le pronom. L'herboriste l'était déjà. Le partage
évite les clichés de métier dans les deux sens : la bouchère, la graveuse
d'épitaphes, la détective ; le tisserand, le jardinier, le parfumeur.
**Décision d'identité prise sans l'auteur, réversible en une ligne par
voix** (`genre` et `fr` dans `NOMS_VOIX`, la phrase « Tu es … » de la
persona).

- **Les identifiants ne changent pas** (« traducteur » nomme la
  traductrice) : le recueil les garde, le serveur les renvoie.
- **Les anciens noms restent lus** (`NOMS_ANCIENS`) : l'Atelier a gardé
  « Le météorologue » en toutes lettres dans des poèmes. Le registre
  retrouve la voix, l'affichage rend le nom d'aujourd'hui — une voix, un
  nom, sur tous les écrans.
- `voixGenre.test.ts` tient la parité (à une voix près), l'accord de la
  persona avec le nom, et les pronoms ; `e2e/decouverte.spec.ts` joue la
  Découverte entière (une seule case pour la voix) et lit les pronoms en
  français et en anglais.

**Trouvé en route, et corrigé** : au recueil, le glyphe ◇ passait à la
ligne avec les noms des coutures ; quand ils en remplissaient deux, il
tombait seul sous le dernier, et sa zone d'appui mordait le pied de
« Le souffleur de verre ». Les noms féminins, plus longs, l'ont fait
apparaître à 320 points. Le glyphe a maintenant sa colonne de 44 px.

## Le chantier EffectCraft — arrêté le 7 novembre, à faire en local

**Cahier des charges : [`docs/chantier-effectcraft.md`](docs/chantier-effectcraft.md).**
À suivre dans une session Claude Code sur l'ordinateur de l'auteur, où
EffectCraft et PhotoCraft sont connectés ; une session dans le cloud ne
les voit pas.

Décidé avec l'auteur : l'ouverture montre l'**Œil cousu**, qui prolonge
l'écran natif (927 px sur 2732, soit 33,9 %) au lieu de l'étoile ✦ ; les
attentes deviennent **la couture** — douze courtes, six longues ; le
**sceau** quand on scelle au recueil ; l'**encrier** qui se remplit après
un achat. Lecteur `lottie-web` léger (46 Ko compressés, chargé à la
demande), trois couleurs repères remplacées par celles de l'ambiance, image
fixe sous mouvement réduit, JSON ajouté au précache. Critère de fin : 34
boucles `repeat: Infinity` avant, 12 après, listées dans le document.

**Étape 1 faite le 7 novembre** : `src/lib/animation.ts`,
`src/components/Animation.tsx`, le précache, `animations.test.ts`, vérifiés
avec `essai.json` dans trois ambiances. Le détail, et ce qui est reporté à
l'étape 2, est dans le document (« Où en est le chantier »).

**La couture — posée puis retirée le 7 novembre, à la demande de l'auteur.**
Illisible (formes géométriques à 28 px, sans référence), le nœud ne se
formait pas, et elle a été intégrée avant d'être montrée. L'étoile est
revenue. **Le chantier est suspendu** au profit d'une direction artistique
d'ensemble (« le jeu doit avoir l'air conçu par un studio de jeu
mobile ») : pour tout élément visuel ou sonore, **des références, puis des
images témoins montrées à l'auteur, puis sa validation — jamais
l'intégration d'abord.** Gravures CC0 seulement (pas Gallica). Pas de
visage pour les voix ; musique en suspens ; l'auteur a déjà une vidéo de
présentation. **Proposition en cours : [`docs/direction-artistique.md`](docs/direction-artistique.md)** —
constat, références, sept chantiers par ordre d'impact, à valider un à un.

**Le décor vivant, premier élément — 7 novembre.** Sur l'ACCUEIL seulement,
le symbole « rotorelief » est devenu un vrai disque de phénakistiscope
(Vienne, v. 1830, domaine public) qui tourne d'un douzième de tour par
image, en couleurs d'origine ; sur les ambiances sombres sa lumière baisse
jusqu'à 6,5:1 au plus contre le fond (`plafondLuminosite`). Les dix-huit
dessins au trait d'avant sont SUPPRIMÉS (le même soir) : les autres pages
n'ont plus de symbole. Sept motifs au plus ; quatre sont produits — le
Phénakistiscope, la Lune et le nuage (*Un chien andalou*), le Poisson soluble
(Breton), la Clef des songes (Magritte). **Un motif par AMBIANCE, et non plus
par jour de la semaine** (l'auteur, 8 novembre : « je veux que le changement
ait lieu à chaque changement d'ambiance ») : il est tiré de la même graine
qu'elle (`motifDuTirage`, premier des six tirages qu'avait l'ancienne
pioche — les autres tirages de chaque graine n'ont pas bougé), il tient
donc la journée, et `graineSuivante` garantit qu'une ambiance neuve — le
jour qui change, ou « ✦ » / « Nouvelle ambiance » — amène un AUTRE motif ;
à quatre motifs, un tirage sur quatre retombait sur le même. Chacun lié au
surréalisme, découpé avec
le même bord de papier (`scripts/decor-motifs.mjs`), un mouvement subtil et
une réaction au toucher qui dit la référence (la carpe se dissout, le nuage
passe, la clef tourne d'un quart de tour). Les parcours choisissent le motif
par sa GRAINE (`decor-vivant.spec.ts`), et `data-motif` dit lequel est posé. Sources et droits :
`resources/gravures/SOURCES.md` — **domaine public ou CC0 seulement, jamais
Gallica, et aucune caricature d'époque** (les disques de Stampfer sont
écartés pour cela). **Règle de l'auteur : les motifs animés vivent
UNIQUEMENT sur l'accueil, et y remplaceront à terme tous les symboles
dessinés** (le rotorelief et les dix-sept autres), un par un, chacun validé
sur images témoins.

## Ce qui reste de l'audit — arrêté le 5 octobre, à la demande de l'auteur

L'audit du 30 septembre a été traité jusqu'ici ; le reste n'a PAS été
commencé, et c'est voulu : l'auteur a demandé de livrer ce qui était fait.

**Non faits (constats gardés par les contradicteurs) :**
- En ligne : l'écran de tour moins soigné que le jeu local (le reste est
  fait, voir « Le lancement »).
- Dessin : trait perlé ou haché ; le dessin ni gardé d'office ni signé par
  ses mains ; la lecture qui échoue à cinq bandes ; la lecture sans voix
  nommée.
- Le corps du texte (réglage CORPS en natif), le vocabulaire du toucher
  (`@capacitor/haptics`), les pages qui ne se tournent pas.
- Les feuillets tournants (une partie à plusieurs, ou une classe de
  vingt-cinq) ; le lexique anglais fixé ; la fiche anglaise des magasins ;
  les captures de la vitrine d'installation, qui montrent un sablier.

**Hors du code, relevés par les agents :**
- Relire les textes écrits à la main : les 46 épigraphes du registre
  (`src/data/epigraphes.ts`) et les 1 380 fragments de la réserve par voix
  (`src/data/reserveVoix.ts`).
- Galerie : `gallery_reactions` laisse n'importe qui insérer et effacer
  n'importe quelle réaction (`WITH CHECK (TRUE)`, `USING (TRUE)`). Depuis
  que l'auteur voit ses lectures et ses réactions, ces chiffres peuvent
  être gonflés ou effacés : à durcir par une migration.
- La Bodoni Moda auto-hébergée n'a pas de dessin pour le trait d'union
  ASCII ni le tiret demi-cadratin (contourné pour les prénoms par U+2010).
- Au déploiement : vérifier l'aperçu des liens partagés (Facebook Sharing
  Debugger, WhatsApp, iMessage). Le jour du domaine définitif, changer
  `PROD_API` et les images Open Graph d'`index.html`.

## Le contrôle du 31 décembre

Le jeu relu écran par écran, comme un joueur. Ce qui gênait, et ce qui a
changé (mis en ligne à la demande de l'auteur, pour qu'il contrôle) :

- **On n'arrivait pas à lire.** Onze pixels, en capitales espacées, presque
  partout. Les libellés sont en minuscules et plus grands (`lib/typo.ts`),
  l'en-tête est le même sur toutes les pages (`Interface.tsx`, `EnTete`).
- **Le tour de jeu** (`Jeu.tsx`) : la marche de la partie en haut (actes et
  plis), la consigne lisible, un seul bouton en bas. Les écrans « passe le
  téléphone » et « la voix écrit » montrent la feuille pliée ; deux textes
  s'y chevauchaient.
- **La coupure de réseau** s'annonce dans la page (`BandeauReseau.tsx`), et
  seulement après une seconde et demie : la pastille orange clignotait au
  moindre raté.
- **L'ouverture** dure 2,6 s au lieu de 4,2.
- **Le premier chargement** passe de 7 190 à 3 520 Kio mis en réserve : les
  icônes géantes et les têtes de gravures y étaient embarquées.
- **Le registre des voix** : les places en blanc tiennent en une planche.

Le piège de cette passe : `role: tr('SUJET', …)` dans `JeuAtelier.tsx` n'est
pas un libellé, c'est la CLÉ dont `lib/formes.ts` tire la famille du vers.
Passées en minuscules, l'Atelier ne reconnaissait plus aucune forme (vers
inachevés à zéro). Les tests l'ont vu ; les capitales y restent.

## L'affiche, dans tout le jeu — 31 décembre

« La nouvelle d.a me plaît. Refais le jeu dans ce style. » Les huit maquettes
(`scripts/temoins/affiches/`) étaient la règle ; tous les écrans la suivent.

### Le système

- **Un papier, une encre** (`src/reve/papiers.ts`). Sept papiers, trois de
  nuit. Il n'y a plus de seconde couleur : ce qui compte est plus grand, ou
  imprimé en négatif. Les couleurs des rubriques, les quatre pavés et les
  nuances (`lib/nuances.ts`) sont supprimés.
- **Les cahiers** : le papier change quand on change d'endroit (passage,
  voix, recueil, galerie), sans jamais passer du jour à la nuit.
- **Trois lettres** (`scripts/polices.py`) : Bodoni Moda pour les titres,
  Bodoni Texte pour les phrases, League Gothic pour ce qu'on touche. Raleway
  et Playfair ne sont plus embarquées. Le trait d'union et les tirets
  manquants de la Bodoni sont ajoutés aux fontes.
- **Les titres sont mesurés** (`lib/titre.ts`) : le plus grand corps où le
  plus long mot tient. Le poème aussi (`lib/affichePoeme.ts`) : une lettre
  différente par morceau, comme les poèmes Dada.
- **Le cadavre gravé** (`src/reve/morceaux.ts`, `CadavreGrave.tsx`) : trois
  têtes, deux corps, deux paires de jambes. Un poème a le sien, le même au
  recueil, sur l'affiche et dans la vidéo. À l'accueil, toucher un morceau en
  met un autre. Sources et licences : `resources/gravures/SOURCES.md`,
  découpe : `scripts/gravures.py`.
- **Les pièces communes** : `Interface.tsx` (`EnTete`, `Titre`, `Choix`,
  `Action`, `BarreAction`), `Mains`, `LigneSommaire`, `QuestionBande`,
  `PleinePage`, `ImagePleinEcran`, `AttenteReseau`, `TexteLegal`.

### Ce qui a changé de forme, pas de règle

- « fragment » se dit **morceau** ; plus de glyphe comme bouton (✦, ⚑, ⊘,
  →) : des mots. « ✦ IA » en ligne se dit « Demander à une voix ».
- Les réactions de la galerie sont des mots ; les gestes du carnet
  paraissent quand on touche un vers.
- Le salon et le poème du jour ont la feuille pliée de la fin de partie. Les
  vers de l'Atelier sont des plis.
- Le dessin fini se tient debout, le nom de chaque main en regard de sa
  bande (`DessinEnPied.tsx`), à la fin et au recueil.
- L'affiche partagée, la vidéo et le PDF sont l'affiche elle-même. La vidéo
  rassemble des bandes décalées, sur la même bande sonore qu'avant.

### Les défauts trouvés en vérifiant

- **« Réduire les animations » sautait un morceau.** Le rabat se remontait
  avec `plie` encore vrai et déposait une case vide. `Jeu.tsx` rouvre le pli
  avant de changer de case, et un texte vide ne se dépose plus.
- **La barre d'action ne collait pas.** Posée dans le bloc qui suit le
  poème, elle ne pouvait pas remonter au-dessus de lui : « Publier » coupé,
  « Garder » hors de vue sur un long poème. Elle est au niveau de la page
  (poème, fin de partie, fin en ligne) ; `e2e/barre-action.spec.ts` le garde.
- **Encre sur encre** : le dernier « s » de « vernis » se perdait dans la
  queue du dodo. Le corps d'un mot suit la place que la gravure laisse à sa
  hauteur (`placeLibre`), pour les douze cadavres possibles.
- **La lecture d'un dessin débordait de l'affiche** quand elle était longue :
  la dernière ligne se coupe au mot.
- À 320 points de large, la consigne du dessin passait sous le choix du
  papier.

### À savoir

- Les jambes d'écorché viennent d'une planche anatomique de 1568. À garder
  en tête en remplissant le questionnaire d'âge d'Apple.
- L'icône n'a pas été touchée : l'Œil cousu reste l'identité du jeu.

## Les défauts d'affichage — 1er janvier 2027

L'auteur, capture de son iPhone à l'appui : « J'ai vu ce bug d'affichage,
peut être qu'il y en a d'autres du même genre ». « Commencer » flottait au
milieu des préparatifs du dessin, la page visible dessous.

### La cause

Le guide, tant qu'il est ouvert en bas, écrit sa hauteur dans `--coach` ; les
barres d'action se posent au-dessus. Il l'effaçait dans une ref React, or
React appelle la ref avec `null` **avant** de retirer l'élément de la page :
la mesure retrouvait le panneau encore là et réécrivait sa hauteur. Le guide
fermé, toutes les barres du jeu restaient perchées (152 points) jusqu'au
rechargement.

`TutorielCoach.tsx` tient maintenant la liste des panneaux vraiment posés
(`poses`, `accorder`) : un panneau qui s'en va rend sa place dès le début de
sa sortie, et aussi quand on quitte la page guide ouvert.

### Pourquoi rien ne l'avait vu

Deux angles morts. Les parcours **rechargeaient** chaque écran, ce qui
effaçait le défaut ; et un navigateur d'ordinateur n'a **ni encoche ni barre
d'accueil**. Une soixantaine d'écrans ont été repassés sans rien recharger, encoche
posée par les variables `--safe-area-inset-*`, sur 375 × 667, 393 × 852 et
440 × 956, en français, et sur le petit en anglais (où la galerie ouverte et
le signalement n'ont pas été repris : le registre simulé n'avait que du
français).

### Ce que ce passage a trouvé d'autre, et corrigé

- **Le poème du jour posait sa barre au milieu de la page**, le poème d'hier
  dessous : la même allure que le défaut de l'auteur, pour une autre raison.
  « Donner » et « En attendant » sont au niveau de la page.
- **Le clavier cachait le champ ou l'action** au poème du jour, dans une
  partie en ligne, à l'Atelier et au nom de plume. L'écran se resserre
  (`useClavierOuvert`) : la consigne tient sur une ligne (« An adjective »
  en prenait deux), le titre et le poème d'hier s'effacent le temps d'écrire.
- **Le texte défilait derrière l'heure.** Une bande du papier de la page
  couvre l'encoche (`.safe-top::before`).
- **Crème sur crème** : au dos du dessin plié, « Le cadavre est exquis »
  était illisible sur les papiers de nuit. Le titre prend l'encre de la
  feuille (`CouvertureDuPli`, `encre`).
- **La lecture du dessin perdait sa dernière ligne** sur un petit écran : le
  dessin lui cède la place mesurée (`echelleEnsemble`, `besoin`), en gardant
  au moins 45 % de la hauteur. « Toucher pour continuer » reste en vue.
- **Le rideau** : les jambes passaient sur le titre. Le cadavre se réduit à
  la place qui lui reste, le titre est dessous, sur deux lignes.
- **La barre d'action gardait sa marge du bas au-dessus du guide** : un
  bloc vide de 34 points entre les deux (`--sous`).
- Le bandeau « Reconnexion » touchait le filet de l'en-tête ; un nom long au
  salon poussait « Prêt » à la ligne ; un deux-points pouvait se retrouver
  seul en tête de ligne (`insecable`, appliqué par `tr()` au français).
- En anglais, la page se déclarait encore française : VoiceOver l'aurait lue
  avec une voix française (`main.tsx`).

### À savoir

- `tr()` rend des espaces insécables en français : une mesure qui cherche un
  texte à l'identique avec « : », « ? » ou « » » doit en tenir compte.
- `e2e/rien-ne-reste.spec.ts` garde la barre, le clavier et l'encoche. Ses
  mesures échouent sur la version du 31 décembre.
- Vérifié dans Chromium, encoche et clavier simulés. Aucun iPhone réel ni
  WebKit dans les sessions : le doute qui reste se lève sur le téléphone de
  l'auteur.

## Ce que la phrase exige se demande — 1er janvier 2027

« Ici dans le mode écrit à 5 fragments il est demandé d'écrire un nom, il
faudrait qu'il soit demandé un déterminant + nom, sinon la phrase ne
fonctionne pas. Vérifie pour tous les modes écrits. »

L'affiche avait raccourci les consignes et comptait sur les exemples pour
montrer l'article. **Un exemple ne dit pas une règle** : ce que la phrase
exige est maintenant écrit (`lib/consigneAffichee.ts`).

| mode | case | avant | maintenant |
|---|---|---|---|
| cinq morceaux, FR | 1 et 4 | Un nom | Article + nom |
| cinq morceaux, EN | 1 et 4 | An adjective | Article + adjective |
| cinq morceaux, EN | 2 et 5 | A noun | Noun |
| trois morceaux | 1 et 3 | Un sujet, Un complément, mêmes exemples | Article + nom ; le complément a ses propres exemples |
| les deux phrases | le verbe | Un verbe, « disparaît, se tait » | Verbe conjugué, « boira, dévore, hante » |
| Atelier | toutes | « Syntagme », « un groupe nominal » | les mots des autres modes |

Le vers libre et le poème du jour n'étaient pas touchés.

### Le verbe était le défaut le plus profond

Un complément suit **toujours** le verbe des deux phrases, et l'écran donnait
pour exemples « disparaît, se tait ». Les voix écrivaient dans la même case :
« l'ombre portée culmine un vieux miroir ». L'Atelier connaissait la règle
(`verbe-transitif`) ; les deux phrases, la Découverte et le salon, non.

- les grilles demandent `verbe-transitif` (`structures/index.ts`) ;
- le serveur refuse les verbes sans complément les plus francs et puise
  alors dans la réserve (`sansComplement`, `api/claude.ts`). « glisse » ou
  « murmure » passent : ils s'emploient aussi avec un complément ;
- la réserve des voix a perdu les siens (« culmine », « se dépose »,
  « stridule »), trente et un mots remplacés (13 en français, 18 en
  anglais) dans le registre de chaque voix :
  **à relire par l'auteur** avec le reste de la réserve ;
- la correction finale accorde le verbe en nombre (« les chevaux dévorent ») :
  la consigne interdisait d'y toucher ;
- en validation stricte, l'oubli de l'article, l'infinitif et le verbe
  pronominal se disent (repris en entier le même jour, voir « La validation
  stricte, éprouvée »). En « souple », le réglage par défaut, tout passe.

### Deux ou trois mots, en gras ; en léger, des exemples

Deux retours de l'auteur, le même jour. « "Un complément" est en gras mais
"avec son article" non, alors que c'est une partie importante de la consigne.
Seuls les exemples ne devraient pas être en gras. » Tout mettre en gras a
donné « Un verbe conjugué qui agit sur quelque chose », sur trois lignes :
« Consignes beaucoup trop longues. »

La règle qui reste : **une consigne tient sur une ligne, sans article ni
phrase, et rien d'autre que des exemples ne vient dessous.**

| case | français | anglais |
|---|---|---|
| nom, sujet, complément | Article + nom | Article + noun |
| adjectif | Adjectif | Article + adjective |
| nom seul (anglais) | Nom | Noun |
| verbe | Verbe conjugué | Verb |
| verbe et sa suite (Atelier) | Verbe + complément | Verb + object |
| vers libre | Trois à six mots | Three to six words |

- **On dit ce qu'il faut écrire, jamais ce qu'il ne faut pas.** « Verbe sans
  complément » a été essayé pour lever un doute (« dévore », ou « dévore la
  lune » ?) : « pas besoin de l'écrire s'il n'y a pas besoin de complément, ça
  occupe de la place pour rien ». « Verbe + complément » quand il en faut un,
  « Verbe conjugué » sinon. « Nom sans article » est devenu « Nom ». En
  stricte, c'est la validation qui rattrape le complément de trop.
- « Une image physique et inattendue » était un conseil : un vers d'exemple
  le remplace à l'écran, la voix le lit toujours.
- À l'Atelier le vers entier reste « Un vers » : sa longueur y est libre.
- Une mesure borne la longueur des consignes et des exemples, et refuse une
  précision glissée parmi eux (`consignes.test.ts`).

### La validation stricte, éprouvée

« Vérifie que la validation stricte fonctionne bien. » Elle ne fonctionnait
pas bien. Une centaine de réponses plausibles, justes et fausses, l'ont montré :

- **elle refusait des réponses justes**, et un refus bloque : on ne peut pas
  insister. « La porte de la nuit », « la marche du roi », « une lampe à
  huile » passaient pour des phrases (« porte » et « marche » sont dans la
  liste des verbes, « à » y tombait sur « a »). Dix participes, dont « brûlé »,
  « caché », « oublié », étaient refusés comme adjectifs (l'accent était
  retiré : « brûle ») ;
- **elle en laissait passer de fausses** : « boira le vin », « boire » ou
  « dort » pour le verbe, « le chat » pour l'adjectif, « la lune dort » pour le
  nom, « lighthouse » sans article en anglais ;
- **elle n'était branchée nulle part au salon** ; et un vers libre de neuf mots
  ou d'un seul passait sous « Trois à six mots ».

Ce qui tient maintenant :

- **au doute, on laisse passer.** On lit la PLACE des mots, pas une liste : un
  mot directement suivi d'un article (« dévore LA nuit ») trahit une phrase,
  « la porte DE la nuit » non ; derrière « qui » ou « que » le verbe est chez lui ;
- le salon suit le réglage de chacun, dans la langue du salon ; ce qu'une voix
  a écrit n'y repasse pas ;
- le vers libre se compte (« De 3 à 6 mots : tu en as écrit 9. ») ;
- les refus des trois grilles tiennent sur une ligne. Clavier ouvert, ils
  prennent la place des exemples : ajoutés sous le champ, ils poussaient
  « Plier » derrière les touches d'un petit iPhone ;
- le réglage disait « Avertit » ; il dit « Refuse », qui est ce qu'il fait.

`validationStricte.test.ts` garde les deux listes, et fait passer les 1 380
fragments des voix dans leur case. **Ce que rien ne tranche** : un nom commun
à la place du verbe (« lune ») ou « la table est » passent encore.

### Le clavier réel est plus haut que le simulé

Sur la capture de l'auteur, « Plier » était caché. iOS pose une barre
(^ v ✓) sur le clavier : **393 points sur 844**, et non 336. La mesure
d'hier passait donc à tort. `useClavierOuvert` pose `data-clavier` sur
`<html>` : l'action, l'aide et la consigne se tassent pour tous les écrans ;
sur un petit iPhone l'en-tête se retire le temps d'écrire. Les plis se
serrent, **leur nombre reste exact**.

### « C'est quoi un basal ? » — un peu moins de mots rares

« Le vieux / basal / éclate / la calcite / dégueu. » La spéléologue avait raison
(basal : de la base), et personne ne la comprenait. L'auteur : « un peu moins
de mots rares ». **Un peu** : les voix gardent leur monde. Trois causes, trois
réglages :

- **la demande poussait au dictionnaire** : « le mot juste n'y figure
  probablement pas », « évite le mot le plus attendu », « le mot que toi seul
  mettrais là ». Elle demande maintenant un mot que tout le monde connaît, et
  garde la fuite des clichés (`SANS_CLICHE`, aussi au poème du jour) ;
- **le métier parlait deux fois sur trois** au cadavre écrit et au salon :
  c'est une fois sur deux (`MESURE_METIER`, 0,7 du cadran de chaque voix). Le
  tirage se fait dans `api/claude.ts` et non plus dans le prompt : une case
  « ordinaire » recevait jusque-là la demande d'une case de métier ;
- **le choix préférait le mot rare**, parce qu'il est souvent court : « basal »
  battait « souterrain ». Les trois propositions arrivent rangées du plus
  courant au plus rare, et la dernière ne sert qu'à défaut. Les deux autres
  restent à égalité, sans quoi toutes les voix rendraient le mot banal.

La réserve (hors ligne) a perdu environ quatre-vingt-dix mots savants dans les deux
langues : stipule, élytre, pendage, collationne, *shelfmark*, *sump*.

`motsRares.test.ts` fait tourner le vrai serveur avec un modèle bouchonné.
**Ce qu'il ne dit pas** : ce que les voix écriront vraiment — sans clé ici,
seule une vraie partie le montre. Encore trop rares : baisser `MESURE_METIER`.
Trop sages : le remonter avant de toucher au reste.
