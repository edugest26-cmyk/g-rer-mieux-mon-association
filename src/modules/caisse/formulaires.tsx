'use client'

import { useActionState, useId, useState } from 'react'

import {
  RUBRIQUES_DEPENSE,
  RUBRIQUES_RECETTE,
  SENS,
  SENS_LIBELLES,
  TYPES_CAISSE,
  TYPE_CAISSE_LIBELLES,
  type Sens,
  type TypeCaisse,
} from '@core/enums'
import type { EtatFormulaire } from '@core/formulaire'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Champ, Saisie, Selection, cn } from '@core/ui/composants'
import { SaisieMontant } from '@core/ui/saisie-montant'
import {
  annulerMouvement,
  creerCaisse,
  enregistrerMouvement,
  transfererEntreCaisses,
} from '@modules/caisse/actions'

type Caisse = { id: string; nom: string; type: string }

/**
 * Saisie d'une opération.
 *
 * Le sens se choisit en premier et d'un seul appui : « c'est rentré » ou
 * « c'est sorti » est la première chose que le trésorier sait. Les rubriques
 * proposées changent alors, parce qu'on ne classe pas une recette comme une
 * dépense — mais le champ reste libre, aucune liste ne prévoira le carburant
 * de la moto du secrétaire.
 */
export function FormulaireOperation({
  asso,
  caisses,
  aujourdhui,
  caisseParDefaut,
}: {
  asso: string
  caisses: Caisse[]
  aujourdhui: string
  caisseParDefaut?: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(enregistrerMouvement, null)
  const [sens, setSens] = useState<Sens>('ENTREE')
  const listeId = useId()

  const rubriques = sens === 'ENTREE' ? RUBRIQUES_RECETTE : RUBRIQUES_DEPENSE

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="sens" value={sens} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="flex gap-2">
        {SENS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSens(s)}
            aria-pressed={sens === s}
            className={cn(
              'min-h-cible flex-1 rounded-lg border px-3 text-sm font-medium transition-colors',
              sens === s
                ? s === 'ENTREE'
                  ? 'border-transparent bg-positive text-signal-ink'
                  : 'border-transparent bg-danger text-signal-ink'
                : 'border-line-strong bg-surface text-ink-soft hover:bg-surface-muted',
            )}
          >
            {SENS_LIBELLES[s]}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Montant" erreur={etat?.champs?.montant}>
          <SaisieMontant etat={etat} name="montant" required />
        </Champ>

        <Champ label="Caisse" erreur={etat?.champs?.caisseId}>
          <Selection name="caisseId" defaultValue={caisseParDefaut ?? caisses[0]?.id ?? ''}>
            {caisses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </Selection>
        </Champ>

        <div className="sm:col-span-2">
          <Champ
            label="Objet de l’opération"
            erreur={etat?.champs?.libelle}
            aide="Ce qu’on lira au compte rendu : « location bâches assemblée », « don El Hadj Bah »."
          >
            <Saisie name="libelle" required maxLength={160} />
          </Champ>
        </div>

        <Champ label="Rubrique" aide="Suggestions, ou votre propre libellé.">
          {/* `list` : une liste qui aide sans enfermer. Une nomenclature
              imposée pousse à tout ranger dans « Divers », et le compte
              rendu n'apprend plus rien. */}
          <Saisie name="rubrique" list={listeId} />
          <datalist id={listeId}>
            {rubriques.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Champ>

        <Champ label="Date" erreur={etat?.champs?.date}>
          <Saisie type="date" name="date" defaultValue={aujourdhui} required />
        </Champ>

        <div className="sm:col-span-2">
          <Champ label="Référence" aide="Numéro de reçu, de transaction mobile money ou de chèque.">
            <Saisie name="reference" />
          </Champ>
        </div>
      </div>

      <BoutonEnvoi enCours="Enregistrement…">
        Enregistrer {sens === 'ENTREE' ? 'l’entrée' : 'la sortie'}
      </BoutonEnvoi>
    </form>
  )
}

/** Déplacement d'argent d'une caisse à l'autre. */
export function FormulaireTransfert({
  asso,
  caisses,
  aujourdhui,
}: {
  asso: string
  caisses: Caisse[]
  aujourdhui: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(transfererEntreCaisses, null)

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="De" erreur={etat?.champs?.sourceId}>
          <Selection name="sourceId" defaultValue={caisses[0]?.id ?? ''}>
            {caisses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ label="Vers" erreur={etat?.champs?.destinationId}>
          <Selection name="destinationId" defaultValue={caisses[1]?.id ?? ''}>
            {caisses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ label="Montant" erreur={etat?.champs?.montant}>
          <SaisieMontant etat={etat} name="montant" required />
        </Champ>

        <Champ
          label="Frais"
          erreur={etat?.champs?.frais}
          aide="Retrait ou dépôt mobile money. Sortie distincte, pour que l’arrivée corresponde au départ."
        >
          <SaisieMontant etat={etat} name="frais" placeholder="0" />
        </Champ>

        <Champ label="Date" erreur={etat?.champs?.date}>
          <Saisie type="date" name="date" defaultValue={aujourdhui} required />
        </Champ>
      </div>

      <BoutonEnvoi variante="secondaire" enCours="Transfert…">
        Transférer
      </BoutonEnvoi>
    </form>
  )
}

/** Ouverture d'une caisse. */
export function FormulaireNouvelleCaisse({
  asso,
  membres,
}: {
  asso: string
  membres: { id: string; nom: string }[]
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(creerCaisse, null)
  const [type, setType] = useState<TypeCaisse>('ESPECES')

  const bancaire = type === 'BANQUE'
  const mobile = type === 'ORANGE_MONEY' || type === 'MTN_MOMO'

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Nom" erreur={etat?.champs?.nom}>
          <Saisie name="nom" placeholder="Caisse espèces, Orange Money bureau…" required />
        </Champ>

        <Champ label="Type">
          <Selection
            name="type"
            value={type}
            onChange={(e) => setType(e.target.value as TypeCaisse)}
          >
            {TYPES_CAISSE.map((t) => (
              <option key={t} value={t}>
                {TYPE_CAISSE_LIBELLES[t]}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ
          label="Solde de départ"
          erreur={etat?.champs?.soldeInitial}
          aide="Ce qu’elle contient aujourd’hui, avant toute saisie."
        >
          <SaisieMontant etat={etat} name="soldeInitial" defaultValue="0" />
        </Champ>

        <Champ
          label="Détenteur"
          erreur={etat?.champs?.detenteurId}
          aide="Chez qui se trouve cet argent — une question qu’une assemblée pose vraiment."
        >
          <Selection name="detenteurId" defaultValue="">
            <option value="">Non précisé</option>
            {membres.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </Selection>
        </Champ>

        {bancaire ? (
          <>
            <Champ label="Banque">
              <Saisie name="banque" />
            </Champ>
            <Champ label="Numéro de compte">
              <Saisie name="numeroCompte" />
            </Champ>
          </>
        ) : null}

        {mobile ? (
          <div className="sm:col-span-2">
            <Champ label="Numéro du portefeuille">
              <Saisie name="telephone" type="tel" inputMode="tel" />
            </Champ>
          </div>
        ) : null}
      </div>

      <BoutonEnvoi variante="secondaire" enCours="Ouverture…">
        Ouvrir la caisse
      </BoutonEnvoi>
    </form>
  )
}

/**
 * Annulation d'une ligne du journal.
 *
 * Repliée, et le motif obligatoire : c'est ce motif qui, six mois plus tard,
 * explique l'écart à quelqu'un qui relit le cahier.
 */
export function AnnulerMouvement({ asso, mouvementId }: { asso: string; mouvementId: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(annulerMouvement, null)

  return (
    <details className="mt-1.5">
      <summary className="cursor-pointer list-none text-xs font-medium text-ink-faint hover:text-danger">
        Annuler
      </summary>

      <form action={action} className="mt-2 space-y-2 rounded-lg bg-surface-muted p-3">
        <input type="hidden" name="asso" value={asso} />
        <input type="hidden" name="mouvementId" value={mouvementId} />

        {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}

        <Champ label="Motif de l’annulation" erreur={etat?.champs?.motif}>
          <Saisie name="motif" placeholder="Saisie en double, montant erroné…" required />
        </Champ>

        <BoutonEnvoi variante="danger" enCours="…">
          Annuler l’opération
        </BoutonEnvoi>
      </form>
    </details>
  )
}
