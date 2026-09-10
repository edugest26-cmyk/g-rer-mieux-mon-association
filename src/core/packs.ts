import type { Permission } from '@core/permissions'

/**
 * Registre des packs métier.
 *
 * Le noyau — membres, cotisations, caisse, réunions, documents — sert toute
 * association. Ce qui la distingue vient d'un pack : l'entraide pour une
 * association de ressortissants, la tontine pour une mutuelle d'épargne, les
 * parts sociales pour une coopérative.
 *
 * Le noyau ouvre des emplacements nommés ; un pack déclare ce qu'il y place.
 * Le noyau ne sait jamais ce que contient un pack, il rend ce qui s'y trouve.
 *
 * Différence assumée avec le registre de GMA : là-bas il se remplit par effet
 * de bord à l'import, ce qui convient à une application qui démarre une fois.
 * Ici le rendu est fait par le serveur, à chaque requête et potentiellement
 * dans plusieurs processus : un registre mutable au niveau module ne serait
 * pas fiable. Le nôtre est donc **déclaré statiquement**, et seule
 * l'activation par association varie à l'exécution.
 */

/** Emplacements que le noyau ouvre aux packs. */
export type Emplacement =
  /// Écran entier, avec sa route et son entrée de menu.
  | 'page'
  /// Encart sur la fiche d'un membre.
  | 'fiche_membre'
  /// Ligne supplémentaire dans la feuille de séance.
  | 'seance'

export type PageDePack = {
  emplacement: 'page'
  /// Chemin relatif à l'association, sans barre oblique initiale.
  chemin: string
  titre: string
  /// Libellé court, pour la barre du bas sur mobile.
  court: string
  permission: Permission
}

export type Pack = {
  cle: string
  nom: string
  description: string
  /// Natures d'association auxquelles le pack est proposé à la création.
  /// Il reste activable par n'importe laquelle : une association sportive
  /// qui monte une tontine ne change pas de nature pour autant.
  suggerePour: readonly string[]
  pages: readonly PageDePack[]
}

export const PACKS: readonly Pack[] = [
  {
    cle: 'entraide',
    nom: 'Entraide',
    description:
      "Barème d'aide voté, déclaration des événements familiaux, versements et contributions exceptionnelles.",
    suggerePour: ['RESSORTISSANTS', 'FEMMES', 'JEUNES', 'RELIGIEUSE', 'SYNDICAT'],
    pages: [
      {
        emplacement: 'page',
        chemin: 'entraide',
        titre: 'Entraide',
        court: 'Entraide',
        permission: 'entraide.lire',
      },
    ],
  },
  {
    cle: 'tontine',
    nom: 'Tontine',
    description:
      'Épargne rotative : participants et ordre de passage, tours, mises et versements.',
    suggerePour: ['TONTINE', 'RESSORTISSANTS', 'FEMMES', 'JEUNES'],
    pages: [
      {
        emplacement: 'page',
        chemin: 'tontine',
        titre: 'Tontine',
        court: 'Tontine',
        permission: 'tontine.lire',
      },
    ],
  },
]

export function packParCle(cle: string): Pack | undefined {
  return PACKS.find((p) => p.cle === cle)
}

/**
 * Lit les packs activés d'une association.
 *
 * Une clé inconnue est ignorée : un pack retiré du produit ne doit pas
 * empêcher l'association de s'ouvrir.
 */
export function lirePacks(json: string | null | undefined): Set<string> {
  if (!json) return new Set()

  try {
    const valeur: unknown = JSON.parse(json)
    if (!Array.isArray(valeur)) return new Set()
    return new Set(
      valeur.filter((c): c is string => typeof c === 'string' && packParCle(c) !== undefined),
    )
  } catch {
    return new Set()
  }
}

export function ecrirePacks(cles: Iterable<string>): string {
  return JSON.stringify([...new Set(cles)].filter((c) => packParCle(c) !== undefined))
}

/** Pages apportées par les packs actifs, pour la navigation. */
export function pagesDesPacks(packsActifs: Set<string>): PageDePack[] {
  return PACKS.filter((p) => packsActifs.has(p.cle)).flatMap((p) => [...p.pages])
}

/** Packs proposés par défaut à la création, selon la nature choisie. */
export function packsSuggeres(nature: string): string[] {
  return PACKS.filter((p) => p.suggerePour.includes(nature)).map((p) => p.cle)
}
