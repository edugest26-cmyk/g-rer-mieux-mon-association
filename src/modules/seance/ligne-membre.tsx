'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'

import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Champ, Selection, cn } from '@core/ui/composants'
import { SaisieMontant } from '@core/ui/saisie-montant'
import { ChampsReglement } from '@modules/caisse/champs-reglement'
import type { EtatFormulaire } from '@core/formulaire'
import { encaisser, pointer } from '@modules/seance/actions'

export type LigneMembre = {
  id: string
  nom: string
  numero: string
  statutPresence: string
  /** Compte dans la base du quorum. */
  votant: boolean
  /** Reste dû, déjà mis en forme côté serveur. */
  duLibelle: string
  /** Reste dû brut, en unité mineure — sert à savoir s'il y a quelque chose à encaisser. */
  duBrut: string
  /** Montant proposé par défaut dans le champ, en saisie utilisateur. */
  duSaisie: string
}

const POINTAGES = [
  { valeur: 'PRESENT', court: 'P', libelle: 'Présent', ton: 'positif' },
  { valeur: 'REPRESENTE', court: 'R', libelle: 'Représenté', ton: 'marque' },
  { valeur: 'EXCUSE', court: 'E', libelle: 'Excusé', ton: 'neutre' },
  { valeur: 'ABSENT', court: 'A', libelle: 'Absent', ton: 'danger' },
] as const

const TON_ACTIF: Record<string, string> = {
  positif: 'bg-positive text-signal-ink',
  marque: 'bg-brand text-brand-ink',
  neutre: 'bg-ink-soft text-signal-ink',
  danger: 'bg-danger text-signal-ink',
}

/**
 * Une ligne de la feuille de séance.
 *
 * Deux gestes, et rien d'autre : pointer, puis encaisser. Le pointage tient
 * en un seul appui — les quatre états sont des boutons de soumission d'un
 * même formulaire, ce qui évite un formulaire par état et fonctionne même
 * si le JavaScript n'a pas fini de charger.
 */
export function LigneMembreSeance({
  asso,
  reunionId,
  membre,
  membres,
  caisses,
  peutEncaisser,
  seanceOuverte,
}: {
  asso: string
  reunionId: string
  membre: LigneMembre
  membres: { id: string; nom: string }[]
  caisses: { id: string; nom: string; type: string }[]
  peutEncaisser: boolean
  seanceOuverte: boolean
}) {
  const [etatPointage, actionPointage] = useActionState<EtatFormulaire, FormData>(pointer, null)
  const doitQuelqueChose = membre.duBrut !== '0'

  return (
    <li className="border-b border-line px-4 py-3 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">{membre.nom}</p>
          <p className="tabular text-xs text-ink-faint">{membre.numero}</p>
        </div>

        <p
          className={cn(
            'tabular shrink-0 text-sm font-semibold',
            doitQuelqueChose ? 'text-warning' : 'text-positive',
          )}
        >
          {doitQuelqueChose ? membre.duLibelle : 'À jour'}
        </p>
      </div>

      {etatPointage?.erreur ? (
        <p className="mt-2 text-xs text-danger">{etatPointage.erreur}</p>
      ) : null}

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <form action={actionPointage} className="flex gap-1.5">
          <input type="hidden" name="asso" value={asso} />
          <input type="hidden" name="reunionId" value={reunionId} />
          <input type="hidden" name="membreId" value={membre.id} />
          {/* Le porteur de pouvoir se désigne dans le volet, quand on choisit
              « représenté » ; ici on conserve celui déjà enregistré. */}
          <input type="hidden" name="pouvoirAId" value="" />

          {POINTAGES.map((p) => (
            <BoutonPointage
              key={p.valeur}
              valeur={p.valeur}
              court={p.court}
              libelle={p.libelle}
              actif={membre.statutPresence === p.valeur}
              classeActive={TON_ACTIF[p.ton]!}
              desactive={!seanceOuverte}
            />
          ))}
        </form>

        {peutEncaisser && doitQuelqueChose ? (
          <details className="ml-auto">
            <summary className="inline-flex min-h-cible cursor-pointer list-none items-center rounded-lg border border-line-strong bg-surface px-3.5 text-sm font-medium text-ink hover:bg-surface-muted">
              Encaisser
            </summary>
            <FormulaireEncaissement
              asso={asso}
              reunionId={reunionId}
              membre={membre}
              caisses={caisses}
            />
          </details>
        ) : null}
      </div>

      {membre.statutPresence === 'REPRESENTE' ? (
        <FormulairePouvoir
          asso={asso}
          reunionId={reunionId}
          membreId={membre.id}
          membres={membres.filter((m) => m.id !== membre.id)}
        />
      ) : null}
    </li>
  )
}

function BoutonPointage({
  valeur,
  court,
  libelle,
  actif,
  classeActive,
  desactive,
}: {
  valeur: string
  court: string
  libelle: string
  actif: boolean
  classeActive: string
  desactive: boolean
}) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      name="statut"
      value={valeur}
      disabled={pending || desactive}
      aria-label={libelle}
      aria-pressed={actif}
      title={libelle}
      className={cn(
        'inline-flex min-h-cible w-11 items-center justify-center rounded-lg border text-sm font-semibold transition-colors disabled:opacity-50',
        actif
          ? `border-transparent ${classeActive}`
          : 'border-line-strong bg-surface text-ink-soft hover:bg-surface-muted',
      )}
    >
      {court}
    </button>
  )
}

/** Désignation du porteur de pouvoir, affichée seulement si c'est utile. */
function FormulairePouvoir({
  asso,
  reunionId,
  membreId,
  membres,
}: {
  asso: string
  reunionId: string
  membreId: string
  membres: { id: string; nom: string }[]
}) {
  const [, action] = useActionState<EtatFormulaire, FormData>(pointer, null)

  return (
    <form action={action} className="mt-2 flex flex-wrap items-center gap-2">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="reunionId" value={reunionId} />
      <input type="hidden" name="membreId" value={membreId} />
      <input type="hidden" name="statut" value="REPRESENTE" />

      <span className="text-xs text-ink-faint">Pouvoir donné à</span>
      <Selection name="pouvoirAId" defaultValue="" className="w-auto max-w-56 text-sm">
        <option value="">Choisir…</option>
        {membres.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nom}
          </option>
        ))}
      </Selection>
      <BoutonEnvoi variante="secondaire" enCours="…">
        Enregistrer
      </BoutonEnvoi>
    </form>
  )
}

function FormulaireEncaissement({
  asso,
  reunionId,
  membre,
  caisses,
}: {
  asso: string
  reunionId: string
  membre: LigneMembre
  caisses: { id: string; nom: string; type: string }[]
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(encaisser, null)

  return (
    <form action={action} className="mt-3 space-y-3 rounded-lg bg-surface-muted p-3">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="reunionId" value={reunionId} />
      <input type="hidden" name="membreId" value={membre.id} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ
          label="Montant reçu"
          aide={`Dû : ${membre.duLibelle}`}
          erreur={etat?.champs?.montant}
        >
          {/* Pré-rempli avec le dû total : le cas courant est de tout solder,
              et le trésorier n'a alors qu'à valider. */}
          <SaisieMontant
            etat={etat}
            name="montant"
            defaultValue={membre.duSaisie}
            required
          />
        </Champ>

        <ChampsReglement caisses={caisses} erreurCaisse={etat?.champs?.caisseId} />
      </div>

      <BoutonEnvoi enCours="Encaissement…">Valider l&apos;encaissement</BoutonEnvoi>
    </form>
  )
}
