'use client'

import { useActionState, useState } from 'react'

import { DEVISES, NATURES, NATURE_LIBELLES, type Nature } from '@core/enums'
import type { EtatFormulaire } from '@core/formulaire'
import { PACKS, packsSuggeres } from '@core/packs'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Carte, Champ, Saisie, Selection } from '@core/ui/composants'
import { creerAssociation } from '@modules/association/creation'

/**
 * Création d'une association, en trois questions.
 *
 * La nature ne verrouille rien : elle sert à proposer les bons modules
 * d'entrée de jeu. On les montre ici, à titre indicatif, pour que le choix
 * de la nature ait un effet visible — sinon c'est une case de plus dont on
 * ne comprend pas l'utilité.
 */
export function FormulaireCreationAssociation() {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(creerAssociation, null)
  const [nature, setNature] = useState<Nature>('RESSORTISSANTS')

  const suggeres = packsSuggeres(nature)
    .map((cle) => PACKS.find((p) => p.cle === cle)?.nom)
    .filter(Boolean)

  return (
    <form action={action} className="space-y-4">
      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}

      <Carte className="px-4 py-4 sm:px-5">
        <div className="space-y-4">
          <Champ
            label="Nom de l’association"
            erreur={etat?.champs?.nom}
            aide="Tel qu’il figure sur vos documents."
          >
            <Saisie
              name="nom"
              required
              autoFocus
              maxLength={120}
              placeholder="Union des ressortissants de…"
            />
          </Champ>

          <Champ label="Nature" erreur={etat?.champs?.nature}>
            <Selection
              name="nature"
              value={nature}
              onChange={(e) => setNature(e.target.value as Nature)}
            >
              {NATURES.map((n) => (
                <option key={n} value={n}>
                  {NATURE_LIBELLES[n]}
                </option>
              ))}
            </Selection>
          </Champ>

          <Champ
            label="Monnaie"
            erreur={etat?.champs?.devise}
            aide="Figée dès la première écriture en caisse — c’est le seul choix ici qui ne se reprend pas."
          >
            <Selection name="devise" defaultValue="GNF">
              {DEVISES.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.libelle}
                </option>
              ))}
            </Selection>
          </Champ>
        </div>
      </Carte>

      <Carte className="px-4 py-4 sm:px-5">
        <h2 className="text-sm font-semibold text-ink">Ce qui sera prêt</h2>
        <ul className="mt-2 space-y-1 text-sm text-ink-soft">
          <li>· Membres, cotisations, caisse, réunions et documents.</li>
          {suggeres.length > 0 ? (
            <li>· {suggeres.join(' et ')} — proposés pour cette nature, désactivables ensuite.</li>
          ) : null}
          <li>· Une caisse espèces et une catégorie « Membre actif », pour démarrer.</li>
          <li>· Vous en êtes le président : c’est vous qui ouvrirez les accès.</li>
        </ul>
      </Carte>

      <div className="flex justify-end">
        <BoutonEnvoi enCours="Création…">Créer l’association</BoutonEnvoi>
      </div>
    </form>
  )
}
