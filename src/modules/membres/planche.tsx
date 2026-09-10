import { Fragment } from 'react'

import {
  CarteMembre,
  VersoCarteMembre,
  type AssociationDeCarte,
  type MembreDeCarte,
} from '@modules/membres/carte'

/**
 * Planche de cartes prête à imprimer.
 *
 * **Le vrai sujet de ce fichier est l'alignement recto-verso.** Imprimer un
 * dos est facile ; le faire tomber derrière la bonne carte l'est moins, et
 * une carte dont le verso appartient à quelqu'un d'autre n'est pas une carte
 * imparfaite, c'est une carte fausse.
 *
 * Le raisonnement tient en une image. Feuille A4 à plat, huit cartes :
 *
 * ```
 *   [1][2]        on retourne          [2][1]
 *   [3][4]     ───────────────►        [4][3]
 *   [5][6]      autour de l'axe        [6][5]
 *   [7][8]         vertical            [8][7]
 * ```
 *
 * Le retournement échange les colonnes et laisse les rangées en place. La
 * page de dos doit donc être imprimée **rangée par rangée à l'envers**, ce
 * que fait {@link enOrdreDeRetournement}.
 *
 * Cela suppose deux choses, assurées par la feuille de style : que la grille
 * soit centrée — des marges asymétriques décaleraient tout d'un coup — et
 * que le pilote retourne sur le **bord long**, qui est le réglage par défaut
 * en portrait.
 *
 * Recto et verso alternent page par page. Les grouper — tous les rectos,
 * puis tous les versos — ne marcherait qu'à une seule feuille : au-delà, le
 * dos de la page 1 se retrouverait imprimé derrière la page 2.
 */

/**
 * Huit cartes par feuille A4.
 *
 * 2 × 85,6 mm + 6 mm d'écart = 177,2 mm de large, et 4 × 54 mm + 3 × 6 mm =
 * 234 mm de haut. Une A4 diminuée de 8 mm de marge offre 194 × 281 mm : une
 * cinquième rangée demanderait 294 mm et déborderait.
 */
export const CARTES_PAR_PAGE = 8

const COLONNES = 2

/**
 * Réordonne une page pour qu'elle s'imprime au dos de la précédente.
 *
 * Les rangées incomplètes sont comblées avant d'être retournées : une
 * dernière page à trois cartes doit placer la troisième **à droite**, faute
 * de quoi elle atterrirait au dos d'une case vide.
 */
export function enOrdreDeRetournement<T>(page: readonly T[]): (T | null)[] {
  const sortie: (T | null)[] = []

  for (let debut = 0; debut < page.length; debut += COLONNES) {
    const rangee: (T | null)[] = []
    for (let colonne = 0; colonne < COLONNES; colonne++) {
      rangee.push(page[debut + colonne] ?? null)
    }
    sortie.push(...rangee.reverse())
  }

  return sortie
}

function decouper<T>(liste: readonly T[], taille: number): T[][] {
  const pages: T[][] = []
  for (let i = 0; i < liste.length; i += taille) pages.push(liste.slice(i, i + taille))
  return pages
}

export function PlancheCartes({
  membres,
  association,
  valableJusquau,
  avecVerso,
}: {
  membres: MembreDeCarte[]
  association: AssociationDeCarte
  valableJusquau: string
  avecVerso: boolean
}) {
  const pages = decouper(membres, CARTES_PAR_PAGE)

  return (
    <div className="planche-cartes">
      {pages.map((page, index) => (
        <Fragment key={index}>
          <Feuille
            numero={index + 1}
            total={pages.length}
            face={avecVerso ? 'Recto' : null}
            note={null}
          >
            {page.map((membre) => (
              <CarteMembre
                key={membre.id}
                membre={membre}
                association={association}
                valableJusquau={valableJusquau}
                avecVerso={avecVerso}
              />
            ))}
          </Feuille>

          {avecVerso ? (
            <Feuille
              numero={index + 1}
              total={pages.length}
              face="Verso"
              note="colonnes inversées, pour tomber au dos des bonnes cartes"
            >
              {enOrdreDeRetournement(page).map((membre, place) =>
                membre ? (
                  <VersoCarteMembre
                    key={membre.id}
                    membre={membre}
                    association={association}
                  />
                ) : (
                  <div key={`vide-${place}`} className="carte-vide" aria-hidden />
                ),
              )}
            </Feuille>
          ) : null}
        </Fragment>
      ))}
    </div>
  )
}

/**
 * Une feuille A4.
 *
 * L'intitulé ne s'imprime pas : il n'existe que pour qu'on comprenne à
 * l'écran ce qui va sortir de l'imprimante, et notamment pourquoi les versos
 * paraissent dans le désordre.
 */
function Feuille({
  numero,
  total,
  face,
  note,
  children,
}: {
  numero: number
  total: number
  face: string | null
  note: string | null
  children: React.ReactNode
}) {
  return (
    <section className="page-cartes-bloc">
      <p className="sans-impression mb-2 text-xs text-ink-faint">
        Feuille {numero} sur {total}
        {face ? ` · ${face}` : ''}
        {note ? ` — ${note}` : ''}
      </p>
      <div className="page-cartes">{children}</div>
    </section>
  )
}
