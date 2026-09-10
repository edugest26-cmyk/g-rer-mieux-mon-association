'use client'

import { useActionState, useState } from 'react'

import { TYPES_MEMBRE, TYPE_MEMBRE_LIBELLES, type TypeMembre } from '@core/enums'
import type { EtatFormulaire } from '@core/formulaire'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Carte, Champ, Saisie, Selection, ZoneTexte, cn } from '@core/ui/composants'
import { ChampPhoto } from '@modules/membres/champ-photo'
import type { ValeursMembre } from '@modules/membres/valeurs'

/**
 * Fiche d'un membre, en création comme en modification.
 *
 * L'ordre des blocs suit la conversation qu'on a en s'inscrivant : qui
 * êtes-vous, comment vous joindre, à quel titre entrez-vous, d'où venez-vous.
 * Seuls le nom et le numéro d'adhérent sont exigés — on inscrit quelqu'un
 * un dimanche d'assemblée, on complète sa fiche plus tard.
 */
export function FormulaireMembre({
  asso,
  action,
  valeurs,
  categories,
  intitule,
}: {
  asso: string
  action: (etat: EtatFormulaire, donnees: FormData) => Promise<EtatFormulaire>
  valeurs: ValeursMembre
  categories: { id: string; nom: string }[]
  intitule: string
}) {
  const [etat, envoyer] = useActionState<EtatFormulaire, FormData>(action, null)
  const [type, setType] = useState<TypeMembre>(valeurs.type as TypeMembre)
  const morale = type === 'MORALE'

  return (
    <form action={envoyer} className="space-y-4">
      <input type="hidden" name="asso" value={asso} />
      {valeurs.id ? <input type="hidden" name="membreId" value={valeurs.id} /> : null}
      <input type="hidden" name="type" value={type} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <Carte className="px-4 py-4 sm:px-5">
        <h2 className="text-sm font-semibold text-ink">Identité</h2>

        {/* Une association compte parfois parmi ses membres un groupement ou
            une entreprise : le formulaire change alors de questions. */}
        <div className="mt-3 flex gap-2">
          {TYPES_MEMBRE.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              aria-pressed={type === t}
              className={cn(
                'min-h-cible flex-1 rounded-lg border px-3 text-sm font-medium transition-colors',
                type === t
                  ? 'border-transparent bg-brand text-brand-ink'
                  : 'border-line-strong bg-surface text-ink-soft hover:bg-surface-muted',
              )}
            >
              {TYPE_MEMBRE_LIBELLES[t]}
            </button>
          ))}
        </div>

        {etat?.champs?.type ? (
          <p className="mt-1.5 text-xs text-danger">{etat.champs.type}</p>
        ) : null}

        {/* La photo n'a de sens que pour une personne : une structure
            membre n'a pas de visage, et le cadre resterait vide sur sa
            carte, où les initiales font mieux l'affaire. */}
        {morale ? null : (
          <div className="mt-4 border-t border-line pt-4">
            <ChampPhoto valeurInitiale={valeurs.photoUrl} />
          </div>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {morale ? (
            <div className="sm:col-span-2">
              <Champ label="Nom de la structure" erreur={etat?.champs?.denomination}>
                <Saisie name="denomination" defaultValue={valeurs.denomination} required />
              </Champ>
            </div>
          ) : (
            <>
              <Champ label="Civilité">
                <Selection name="civilite" defaultValue={valeurs.civilite}>
                  <option value="">—</option>
                  <option value="M.">M.</option>
                  <option value="Mme">Mme</option>
                  <option value="Dr">Dr</option>
                  <option value="El Hadj">El Hadj</option>
                  <option value="Hadja">Hadja</option>
                </Selection>
              </Champ>

              <Champ label="Prénom">
                <Saisie name="prenom" defaultValue={valeurs.prenom} autoComplete="given-name" />
              </Champ>

              <Champ label="Nom" erreur={etat?.champs?.nom}>
                <Saisie
                  name="nom"
                  defaultValue={valeurs.nom}
                  autoComplete="family-name"
                  required
                />
              </Champ>

              <Champ label="Profession">
                <Saisie name="profession" defaultValue={valeurs.profession} />
              </Champ>

              <Champ label="Date de naissance">
                <Saisie type="date" name="dateNaissance" defaultValue={valeurs.dateNaissance} />
              </Champ>

              <Champ label="Genre">
                <Selection name="genre" defaultValue={valeurs.genre}>
                  <option value="">—</option>
                  <option value="M">Masculin</option>
                  <option value="F">Féminin</option>
                </Selection>
              </Champ>
            </>
          )}
        </div>
      </Carte>

      <Carte className="px-4 py-4 sm:px-5">
        <h2 className="text-sm font-semibold text-ink">Contact</h2>
        <p className="mt-0.5 text-sm text-ink-faint">
          Le téléphone suffit : convocations, relances et mobile money passent par lui.
        </p>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Champ label="Téléphone" erreur={etat?.champs?.telephone} aide="Par exemple 622 00 00 01">
            <Saisie
              name="telephone"
              type="tel"
              inputMode="tel"
              defaultValue={valeurs.telephone}
              autoComplete="tel"
            />
          </Champ>

          <Champ label="Second numéro">
            <Saisie name="telephone2" type="tel" inputMode="tel" defaultValue={valeurs.telephone2} />
          </Champ>

          <Champ
            label="Numéro mobile money"
            aide="À renseigner seulement s'il diffère du numéro principal."
          >
            <Saisie
              name="telephoneMobileMoney"
              type="tel"
              inputMode="tel"
              defaultValue={valeurs.telephoneMobileMoney}
            />
          </Champ>

          <Champ label="Adresse e-mail" erreur={etat?.champs?.email}>
            <Saisie name="email" type="email" defaultValue={valeurs.email} autoComplete="email" />
          </Champ>
        </div>

        {/* Personne à prévenir.
            Séparée des numéros du membre : ce n'est pas lui qu'on joint, et
            confondre les deux le jour où il faut appeler serait grave. */}
        <div className="mt-5 border-t border-line pt-4">
          <h3 className="text-sm font-medium text-ink">Personne à prévenir</h3>
          <p className="mt-0.5 text-sm text-ink-faint">
            Figure au dos de sa carte. C&apos;est ce qu&apos;on cherche en premier le jour
            où il arrive quelque chose.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Champ label="Nom">
              <Saisie name="contactUrgenceNom" defaultValue={valeurs.contactUrgenceNom} />
            </Champ>

            <Champ label="Lien" aide="Épouse, frère, voisin…">
              <Saisie name="contactUrgenceLien" defaultValue={valeurs.contactUrgenceLien} />
            </Champ>

            <Champ label="Son téléphone">
              <Saisie
                name="contactUrgenceTelephone"
                type="tel"
                inputMode="tel"
                defaultValue={valeurs.contactUrgenceTelephone}
              />
            </Champ>
          </div>
        </div>
      </Carte>

      <Carte className="px-4 py-4 sm:px-5">
        <h2 className="text-sm font-semibold text-ink">Dans l&apos;association</h2>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Champ
            label="Numéro d&apos;adhérent"
            erreur={etat?.champs?.numero}
            aide="Proposé automatiquement, modifiable."
          >
            <Saisie name="numero" defaultValue={valeurs.numero} required />
          </Champ>

          <Champ
            label="Catégorie"
            erreur={etat?.champs?.categorieId}
            aide="Détermine le barème de cotisation et le droit de vote."
          >
            <Selection name="categorieId" defaultValue={valeurs.categorieId}>
              <option value="">Aucune</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </Selection>
          </Champ>
        </div>
      </Carte>

      <Carte className="px-4 py-4 sm:px-5">
        <h2 className="text-sm font-semibold text-ink">Origine et résidence</h2>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Champ
            label="Village ou localité d&apos;origine"
            aide="Souvent le lien fondateur d&apos;une association de ressortissants."
          >
            <Saisie name="villageOrigine" defaultValue={valeurs.villageOrigine} />
          </Champ>

          <Champ label="Quartier">
            <Saisie name="quartier" defaultValue={valeurs.quartier} />
          </Champ>

          <Champ label="Commune">
            <Saisie name="commune" defaultValue={valeurs.commune} />
          </Champ>

          <Champ label="Préfecture">
            <Saisie name="prefecture" defaultValue={valeurs.prefecture} />
          </Champ>
        </div>
      </Carte>

      <Carte className="px-4 py-4 sm:px-5">
        <h2 className="text-sm font-semibold text-ink">Accord du membre</h2>
        <p className="mt-0.5 text-sm text-ink-faint">
          C&apos;est la fiche d&apos;une personne, pas une ligne de tableur.
        </p>

        <div className="mt-3 space-y-2.5">
          <Case
            nom="accepteMessages"
            defaut={valeurs.accepteMessages}
            libelle="Accepte de recevoir convocations et relances"
          />
          <Case
            nom="accepteImage"
            defaut={valeurs.accepteImage}
            libelle="Accepte que sa photo soit utilisée par l&apos;association"
          />
        </div>

        <div className="mt-4">
          <Champ label="Notes internes" aide="Visibles par le bureau seulement.">
            <ZoneTexte name="notes" defaultValue={valeurs.notes} />
          </Champ>
        </div>
      </Carte>

      <div className="flex justify-end">
        <BoutonEnvoi enCours="Enregistrement…">{intitule}</BoutonEnvoi>
      </div>
    </form>
  )
}

function Case({ nom, defaut, libelle }: { nom: string; defaut: boolean; libelle: string }) {
  return (
    <label className="flex min-h-cible cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        name={nom}
        defaultChecked={defaut}
        className="h-5 w-5 shrink-0 rounded border-line-strong text-brand focus:ring-brand"
      />
      <span className="text-sm text-ink">{libelle}</span>
    </label>
  )
}
