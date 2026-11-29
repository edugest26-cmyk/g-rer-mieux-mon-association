'use client'

import { useActionState } from 'react'

import {
  MODES_ATTRIBUTION,
  MODE_ATTRIBUTION_LIBELLES,
  PERIODICITES_TONTINE,
  PERIODICITE_TONTINE_LIBELLES,
  type ModeAttribution,
  type PeriodiciteTontine,
} from '@core/enums'
import type { EtatFormulaire } from '@core/formulaire'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Champ, Saisie, Selection, ZoneTexte } from '@core/ui/composants'
import { SaisieMontant } from '@core/ui/saisie-montant'
import {
  ajouterParticipant,
  creerTontine,
  enregistrerMise,
  lancerTontine,
  retirerParticipant,
  verserTour,
} from '@modules/tontine/actions'

export function FormulaireTontine({ asso, aujourdhui }: { asso: string; aujourdhui: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(creerTontine, null)

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Nom" erreur={etat?.champs?.nom}>
          <Saisie name="nom" placeholder="Tontine des femmes de Dalaba" required />
        </Champ>

        <Champ label="Mise par tour" erreur={etat?.champs?.mise}>
          <SaisieMontant etat={etat} name="mise" required />
        </Champ>

        <Champ label="Rythme">
          <Selection name="periodicite" defaultValue="MENSUELLE">
            {PERIODICITES_TONTINE.map((p) => (
              <option key={p} value={p}>
                {PERIODICITE_TONTINE_LIBELLES[p as PeriodiciteTontine]}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ label="Ordre de passage">
          <Selection name="modeAttribution" defaultValue="TIRAGE_AU_SORT">
            {MODES_ATTRIBUTION.map((m) => (
              <option key={m} value={m}>
                {MODE_ATTRIBUTION_LIBELLES[m as ModeAttribution]}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ label="Premier tour" erreur={etat?.champs?.debutLe}>
          <Saisie type="date" name="debutLe" defaultValue={aujourdhui} required />
        </Champ>

        <Champ
          label="Pénalité de retard"
          aide="Par tour de retard sur une mise. Zéro si aucune."
          erreur={etat?.champs?.penaliteRetard}
        >
          <SaisieMontant etat={etat} name="penaliteRetard" defaultValue="0" />
        </Champ>

        <div className="sm:col-span-2">
          <Champ label="Description">
            <ZoneTexte name="description" className="min-h-16" />
          </Champ>
        </div>
      </div>

      <BoutonEnvoi enCours="Création…">Créer la tontine</BoutonEnvoi>
    </form>
  )
}

/** Inscription d'un participant, tant que la tontine n'est pas lancée. */
export function FormulaireParticipant({
  asso,
  tontineId,
  membres,
}: {
  asso: string
  tontineId: string
  membres: { id: string; nom: string }[]
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(ajouterParticipant, null)

  return (
    <form action={action} className="space-y-3 border-t border-line px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="tontineId" value={tontineId} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1">
          <Champ label="Membre">
            <Selection name="membreId" defaultValue="" required>
              <option value="">Choisir…</option>
              {membres.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nom}
                </option>
              ))}
            </Selection>
          </Champ>
        </div>

        <div className="w-24">
          <Champ label="Parts" aide="Double mise, deux tours.">
            <Saisie name="parts" inputMode="numeric" defaultValue="1" />
          </Champ>
        </div>

        <BoutonEnvoi variante="secondaire" enCours="…">
          Inscrire
        </BoutonEnvoi>
      </div>
    </form>
  )
}

export function RetirerParticipant({
  asso,
  participantId,
}: {
  asso: string
  participantId: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(retirerParticipant, null)

  return (
    <form action={action}>
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="participantId" value={participantId} />
      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      <BoutonEnvoi variante="discret" enCours="…" className="text-xs">
        Retirer
      </BoutonEnvoi>
    </form>
  )
}

/** Lance la tontine : l'ordre de passage devient opposable. */
export function LancerTontine({ asso, tontineId }: { asso: string; tontineId: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(lancerTontine, null)

  return (
    <form action={action} className="space-y-3 border-t border-line px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="tontineId" value={tontineId} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <p className="text-sm text-ink-soft">
        Le lancement crée un tour par participant, dans l&apos;ordre des rangs. Après cela, la
        liste et l&apos;ordre de passage ne se modifient plus.
      </p>

      <BoutonEnvoi enCours="Lancement…">Lancer la tontine</BoutonEnvoi>
    </form>
  )
}

/** Mise d'un participant pour le tour en cours. */
export function EnregistrerMise({
  asso,
  tourId,
  participantId,
  restant,
}: {
  asso: string
  tourId: string
  participantId: string
  restant: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(enregistrerMise, null)

  return (
    <form action={action} className="mt-1.5 flex flex-wrap items-end gap-2">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="tourId" value={tourId} />
      <input type="hidden" name="participantId" value={participantId} />

      {etat?.erreur ? (
        <div className="w-full">
          <Alerte>{etat.erreur}</Alerte>
        </div>
      ) : null}

      <SaisieMontant
        etat={etat}
        name="montant"
        defaultValue={restant}
        aria-label="Montant de la mise"
        className="w-28 text-sm"
      />
      <BoutonEnvoi variante="secondaire" enCours="…">
        Encaisser
      </BoutonEnvoi>
    </form>
  )
}

/** Remise de la collecte au bénéficiaire du tour. */
export function VerserTour({
  asso,
  tourId,
  beneficiaire,
  collecte,
}: {
  asso: string
  tourId: string
  beneficiaire: string
  collecte: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(verserTour, null)

  return (
    <form action={action} className="space-y-3 border-t border-line px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="tourId" value={tourId} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <p className="text-sm text-ink-soft">
        {collecte} seront remis à {beneficiaire}. On ne verse que ce qui a été collecté — si
        des mises manquent, elles passent en retard et restent dues.
      </p>

      <BoutonEnvoi enCours="Versement…">Remettre la collecte</BoutonEnvoi>
    </form>
  )
}
