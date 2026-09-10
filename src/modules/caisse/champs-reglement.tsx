'use client'

import { useState } from 'react'

import { MOYENS, MOYENS_MOBILES, MOYEN_LIBELLES, type Moyen } from '@core/enums'
import { Champ, Saisie, Selection } from '@core/ui/composants'

/** Caisse qui correspond naturellement à un moyen de paiement. */
const CAISSE_ATTENDUE: Partial<Record<Moyen, string>> = {
  ESPECES: 'ESPECES',
  ORANGE_MONEY: 'ORANGE_MONEY',
  MTN_MOMO: 'MTN_MOMO',
  VIREMENT: 'BANQUE',
  CHEQUE: 'BANQUE',
}

/**
 * Moyen de paiement, caisse et référence de transaction.
 *
 * Ces trois champs vont ensemble partout où l'on encaisse — en séance comme
 * sur la fiche d'un membre — et la règle qui les lie mérite de ne vivre
 * qu'à un seul endroit : **la caisse suit le moyen**.
 *
 * Sans ce lien, un versement Orange Money atterrit dans la caisse espèces
 * parce que c'est la première de la liste. Le trésorier croit alors avoir du
 * liquide qu'il n'a pas, et les deux soldes s'écartent de la réalité — une
 * erreur qui ne se voit qu'au moment de compter les billets.
 *
 * Le choix reste modifiable : beaucoup d'associations n'ont qu'une caisse.
 */
export function ChampsReglement({
  caisses,
  erreurCaisse,
}: {
  caisses: { id: string; nom: string; type: string }[]
  erreurCaisse?: string
}) {
  const [moyen, setMoyen] = useState<Moyen>('ESPECES')

  const attendue = CAISSE_ATTENDUE[moyen]
  const correspondante = caisses.find((c) => c.type === attendue)
  const suggeree = correspondante?.id ?? caisses[0]?.id ?? ''

  // L'association n'a pas de caisse pour ce moyen : l'argent va donc
  // atterrir ailleurs. On le dit, plutôt que de laisser un versement mobile
  // money gonfler discrètement le solde des espèces.
  const sansCaisseDediee = attendue !== undefined && correspondante === undefined

  return (
    <>
      <Champ label="Moyen">
        <Selection name="moyen" value={moyen} onChange={(e) => setMoyen(e.target.value as Moyen)}>
          {MOYENS.map((m) => (
            <option key={m} value={m}>
              {MOYEN_LIBELLES[m]}
            </option>
          ))}
        </Selection>
      </Champ>

      <Champ
        label="Caisse"
        erreur={erreurCaisse}
        aide={
          sansCaisseDediee
            ? `Aucune caisse ${MOYEN_LIBELLES[moyen]} : le montant sera porté à la caisse choisie ci-dessus.`
            : undefined
        }
      >
        {/* `key` force le champ à reprendre la caisse suggérée quand le moyen
            change, tout en laissant l'utilisateur en choisir une autre. */}
        <Selection key={suggeree} name="caisseId" defaultValue={suggeree}>
          {caisses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </Selection>
      </Champ>

      <Champ
        label="Référence"
        aide={`Pour ${MOYENS_MOBILES.map((m) => MOYEN_LIBELLES[m]).join(' ou ')}.`}
      >
        <Saisie name="reference" placeholder="Reçue par SMS" />
      </Champ>
    </>
  )
}
