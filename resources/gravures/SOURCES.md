# Les gravures sources

Matière première du cadavre collé de l'accueil et des poèmes (« L'affiche »,
`docs/direction-artistique.md`). Seulement du domaine public ou du CC0 —
**jamais Gallica**, dont la réutilisation commerciale est soumise à licence,
et aucune caricature d'époque. Une ligne par image : d'où elle vient, sous
quel droit, et ce qu'elle devient dans le jeu.

## Dans le jeu — `public/gravures/`

Toutes de la Wellcome Collection (Londres), toutes sous *Public Domain Mark*
(vérifié au catalogue le 31 décembre 2026). L'image en grand :
`https://iiif.wellcomecollection.org/image/<réf>/full/1600,/0/default.jpg`.
Découpées et passées au trait par `scripts/gravures.py`.

| réf. | œuvre | auteur | devient |
|---|---|---|---|
| V0021985 | *A toad-fish*, gravure | — | `tete-poisson` |
| V0020667EL | *A dodo, a venus flytrap, a shell…*, gravure | Heath | `tete-dodo` |
| V0023846 | *Clocks: the mechanism of an alarm clock*, gravure | d'après John Farey | `tete-cloche`, `corps-reveil` |
| V0020757 | *A male scarabaeus beetle*, gravure coloriée | W. H. Lizars | `corps-scarabee` |
| V0007742ER | *An écorché, seen in right profile*, gravure, 1568 | Becerra et Huys, pour Valverde de Amusco | `jambes-ecorche` |
| V0020638 | *Six crustaceans, including the Hermit lobster*, gravure | James Record | `jambes-homard` |
| V0009413 | *Hands in various gestures*, gravure | d'après Charles Le Brun | `main` |

L'écorché est une planche d'anatomie : un corps sans peau, sans nudité. À
garder en tête en remplissant le questionnaire d'âge d'Apple.

## Les motifs animés de l'accueil — retirés le 31 décembre 2026

Les originaux restent ici ; le jeu ne les emploie plus.

| fichier | œuvre | source | droit | devient |
|---|---|---|---|---|
| `phenakistiscope-chats-ane-v1830.jpg` | *Optical Toy, Phenakistiscope Disc with Cats and Donkey*, Vienne, vers 1830 (Jos. Berman, Kunsthändler) — inv. CH 18607981 | Cooper Hewitt, Smithsonian Design Museum, via Wikimedia Commons (version 1920 px) | domaine public | `public/decor/phenakistiscope.webp` — le Phénakistiscope (lundi) |
| `tabula-selenographica-1707.jpg` | *Tabula Selenographica*, J. G. Doppelmayr et J. B. Homann, Nuremberg, 1707 | Geographicus, via Wikimedia Commons (version 1920 px) | domaine public | `lune.webp` (l'hémisphère de Hevelius) et `nuage.webp` (un filet des nuées de la tête de planche) — la Lune et le nuage (jeudi) |
| `carpe-bloch-1785.jpg` | M. E. Bloch, *Ichthyologie ou Histoire naturelle des poissons*, planche XVII, « Rex Cyprinorum », v. 1785 | Christie's 2019, via Wikimedia Commons (version 1920 px, CMJN) | domaine public | `carpe.webp` — le Poisson soluble (vendredi) |
| `clef-grotesques-1635.jpg` | *Sleutel met drie groteske termen* (clef aux trois termes grotesques), ornements noirs pour armuriers, 1635 — RP-P-1971-14 | Rijksmuseum, via Wikimedia Commons | CC0 | `clef.webp` — la Clef des songes (dimanche) |

Fabriqués alors par `scripts/decor-motifs.mjs` (voir l'historique du dépôt).

Téléchargés pour les images témoins et pas (encore) retenus : le papillon de Hollar, la montgolfière « Le Flesselles », la cage et le moineau d'un surimono de 1821, la lithographie de Redon (*L'Œil, comme un ballon bizarre…*, 1882), la machine Singer (*Scientific American*, 1851), un parapluie de brevet (1882), les pommes de Brookshaw (1817) — voir docs/direction-artistique.md.

Écartés, et pourquoi : les disques de Stampfer (*Distorted Man*, 1833 ;
*Dancing Man*, v. 1835) et *Child Reaching for a Caged Bird* (Boucher et
Huquier) — des caricatures orientalistes de l'époque.
