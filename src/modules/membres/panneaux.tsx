'use client'

import { useActionState } from 'react'

import { STATUT_MEMBRE_LIBELLES, type StatutMembre } from '@core/enums'
import type { EtatFormulaire } from '@core/formulaire'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Champ, Saisie, Selection } from '@core/ui/composants'
import { SaisieMontant } from '@core/ui/saisie-montant'
import { ChampsReglement } from '@modules/caisse/champs-reglement'
import { changerSituation, encaisserMembre, leverAmende, supprimerMembre } from '@modules/membres/actions'

/**
 * Encaisser depuis la fiche, hors réunion.
 *
 * Le montant est pré-rempli avec le dû total : le cas courant est de tout
 * solder, et le trésorier n'a alors qu'à valider.
 */
export function PanneauEncaissement({
  asso,
  membreId,
  duLibelle,
  duSaisie,
  caisses,
}: {
  asso: string
  membreId: string
  duLibelle: string
  duSaisie: string
  caisses: { id: string; nom: string; type: string }[]
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(encaisserMembre, null)

  return (
    <form action={action} className="space-y-3 border-t border-line px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="membreId" value={membreId} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Montant reçu" aide={`Dû : ${duLibelle}`} erreur={etat?.champs?.montant}>
          <SaisieMontant etat={etat} name="montant" defaultValue={duSaisie} required />
        </Champ>

        <ChampsReglement caisses={caisses} erreurCaisse={etat?.champs?.caisseId} />
      </div>

      <BoutonEnvoi enCours="Encaissement…">Valider l&apos;encaissement</BoutonEnvoi>
    </form>
  )
}

/**
 * Lève une amende, avec le motif de la décision.
 *
 * Repliée par défaut : lever une amende est une décision d'assemblée, pas
 * un geste qu'on fait en passant.
 */
export function LeverAmende({ asso, amendeId }: { asso: string; amendeId: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(leverAmende, null)

  return (
    <details className="mt-2">
      <summary className="cursor-pointer list-none text-xs font-medium text-brand hover:underline">
        Lever cette amende
      </summary>

      <form action={action} className="mt-2 space-y-2 rounded-lg bg-surface-muted p-3">
        <input type="hidden" name="asso" value={asso} />
        <input type="hidden" name="amendeId" value={amendeId} />

        {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}

        <Champ label="Motif de la levée" aide="Ce qui a été décidé, et pourquoi.">
          <Saisie name="motif" placeholder="Excusé par l’assemblée du 6 septembre" />
        </Champ>

        <BoutonEnvoi variante="secondaire" enCours="…">
          Lever l&apos;amende
        </BoutonEnvoi>
      </form>
    </details>
  )
}

/** Situations proposées, avec l'ordre du parcours réel d'un adhérent. */
const SITUATIONS: StatutMembre[] = [
  'EN_ATTENTE',
  'A_JOUR',
  'SUSPENDU',
  'DEMISSIONNAIRE',
  'RADIE',
  'DECEDE',
]

export function PanneauSituation({
  asso,
  membreId,
  statut,
}: {
  asso: string
  membreId: string
  statut: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(changerSituation, null)

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="membreId" value={membreId} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Situation">
          <Selection name="statut" defaultValue={statut}>
            {SITUATIONS.map((s) => (
              <option key={s} value={s}>
                {STATUT_MEMBRE_LIBELLES[s]}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ label="Motif" aide="Requis pour une démission ou une radiation.">
          <Saisie name="motif" placeholder="Départ pour l’intérieur, non-paiement…" />
        </Champ>
      </div>

      <BoutonEnvoi variante="secondaire" enCours="Enregistrement…">
        Enregistrer la situation
      </BoutonEnvoi>
    </form>
  )
}

/**
 * Suppression définitive.
 *
 * L'action refuse d'elle-même dès que le membre a une histoire financière ;
 * ce panneau n'est là que pour réparer une saisie faite par erreur, d'où la
 * confirmation et le repli.
 */
export function PanneauSuppression({
  asso,
  membreId,
  nom,
}: {
  asso: string
  membreId: string
  nom: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(supprimerMembre, null)

  return (
    <details>
      <summary className="cursor-pointer list-none text-sm font-medium text-danger hover:underline">
        Supprimer cette fiche
      </summary>

      <form
        action={action}
        className="mt-3 space-y-3"
        onSubmit={(e) => {
          if (!confirm(`Supprimer définitivement la fiche de ${nom} ?`)) e.preventDefault()
        }}
      >
        <input type="hidden" name="asso" value={asso} />
        <input type="hidden" name="membreId" value={membreId} />

        {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}

        <p className="text-sm text-ink-soft">
          Réservé aux fiches créées par erreur. Un membre qui a cotisé, réglé une amende ou
          siégé en assemblée ne peut plus être supprimé : enregistrez une démission ou une
          radiation, sa fiche reste consultable.
        </p>

        <BoutonEnvoi variante="danger" enCours="Suppression…">
          Supprimer définitivement
        </BoutonEnvoi>
      </form>
    </details>
  )
}
