'use client'

import { useActionState } from 'react'

import {
  EVENEMENTS_ENTRAIDE,
  EVENEMENT_ENTRAIDE_LIBELLES,
  LIENS_PARENTE,
  LIEN_PARENTE_LIBELLES,
  MOYENS,
  MOYEN_LIBELLES,
  type EvenementEntraide,
  type LienParente,
  type Moyen,
} from '@core/enums'
import type { EtatFormulaire } from '@core/formulaire'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Champ, Saisie, Selection, ZoneTexte } from '@core/ui/composants'
import { SaisieMontant } from '@core/ui/saisie-montant'
import {
  appelerContributions,
  creerBaremeEntraide,
  declarerEvenement,
  deciderEvenement,
  encaisserContribution,
  verserAide,
} from '@modules/entraide/actions'

type Caisse = { id: string; nom: string; type: string }

/**
 * Déclaration d'un événement.
 *
 * L'ordre des questions suit celle qu'on pose au téléphone : à qui
 * est-ce arrivé, quoi, à quel proche, quand.
 */
export function FormulaireDeclaration({
  asso,
  membres,
  aujourdhui,
}: {
  asso: string
  membres: { id: string; nom: string }[]
  aujourdhui: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(declarerEvenement, null)

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Membre concerné" erreur={etat?.champs?.membreId}>
          <Selection name="membreId" defaultValue="" required>
            <option value="">Choisir…</option>
            {membres.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ label="Événement">
          <Selection name="evenement" defaultValue="DECES">
            {EVENEMENTS_ENTRAIDE.map((e) => (
              <option key={e} value={e}>
                {EVENEMENT_ENTRAIDE_LIBELLES[e as EvenementEntraide]}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ
          label="Lien de parenté"
          aide="L’aide pour le décès d’un parent diffère souvent de celle d’un cousin."
        >
          <Selection name="lienParente" defaultValue="MEMBRE">
            {LIENS_PARENTE.map((l) => (
              <option key={l} value={l}>
                {LIEN_PARENTE_LIBELLES[l as LienParente]}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ label="Personne concernée" aide="Si ce n’est pas le membre lui-même.">
          <Saisie name="concerne" placeholder="Nom du proche" />
        </Champ>

        <Champ label="Date de l’événement" erreur={etat?.champs?.survenuLe}>
          <Saisie type="date" name="survenuLe" defaultValue={aujourdhui} required />
        </Champ>

        <div className="sm:col-span-2">
          <Champ label="Précisions">
            <ZoneTexte name="description" className="min-h-16" />
          </Champ>
        </div>
      </div>

      <BoutonEnvoi enCours="Enregistrement…">Déclarer l&apos;événement</BoutonEnvoi>
    </form>
  )
}

/**
 * Décision du bureau : valider avec un montant, ou refuser avec un motif.
 *
 * Les deux dans un même formulaire, parce que c'est une seule délibération.
 */
export function DecisionEvenement({
  asso,
  evenementId,
  montantPropose,
}: {
  asso: string
  evenementId: string
  montantPropose: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(deciderEvenement, null)

  return (
    <form action={action} className="space-y-3 border-t border-line px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="evenementId" value={evenementId} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ
          label="Montant retenu"
          erreur={etat?.champs?.montant}
          aide="Le barème est une référence votée, pas un automatisme."
        >
          <SaisieMontant etat={etat} name="montant" defaultValue={montantPropose} />
        </Champ>

        <Champ label="Motif" aide="Obligatoire en cas de refus." erreur={etat?.champs?.motif}>
          <Saisie name="motif" placeholder="Délai de carence non écoulé…" />
        </Champ>
      </div>

      <div className="flex flex-wrap gap-2">
        <BoutonEnvoi name="decision" value="VALIDE" enCours="…">
          Valider l&apos;aide
        </BoutonEnvoi>
        <BoutonEnvoi variante="discret" name="decision" value="REFUSE" enCours="…">
          Refuser
        </BoutonEnvoi>
      </div>
    </form>
  )
}

/** Versement de l'aide au membre. */
export function FormulaireVersement({
  asso,
  evenementId,
  caisses,
  montant,
  aujourdhui,
}: {
  asso: string
  evenementId: string
  caisses: Caisse[]
  montant: string
  aujourdhui: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(verserAide, null)

  return (
    <form action={action} className="space-y-3 border-t border-line px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="evenementId" value={evenementId} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Champ label="Montant versé" erreur={etat?.champs?.montant}>
          <SaisieMontant etat={etat} name="montant" defaultValue={montant} />
        </Champ>

        <Champ label="Caisse" erreur={etat?.champs?.caisseId}>
          <Selection name="caisseId" defaultValue={caisses[0]?.id ?? ''}>
            {caisses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ label="Date" erreur={etat?.champs?.date}>
          <Saisie type="date" name="date" defaultValue={aujourdhui} required />
        </Champ>
      </div>

      <BoutonEnvoi enCours="Versement…">Verser l&apos;aide</BoutonEnvoi>
    </form>
  )
}

/** Appel de la contribution exceptionnelle auprès des autres membres. */
export function FormulaireContributions({
  asso,
  evenementId,
  montantPropose,
}: {
  asso: string
  evenementId: string
  montantPropose: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(appelerContributions, null)

  return (
    <form action={action} className="space-y-3 border-t border-line px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="evenementId" value={evenementId} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-40 flex-1">
          <Champ
            label="Part demandée à chaque membre"
            erreur={etat?.champs?.montant}
            aide="Le bénéficiaire en est exclu ; relancer l’appel ne double la part de personne."
          >
            <SaisieMontant etat={etat} name="montant" defaultValue={montantPropose} />
          </Champ>
        </div>
        <BoutonEnvoi variante="secondaire" enCours="Appel…">
          Appeler la contribution
        </BoutonEnvoi>
      </div>
    </form>
  )
}

/** Encaisse la part d'un membre. */
export function EncaisserContribution({
  asso,
  contributionId,
  caisses,
  restant,
}: {
  asso: string
  contributionId: string
  caisses: Caisse[]
  restant: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(encaisserContribution, null)

  return (
    <details className="mt-1.5">
      <summary className="cursor-pointer list-none text-xs font-medium text-brand hover:underline">
        Encaisser sa part
      </summary>

      <form action={action} className="mt-2 space-y-2 rounded-lg bg-surface-muted p-3">
        <input type="hidden" name="asso" value={asso} />
        <input type="hidden" name="contributionId" value={contributionId} />

        {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}

        <div className="grid gap-2 sm:grid-cols-3">
          <Champ label="Montant" erreur={etat?.champs?.montant}>
            <SaisieMontant etat={etat} name="montant" defaultValue={restant} />
          </Champ>

          <Champ label="Moyen">
            <Selection name="moyen" defaultValue="ESPECES">
              {MOYENS.map((m) => (
                <option key={m} value={m}>
                  {MOYEN_LIBELLES[m as Moyen]}
                </option>
              ))}
            </Selection>
          </Champ>

          <Champ label="Caisse">
            <Selection name="caisseId" defaultValue={caisses[0]?.id ?? ''}>
              {caisses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </Selection>
          </Champ>
        </div>

        <BoutonEnvoi variante="secondaire" enCours="…">
          Encaisser
        </BoutonEnvoi>
      </form>
    </details>
  )
}

/** Barème voté en assemblée. */
export function FormulaireBaremeEntraide({ asso }: { asso: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(creerBaremeEntraide, null)

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Événement">
          <Selection name="evenement" defaultValue="DECES">
            {EVENEMENTS_ENTRAIDE.map((e) => (
              <option key={e} value={e}>
                {EVENEMENT_ENTRAIDE_LIBELLES[e as EvenementEntraide]}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ label="Lien de parenté">
          <Selection name="lienParente" defaultValue="SANS_OBJET">
            {LIENS_PARENTE.map((l) => (
              <option key={l} value={l}>
                {LIEN_PARENTE_LIBELLES[l as LienParente]}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ label="Aide versée au membre" erreur={etat?.champs?.montantAide}>
          <SaisieMontant etat={etat} name="montantAide" defaultValue="0" />
        </Champ>

        <Champ
          label="Contribution par membre"
          erreur={etat?.champs?.contributionParMembre}
          aide="Zéro si l’association puise seulement dans sa caisse."
        >
          <SaisieMontant etat={etat} name="contributionParMembre" defaultValue="0" />
        </Champ>

        <Champ
          label="Délai de carence (mois)"
          aide="Ancienneté minimale pour en bénéficier. Protège la caisse d’une adhésion opportuniste."
        >
          <Saisie name="carenceMois" inputMode="numeric" defaultValue="0" />
        </Champ>

        <Champ label="Libellé">
          <Saisie name="libelle" placeholder="Décès d’un parent direct" />
        </Champ>
      </div>

      <BoutonEnvoi variante="secondaire" enCours="Enregistrement…">
        Enregistrer le barème
      </BoutonEnvoi>
    </form>
  )
}
