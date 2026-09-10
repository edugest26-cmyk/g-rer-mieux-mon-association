import type { Metadata } from 'next'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import {
  TYPE_DOCUMENT_LIBELLES,
  VISIBILITE_LIBELLES,
  type TypeDocument,
  type Visibilite,
} from '@core/enums'
import { formatDate, formatDateCourte } from '@core/format'
import {
  Carte,
  EnteteCarte,
  EntetePage,
  EtatVide,
  Indicateur,
  Pastille,
} from '@core/ui/composants'
import {
  ArchiverDocument,
  FormulaireDocument,
  FormulaireDossier,
} from '@modules/documents/formulaires'

export const metadata: Metadata = { title: 'Documents' }

/** Une échéance à moins de deux mois mérite qu'on s'en occupe maintenant. */
const ALERTE_JOURS = 60

export default async function PageDocuments(props: PageProps<'/[asso]/documents'>) {
  const { asso } = await props.params
  const { association, peut, adhesion } = await exigerPermission(asso, 'documents.lire')
  const peutEcrire = peut('documents.ecrire')

  /*
    Visibilité.

    Le bureau voit tout ; un membre ordinaire ne voit que ce qui lui est
    ouvert. Un contrat ou une facture n'a pas à circuler avant qu'on ait
    décidé de le partager — et le filtre se fait ici, pas à l'affichage,
    pour qu'aucune donnée non destinée au lecteur ne quitte le serveur.
  */
  const duBureau = ['PRESIDENT', 'SECRETAIRE', 'TRESORIER', 'COMMISSAIRE'].includes(adhesion.role)
  const filtreVisibilite = duBureau ? {} : { visibilite: { in: ['MEMBRES', 'PUBLIC'] } }

  const bientot = new Date()
  bientot.setDate(bientot.getDate() + ALERTE_JOURS)

  const [dossiers, documents, echeances] = await Promise.all([
    db.dossierDocument.findMany({
      where: { associationId: association.id },
      orderBy: { position: 'asc' },
      select: { id: true, nom: true, _count: { select: { documents: true } } },
    }),
    db.document.findMany({
      where: { associationId: association.id, ...filtreVisibilite },
      orderBy: [{ archiveLe: 'asc' }, { creeLe: 'desc' }],
      take: 100,
      select: {
        id: true,
        nom: true,
        description: true,
        type: true,
        fichierUrl: true,
        visibilite: true,
        expireLe: true,
        archiveLe: true,
        creeLe: true,
        dossier: { select: { id: true, nom: true } },
      },
    }),
    db.document.findMany({
      where: {
        associationId: association.id,
        archiveLe: null,
        expireLe: { not: null, lte: bientot },
        ...filtreVisibilite,
      },
      orderBy: { expireLe: 'asc' },
      select: { id: true, nom: true, expireLe: true },
    }),
  ])

  const actifs = documents.filter((d) => !d.archiveLe)
  const maintenant = new Date()

  return (
    <>
      <EntetePage
        titre="Documents"
        description="Statuts, récépissé, procès-verbaux — ce qu’il faut pouvoir retrouver le jour où on le demande."
      />

      <Carte className="mb-4 border-line px-4 py-3.5 sm:px-5">
        <p className="text-sm text-ink-soft">
          Les fichiers ne sont pas hébergés ici : on enregistre <strong>où</strong> ils se
          trouvent, avec leur nature, à qui ils sont ouverts et leur date d&apos;expiration.
          C&apos;est cette dernière qui compte le plus — un agrément périmé se découvre
          d&apos;ordinaire le jour où l&apos;on en a besoin.
        </p>
      </Carte>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Indicateur
          libelle="Documents"
          valeur={actifs.length}
          precision={`${dossiers.length} dossier${dossiers.length > 1 ? 's' : ''}`}
        />
        <Indicateur
          libelle="Échéances proches"
          valeur={echeances.length}
          precision={`Dans les ${ALERTE_JOURS} jours`}
          ton={echeances.length > 0 ? 'attention' : 'positif'}
        />
        <Indicateur
          libelle="Ouverts aux membres"
          valeur={actifs.filter((d) => d.visibilite !== 'BUREAU').length}
          precision="Le reste reste au bureau"
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {echeances.length > 0 ? (
        <Carte className="mt-4 border-warning/40 bg-warning-soft">
          <div className="px-4 py-3.5 sm:px-5">
            <h2 className="text-sm font-semibold text-warning">À renouveler</h2>
            <ul className="mt-2 space-y-1">
              {echeances.map((d) => (
                <li key={d.id} className="text-sm text-warning">
                  {d.nom} —{' '}
                  {d.expireLe && d.expireLe < maintenant
                    ? `expiré depuis le ${formatDateCourte(d.expireLe)}`
                    : `expire le ${formatDate(d.expireLe!)}`}
                </li>
              ))}
            </ul>
          </div>
        </Carte>
      ) : null}

      {peutEcrire ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Carte>
            <EnteteCarte titre="Enregistrer un document" />
            <FormulaireDocument asso={asso} dossiers={dossiers} />
          </Carte>

          <Carte className="self-start">
            <EnteteCarte
              titre="Dossiers"
              description="Pour ranger : assemblées générales, contrats, pièces administratives."
            />
            {dossiers.length > 0 ? (
              <ul className="divide-y divide-line">
                {dossiers.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5"
                  >
                    <span className="truncate text-sm text-ink">{d.nom}</span>
                    <span className="tabular shrink-0 text-xs text-ink-faint">
                      {d._count.documents} document{d._count.documents > 1 ? 's' : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="border-t border-line">
              <FormulaireDossier asso={asso} />
            </div>
          </Carte>
        </div>
      ) : null}

      <Carte className="mt-4">
        <EnteteCarte titre="Tous les documents" description="Les archivés en fin de liste." />

        {documents.length === 0 ? (
          <EtatVide
            titre="Aucun document"
            description="Commencez par les statuts et le récépissé : ce sont ceux qu’on redemande le plus."
          />
        ) : (
          <ul className="divide-y divide-line">
            {documents.map((d) => {
              const expire = d.expireLe !== null && d.expireLe < maintenant

              return (
                <li key={d.id} className="px-4 py-3 sm:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <a
                        href={d.fichierUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`truncate font-medium hover:underline ${
                          d.archiveLe ? 'text-ink-faint' : 'text-brand'
                        }`}
                      >
                        {d.nom}
                      </a>
                      <p className="truncate text-xs text-ink-faint">
                        {TYPE_DOCUMENT_LIBELLES[d.type as TypeDocument] ?? d.type}
                        {d.dossier ? ` · ${d.dossier.nom}` : ''} ·{' '}
                        {VISIBILITE_LIBELLES[d.visibilite as Visibilite] ?? d.visibilite} · déposé
                        le {formatDateCourte(d.creeLe)}
                      </p>
                      {d.description ? (
                        <p className="truncate text-xs text-ink-faint">{d.description}</p>
                      ) : null}
                    </div>

                    <div className="shrink-0 text-right">
                      {d.archiveLe ? (
                        <Pastille ton="neutre">Archivé</Pastille>
                      ) : d.expireLe ? (
                        <Pastille ton={expire ? 'danger' : 'attention'}>
                          {expire ? 'Expiré' : formatDateCourte(d.expireLe)}
                        </Pastille>
                      ) : null}

                      {peut('documents.supprimer') ? (
                        <ArchiverDocument
                          asso={asso}
                          documentId={d.id}
                          archive={d.archiveLe !== null}
                        />
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Carte>
    </>
  )
}
