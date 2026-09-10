'use client'

import { useActionState } from 'react'

import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte } from '@core/ui/composants'
import type { EtatFormulaire } from '@core/formulaire'
import { cloturerSeance, ouvrirSeance } from '@modules/seance/actions'

/**
 * Ouverture et clôture de la séance.
 *
 * La clôture est le geste qui inflige les amendes d'absence : on annonce ce
 * qu'elle va produire avant de la déclencher, plutôt que de le découvrir
 * après coup.
 */
export function CommandesSeance({
  asso,
  reunionId,
  statut,
  nbAbsents,
  amendeAbsenceLibelle,
  peutCloturer,
}: {
  asso: string
  reunionId: string
  statut: string
  nbAbsents: number
  amendeAbsenceLibelle: string | null
  peutCloturer: boolean
}) {
  const [etatOuverture, ouvrir] = useActionState<EtatFormulaire, FormData>(ouvrirSeance, null)
  const [etatCloture, cloturer] = useActionState<EtatFormulaire, FormData>(cloturerSeance, null)

  const enCours = statut === 'EN_COURS'
  const terminee = statut === 'TENUE' || statut === 'PV_APPROUVE'

  return (
    <div className="space-y-3">
      {etatOuverture?.erreur ? <Alerte>{etatOuverture.erreur}</Alerte> : null}
      {etatCloture?.erreur ? <Alerte>{etatCloture.erreur}</Alerte> : null}
      {etatCloture?.succes ? <Alerte ton="positif">{etatCloture.succes}</Alerte> : null}

      {!enCours && !terminee ? (
        <form action={ouvrir}>
          <input type="hidden" name="asso" value={asso} />
          <input type="hidden" name="reunionId" value={reunionId} />
          <BoutonEnvoi enCours="Ouverture…">Ouvrir la séance</BoutonEnvoi>
        </form>
      ) : null}

      {enCours && peutCloturer ? (
        <form action={cloturer} className="space-y-2">
          <input type="hidden" name="asso" value={asso} />
          <input type="hidden" name="reunionId" value={reunionId} />
          <BoutonEnvoi variante="secondaire" enCours="Clôture…">
            Clôturer la séance
          </BoutonEnvoi>
          {nbAbsents > 0 && amendeAbsenceLibelle ? (
            <p className="text-xs text-ink-faint">
              La clôture infligera {nbAbsents} amende{nbAbsents > 1 ? 's' : ''} de{' '}
              {amendeAbsenceLibelle} pour absence.
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  )
}
