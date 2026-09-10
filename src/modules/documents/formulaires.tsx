'use client'

import { useActionState } from 'react'

import {
  TYPES_DOCUMENT,
  TYPE_DOCUMENT_LIBELLES,
  VISIBILITES,
  VISIBILITE_LIBELLES,
  type TypeDocument,
  type Visibilite,
} from '@core/enums'
import type { EtatFormulaire } from '@core/formulaire'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Champ, Saisie, Selection } from '@core/ui/composants'
import { archiverDocument, creerDossier, enregistrerDocument } from '@modules/documents/actions'

/**
 * Enregistrement d'un document.
 *
 * Le champ central est un **lien**, pas un fichier : rien n'est hébergé ici.
 * Le dire clairement vaut mieux qu'un bouton d'envoi qui perdrait les pièces.
 */
export function FormulaireDocument({
  asso,
  dossiers,
}: {
  asso: string
  dossiers: { id: string; nom: string }[]
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(enregistrerDocument, null)

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Nom du document" erreur={etat?.champs?.nom}>
          <Saisie name="nom" placeholder="Statuts de l’association" required />
        </Champ>

        <Champ label="Nature">
          <Selection name="type" defaultValue="AUTRE">
            {TYPES_DOCUMENT.map((t) => (
              <option key={t} value={t}>
                {TYPE_DOCUMENT_LIBELLES[t as TypeDocument]}
              </option>
            ))}
          </Selection>
        </Champ>

        <div className="sm:col-span-2">
          <Champ
            label="Lien vers le document"
            erreur={etat?.champs?.fichierUrl}
            aide="Adresse d’un partage Drive, d’un espace de stockage ou d’une page. Le fichier reste là où il est."
          >
            <Saisie
              name="fichierUrl"
              type="url"
              inputMode="url"
              placeholder="https://…"
              required
            />
          </Champ>
        </div>

        <Champ label="Dossier" erreur={etat?.champs?.dossierId}>
          <Selection name="dossierId" defaultValue="">
            <option value="">Sans dossier</option>
            {dossiers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nom}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ label="Ouvert à">
          <Selection name="visibilite" defaultValue="BUREAU">
            {VISIBILITES.map((v) => (
              <option key={v} value={v}>
                {VISIBILITE_LIBELLES[v as Visibilite]}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ
          label="Échéance"
          erreur={etat?.champs?.expireLe}
          aide="Agrément, assurance, convention : la date à surveiller."
        >
          <Saisie type="date" name="expireLe" />
        </Champ>

        <Champ label="Description">
          <Saisie name="description" />
        </Champ>
      </div>

      <BoutonEnvoi enCours="Enregistrement…">Enregistrer le document</BoutonEnvoi>
    </form>
  )
}

export function FormulaireDossier({ asso }: { asso: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(creerDossier, null)

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-44 flex-1">
          <Champ label="Nom du dossier" erreur={etat?.champs?.nom}>
            <Saisie name="nom" placeholder="Assemblées générales" required />
          </Champ>
        </div>
        <BoutonEnvoi variante="secondaire" enCours="…">
          Créer le dossier
        </BoutonEnvoi>
      </div>
    </form>
  )
}

export function ArchiverDocument({
  asso,
  documentId,
  archive,
}: {
  asso: string
  documentId: string
  archive: boolean
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(archiverDocument, null)

  return (
    <form action={action}>
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="documentId" value={documentId} />
      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      <BoutonEnvoi variante="discret" enCours="…" className="text-xs">
        {archive ? 'Désarchiver' : 'Archiver'}
      </BoutonEnvoi>
    </form>
  )
}
