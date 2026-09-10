'use client'

import { useRef } from 'react'

import { STATUTS_MEMBRE, STATUT_MEMBRE_LIBELLES, type StatutMembre } from '@core/enums'
import { Saisie, Selection } from '@core/ui/composants'

/**
 * Recherche et filtres de la liste des membres.
 *
 * C'est un formulaire GET : les critères vivent dans l'URL, donc un résultat
 * se partage, se met en favori et survit à un rechargement — ce qui compte
 * quand le réseau coupe au milieu d'une consultation. Le JavaScript ne fait
 * qu'ajouter le confort de valider dès qu'on change un menu.
 */
export function FiltresMembres({
  q,
  statut,
  categorieId,
  categories,
}: {
  q: string
  statut: string
  categorieId: string
  categories: { id: string; nom: string }[]
}) {
  const formulaire = useRef<HTMLFormElement>(null)
  const valider = () => formulaire.current?.requestSubmit()

  return (
    // Sur téléphone, les deux menus se partagent une ligne sous la recherche :
    // trois contrôles empilés repousseraient la liste, qui est ce qu'on vient
    // consulter.
    <form ref={formulaire} className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_auto_auto]">
      <Saisie
        name="q"
        type="search"
        defaultValue={q}
        placeholder="Nom, numéro d’adhérent ou téléphone"
        aria-label="Rechercher un membre"
        className="col-span-2 sm:col-span-1"
      />

      <Selection
        name="statut"
        defaultValue={statut}
        onChange={valider}
        aria-label="Filtrer par situation"
        className="min-w-0 sm:w-48"
      >
        <option value="">Tous les membres</option>
        <option value="actifs">Membres actifs</option>
        {STATUTS_MEMBRE.map((s) => (
          <option key={s} value={s}>
            {STATUT_MEMBRE_LIBELLES[s as StatutMembre]}
          </option>
        ))}
      </Selection>

      <Selection
        name="categorie"
        defaultValue={categorieId}
        onChange={valider}
        aria-label="Filtrer par catégorie"
        className="min-w-0 sm:w-48"
      >
        <option value="">Toutes les catégories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nom}
          </option>
        ))}
      </Selection>

      {/* Bouton présent pour la validation au clavier et sans JavaScript,
          mais hors flux visuel : les menus se valident tout seuls. */}
      <button type="submit" className="sr-only">
        Rechercher
      </button>
    </form>
  )
}
