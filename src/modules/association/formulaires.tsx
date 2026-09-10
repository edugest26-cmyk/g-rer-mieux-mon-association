'use client'

import { useActionState } from 'react'

import { NATURES, NATURE_LIBELLES, type Nature } from '@core/enums'
import type { EtatFormulaire } from '@core/formulaire'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Champ, Saisie, Selection, cn } from '@core/ui/composants'
import {
  archiverCategorie,
  basculerPack,
  changerDevise,
  changerNiveauComptable,
  creerCategorie,
  modifierAssociation,
} from '@modules/association/actions'

export type ValeursAssociation = {
  nom: string
  denomination: string
  nature: string
  email: string
  telephone: string
  telephone2: string
  siteWeb: string
  adresse: string
  quartier: string
  commune: string
  prefecture: string
  region: string
  numeroRecepisse: string
  dateRecepisse: string
  numeroAgrement: string
  nif: string
}

export function FormulaireAssociation({
  asso,
  valeurs,
}: {
  asso: string
  valeurs: ValeursAssociation
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(modifierAssociation, null)

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Nom courant" erreur={etat?.champs?.nom}>
          <Saisie name="nom" defaultValue={valeurs.nom} required />
        </Champ>

        <Champ label="Dénomination officielle" aide="Telle qu’elle figure sur le récépissé.">
          <Saisie name="denomination" defaultValue={valeurs.denomination} />
        </Champ>

        <div className="sm:col-span-2">
          <Champ
            label="Nature"
            aide="Détermine les modules proposés, jamais ceux que vous pouvez activer."
          >
            <Selection name="nature" defaultValue={valeurs.nature}>
              {NATURES.map((n) => (
                <option key={n} value={n}>
                  {NATURE_LIBELLES[n as Nature]}
                </option>
              ))}
            </Selection>
          </Champ>
        </div>

        <Champ label="Téléphone">
          <Saisie name="telephone" type="tel" inputMode="tel" defaultValue={valeurs.telephone} />
        </Champ>

        <Champ label="Second numéro" aide="Souvent une ligne par opérateur.">
          <Saisie name="telephone2" type="tel" inputMode="tel" defaultValue={valeurs.telephone2} />
        </Champ>

        <Champ label="Adresse e-mail" erreur={etat?.champs?.email}>
          <Saisie name="email" type="email" defaultValue={valeurs.email} />
        </Champ>

        <Champ label="Site web">
          <Saisie name="siteWeb" defaultValue={valeurs.siteWeb} />
        </Champ>

        <div className="sm:col-span-2">
          <Champ label="Adresse">
            <Saisie name="adresse" defaultValue={valeurs.adresse} />
          </Champ>
        </div>

        <Champ label="Quartier">
          <Saisie name="quartier" defaultValue={valeurs.quartier} />
        </Champ>

        <Champ label="Commune">
          <Saisie name="commune" defaultValue={valeurs.commune} />
        </Champ>

        <Champ label="Préfecture">
          <Saisie name="prefecture" defaultValue={valeurs.prefecture} />
        </Champ>

        <Champ label="Région">
          <Saisie name="region" defaultValue={valeurs.region} />
        </Champ>

        <Champ
          label="Numéro de récépissé"
          aide="Facultatif : beaucoup d’associations fonctionnent avant d’être déclarées."
        >
          <Saisie name="numeroRecepisse" defaultValue={valeurs.numeroRecepisse} />
        </Champ>

        <Champ label="Date du récépissé" erreur={etat?.champs?.dateRecepisse}>
          <Saisie type="date" name="dateRecepisse" defaultValue={valeurs.dateRecepisse} />
        </Champ>

        <Champ label="Numéro d’agrément">
          <Saisie name="numeroAgrement" defaultValue={valeurs.numeroAgrement} />
        </Champ>

        <Champ label="NIF">
          <Saisie name="nif" defaultValue={valeurs.nif} />
        </Champ>
      </div>

      <BoutonEnvoi enCours="Enregistrement…">Enregistrer</BoutonEnvoi>
    </form>
  )
}

/**
 * Interrupteur d'un module.
 *
 * Désactiver ferme l'écran et retire l'entrée de menu, sans rien détruire —
 * une association qui ne fait pas de tontine n'a pas à la voir, et pourra
 * l'activer le jour où elle s'y met.
 */
export function InterrupteurPack({
  asso,
  cle,
  nom,
  description,
  actif,
  suggere,
}: {
  asso: string
  cle: string
  nom: string
  description: string
  actif: boolean
  suggere: boolean
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(basculerPack, null)

  return (
    <form action={action} className="px-4 py-3.5 sm:px-5">
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="pack" value={cle} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-medium text-ink">
            {nom}
            {suggere && !actif ? (
              <span className="ml-2 text-xs font-normal text-brand">
                conseillé pour votre type d&apos;association
              </span>
            ) : null}
          </p>
          <p className="mt-0.5 text-sm text-ink-faint">{description}</p>
        </div>

        <div className="shrink-0">
          <BoutonEnvoi variante={actif ? 'secondaire' : 'principal'} enCours="…">
            {actif ? 'Désactiver' : 'Activer'}
          </BoutonEnvoi>
        </div>
      </div>
    </form>
  )
}

/** Choix du niveau de comptabilité. */
export function ChoixComptabilite({ asso, niveau }: { asso: string; niveau: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(changerNiveauComptable, null)

  const options = [
    {
      valeur: 'CAISSE',
      titre: 'Livre de caisse',
      texte:
        'Ce qui entre, ce qui sort, ce qui reste. Suffit à la très grande majorité des associations.',
    },
    {
      valeur: 'SYSCOHADA',
      titre: 'SYSCOHADA',
      texte:
        'Partie double sur le plan comptable OHADA. Nécessaire dès qu’un bailleur ou un commissaire aux comptes l’exige. Se superpose au livre de caisse sans le remplacer.',
    },
  ]

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.valeur}
            className={cn(
              'cursor-pointer rounded-lg border p-3.5 transition-colors',
              niveau === o.valeur
                ? 'border-brand bg-brand-soft'
                : 'border-line-strong hover:bg-surface-muted',
            )}
          >
            <span className="flex items-start gap-2.5">
              <input
                type="radio"
                name="niveauComptable"
                value={o.valeur}
                defaultChecked={niveau === o.valeur}
                className="mt-0.5 h-4 w-4 shrink-0 text-brand focus:ring-brand"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">{o.titre}</span>
                <span className="mt-0.5 block text-xs text-ink-soft">{o.texte}</span>
              </span>
            </span>
          </label>
        ))}
      </div>

      <BoutonEnvoi variante="secondaire" enCours="…">
        Appliquer
      </BoutonEnvoi>
    </form>
  )
}

/** Changement de devise — refusé dès qu'il existe des montants. */
export function ChoixDevise({
  asso,
  devise,
  verrouille,
}: {
  asso: string
  devise: string
  verrouille: boolean
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(changerDevise, null)

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      {verrouille ? (
        <p className="text-sm text-ink-soft">
          Des montants sont déjà enregistrés : la devise est figée. Les sommes sont stockées en
          unité mineure, et en changer les réinterpréterait sans les convertir — 50 000 GNF
          deviendraient 500,00 €.
        </p>
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Champ label="Devise">
              <Selection name="devise" defaultValue={devise}>
                <option value="GNF">Franc guinéen (GNF)</option>
                <option value="XOF">Franc CFA (XOF)</option>
                <option value="EUR">Euro (EUR)</option>
                <option value="USD">Dollar (USD)</option>
              </Selection>
            </Champ>
          </div>
          <BoutonEnvoi variante="secondaire" enCours="…">
            Changer
          </BoutonEnvoi>
        </div>
      )}
    </form>
  )
}

/** Création d'une catégorie de membres. */
export function FormulaireCategorie({ asso }: { asso: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(creerCategorie, null)

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Nom" erreur={etat?.champs?.nom}>
          <Saisie name="nom" placeholder="Membre actif" required />
        </Champ>

        <Champ label="Code" erreur={etat?.champs?.code} aide="Court, sans espace : ACTIF, HONNEUR.">
          <Saisie name="code" placeholder="ACTIF" required />
        </Champ>

        <div className="sm:col-span-2">
          <Champ label="Description">
            <Saisie name="description" />
          </Champ>
        </div>
      </div>

      <div className="space-y-2">
        <label className="flex min-h-cible cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            name="droitDeVote"
            defaultChecked
            className="h-5 w-5 shrink-0 rounded border-line-strong text-brand focus:ring-brand"
          />
          <span className="text-sm text-ink">
            Compte dans le quorum et vote en assemblée
            <span className="mt-0.5 block text-xs text-ink-faint">
              À décocher pour les membres d&apos;honneur ou les sympathisants, selon vos statuts.
            </span>
          </span>
        </label>

        <label className="flex min-h-cible cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            name="exemptCotisation"
            className="h-5 w-5 shrink-0 rounded border-line-strong text-brand focus:ring-brand"
          />
          <span className="text-sm text-ink">
            Dispensé de cotisation
            <span className="mt-0.5 block text-xs text-ink-faint">
              L&apos;émission mensuelle les ignore au lieu de les facturer à zéro.
            </span>
          </span>
        </label>
      </div>

      <BoutonEnvoi variante="secondaire" enCours="Création…">
        Créer la catégorie
      </BoutonEnvoi>
    </form>
  )
}

export function ArchiverCategorie({
  asso,
  categorieId,
  archivee,
}: {
  asso: string
  categorieId: string
  archivee: boolean
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(archiverCategorie, null)

  return (
    <form action={action}>
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="categorieId" value={categorieId} />
      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      <BoutonEnvoi variante="discret" enCours="…" className="text-xs">
        {archivee ? 'Remettre en service' : 'Archiver'}
      </BoutonEnvoi>
    </form>
  )
}
