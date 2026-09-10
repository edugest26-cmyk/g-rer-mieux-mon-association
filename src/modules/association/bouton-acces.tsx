'use client'

import { useActionState } from 'react'

import type { EtatFormulaire } from '@core/formulaire'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte } from '@core/ui/composants'
import { redonnerAcces } from '@modules/association/acces'

/**
 * Redonne un accès à un membre du bureau qui a perdu le sien.
 *
 * En cas de succès, l'action renvoie **le mot de passe provisoire lui-même**
 * dans `succes` — d'où l'affichage particulier ci-dessous plutôt que
 * l'alerte ordinaire. Ce secret n'existe qu'ici : il n'est stocké nulle part
 * en clair, ni envoyé, ni journalisé. S'il n'est pas noté maintenant, il
 * faut recommencer.
 */
export function BoutonRedonnerAcces({
  asso,
  adhesionId,
  nom,
}: {
  asso: string
  adhesionId: string
  nom: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(redonnerAcces, null)

  if (etat?.succes) {
    return (
      <div className="rounded-lg bg-positive-soft px-3.5 py-3">
        <p className="text-xs font-medium text-positive">Nouveau mot de passe de {nom}</p>

        {/* En chasse fixe et détaché : ce mot de passe se dicte au téléphone
            ou se recopie sur un carnet, et une confusion de caractère fait
            perdre dix minutes à deux personnes. */}
        <p className="my-1.5 select-all font-mono text-lg font-semibold tracking-wider text-ink">
          {etat.succes}
        </p>

        <p className="text-xs text-positive">
          Notez-le maintenant : il ne sera plus affiché. Ses connexions en cours ont été
          fermées ; demandez-lui de le changer dès qu’il sera entré.
        </p>
      </div>
    )
  }

  return (
    <form action={action}>
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="adhesionId" value={adhesionId} />

      {etat?.erreur ? (
        <div className="mb-2">
          <Alerte>{etat.erreur}</Alerte>
        </div>
      ) : null}

      <BoutonEnvoi variante="secondaire" enCours="…">
        Redonner l’accès
      </BoutonEnvoi>
    </form>
  )
}
