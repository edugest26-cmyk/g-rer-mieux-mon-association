import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import {
  MOTIF_AMENDE_LIBELLES,
  MOYEN_LIBELLES,
  STATUT_PRESENCE_LIBELLES,
  TYPE_MEMBRE_LIBELLES,
  type MotifAmende,
  type Moyen,
  type StatutPresence,
  type TypeMembre,
} from '@core/enums'
import {
  formatDate,
  formatDateCourte,
  formatMontant,
  formatNombre,
  formatTelephone,
  nomMembre,
} from '@core/format'
import {
  Carte,
  EnteteCarte,
  EntetePage,
  EtatVide,
  Indicateur,
  Pastille,
} from '@core/ui/composants'
import { LeverAmende, PanneauEncaissement, PanneauSituation, PanneauSuppression } from '@modules/membres/panneaux'
import { situationAffichee } from '@modules/membres/situation'

export const metadata: Metadata = { title: 'Fiche membre' }

export default async function PageMembre(props: PageProps<'/[asso]/membres/[id]'>) {
  const { asso, id } = await props.params
  const { association, peut } = await exigerPermission(asso, 'membres.lire')
  const devise = association.devise

  const membre = await db.membre.findFirst({
    where: { id, associationId: association.id },
    select: {
      id: true,
      numero: true,
      type: true,
      statut: true,
      civilite: true,
      prenom: true,
      nom: true,
      denomination: true,
      telephone: true,
      telephone2: true,
      telephoneMobileMoney: true,
      email: true,
      profession: true,
      dateNaissance: true,
      genre: true,
      villageOrigine: true,
      quartier: true,
      commune: true,
      prefecture: true,
      notes: true,
      photoUrl: true,
      contactUrgenceNom: true,
      contactUrgenceLien: true,
      contactUrgenceTelephone: true,
      adhereLe: true,
      sortiLe: true,
      motifSortie: true,
      accepteMessages: true,
      accepteImage: true,
      categorie: { select: { nom: true, droitDeVote: true, exemptCotisation: true } },
    },
  })

  // Une fiche d'une autre association donne un 404, jamais un 403 : révéler
  // qu'un identifiant existe ailleurs serait déjà en dire trop.
  if (!membre) notFound()

  const voitLArgent = peut('cotisations.lire')

  const [appels, amendes, reglements, presences, verse, caisses] = await Promise.all([
    voitLArgent
      ? db.appelCotisation.findMany({
          where: { associationId: association.id, membreId: id, statut: { in: ['A_REGLER', 'PARTIEL'] } },
          orderBy: { periodeDebut: 'asc' },
          select: { id: true, libelle: true, montant: true, regle: true, echeanceLe: true },
        })
      : [],
    voitLArgent
      ? db.amende.findMany({
          where: { associationId: association.id, membreId: id, statut: { in: ['A_REGLER', 'PARTIEL'] } },
          orderBy: { infligeeLe: 'asc' },
          select: { id: true, libelle: true, motif: true, montant: true, regle: true, infligeeLe: true },
        })
      : [],
    voitLArgent
      ? db.reglement.findMany({
          where: { associationId: association.id, membreId: id },
          orderBy: { date: 'desc' },
          take: 8,
          select: {
            id: true,
            montant: true,
            date: true,
            moyen: true,
            referenceTransaction: true,
            caisse: { select: { nom: true } },
          },
        })
      : [],
    db.presence.findMany({
      where: { membreId: id, reunion: { associationId: association.id } },
      orderBy: { reunion: { debutLe: 'desc' } },
      take: 8,
      select: {
        id: true,
        statut: true,
        reunion: { select: { id: true, titre: true, debutLe: true } },
      },
    }),
    voitLArgent
      ? db.reglement.aggregate({
          where: { associationId: association.id, membreId: id },
          _sum: { montant: true },
        })
      : null,
    peut('cotisations.ecrire')
      ? db.caisse.findMany({
          where: { associationId: association.id, archiveeLe: null },
          orderBy: { type: 'asc' },
          select: { id: true, nom: true, type: true },
        })
      : [],
  ])

  const du =
    appels.reduce((s, a) => s + (a.montant - a.regle), 0n) +
    amendes.reduce((s, a) => s + (a.montant - a.regle), 0n)

  // « Mariama Bah (épouse) · 622 00 00 01 », ou un tiret si personne n'est
  // désigné.
  const aPrevenir =
    [
      membre.contactUrgenceNom
        ? membre.contactUrgenceNom +
          (membre.contactUrgenceLien ? ` (${membre.contactUrgenceLien})` : '')
        : null,
      membre.contactUrgenceTelephone
        ? formatTelephone(membre.contactUrgenceTelephone)
        : null,
    ]
      .filter(Boolean)
      .join(' · ') || '—'

  const situation = situationAffichee(membre.statut, du)
  const nom = nomMembre(membre)
  const presents = presences.filter(
    (p) => p.statut === 'PRESENT' || p.statut === 'REPRESENTE',
  ).length

  return (
    <>
      <Link
        href={`/${asso}/membres`}
        className="mb-4 inline-block text-sm text-ink-soft hover:text-brand"
      >
        ← Retour aux membres
      </Link>

      <EntetePage
        titre={
          // La photo n'apparaît que s'il y en a une : un cadre vide à côté
          // d'un nom fait négligé, là où le nom seul ne manque de rien.
          membre.photoUrl ? (
            <span className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={membre.photoUrl}
                alt=""
                className="h-11 w-[33px] shrink-0 rounded object-cover"
              />
              <span className="min-w-0 truncate">{nom}</span>
            </span>
          ) : (
            nom
          )
        }
        description={
          <>
            <span className="tabular">{membre.numero}</span>
            {membre.categorie ? ` · ${membre.categorie.nom}` : ''} · Membre depuis le{' '}
            {formatDate(membre.adhereLe)}
          </>
        }
        action={
          <div className="flex items-center gap-2">
            <Pastille ton={situation.ton}>{situation.libelle}</Pastille>
            <Link
              href={`/${asso}/membres/cartes?membre=${membre.id}`}
              className="inline-flex min-h-cible items-center rounded-lg border border-line-strong bg-surface px-3.5 text-sm font-medium text-ink hover:bg-surface-muted"
            >
              Sa carte
            </Link>
            {peut('membres.ecrire') ? (
              <Link
                href={`/${asso}/membres/${membre.id}/modifier`}
                className="inline-flex min-h-cible items-center rounded-lg border border-line-strong bg-surface px-3.5 text-sm font-medium text-ink hover:bg-surface-muted"
              >
                Modifier
              </Link>
            ) : null}
          </div>
        }
      />

      {membre.sortiLe ? (
        <Carte className="mb-4 border-danger/40 bg-danger-soft px-4 py-3.5 sm:px-5">
          <p className="text-sm font-medium text-danger">
            Sorti de l&apos;association le {formatDate(membre.sortiLe)}
            {membre.motifSortie ? ` — ${membre.motifSortie}` : ''}
          </p>
        </Carte>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {voitLArgent ? (
          <>
            <Indicateur
              libelle="Reste dû"
              valeur={formatMontant(du, devise)}
              precision={
                du > 0n
                  ? `${appels.length} cotisation${appels.length > 1 ? 's' : ''}, ${amendes.length} amende${amendes.length > 1 ? 's' : ''}`
                  : 'Rien à régler'
              }
              ton={du > 0n ? 'attention' : 'positif'}
            />
            <Indicateur
              libelle="Total versé"
              valeur={formatMontant(verse?._sum.montant ?? 0n, devise)}
              precision="Depuis son adhésion"
            />
          </>
        ) : null}

        <Indicateur
          libelle="Présence"
          valeur={`${presents} / ${presences.length}`}
          precision="Sur les dernières assemblées"
          ton={presences.length > 0 && presents * 2 >= presences.length ? 'positif' : 'neutre'}
        />

        <Indicateur
          libelle="Droit de vote"
          valeur={membre.categorie?.droitDeVote === false ? 'Non' : 'Oui'}
          precision={
            membre.categorie?.exemptCotisation
              ? 'Dispensé de cotisation'
              : (membre.categorie?.nom ?? 'Sans catégorie')
          }
        />
      </div>

      {voitLArgent && (appels.length > 0 || amendes.length > 0) ? (
        <Carte className="mt-4">
          <EnteteCarte
            titre="À régler"
            description="De la plus ancienne à la plus récente — c’est l’ordre dans lequel un versement s’impute."
            action={
              <span className="tabular text-sm font-semibold text-warning">
                {formatMontant(du, devise)}
              </span>
            }
          />

          <ul className="divide-y divide-line">
            {appels.map((a) => (
              <li key={a.id} className="px-4 py-3 sm:px-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{a.libelle}</p>
                    <p className="text-xs text-ink-faint">
                      {a.echeanceLe ? `Échéance ${formatDateCourte(a.echeanceLe)}` : 'Cotisation'}
                      {a.regle > 0n ? ` · déjà versé ${formatMontant(a.regle, devise)}` : ''}
                    </p>
                  </div>
                  <span className="tabular shrink-0 text-sm font-semibold text-warning">
                    {formatMontant(a.montant - a.regle, devise)}
                  </span>
                </div>
              </li>
            ))}

            {amendes.map((a) => (
              <li key={a.id} className="px-4 py-3 sm:px-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {a.libelle ?? MOTIF_AMENDE_LIBELLES[a.motif as MotifAmende] ?? 'Amende'}
                    </p>
                    <p className="text-xs text-ink-faint">
                      Amende · {MOTIF_AMENDE_LIBELLES[a.motif as MotifAmende] ?? a.motif} ·{' '}
                      {formatDateCourte(a.infligeeLe)}
                    </p>
                    {peut('cotisations.ecrire') && a.regle === 0n ? (
                      <LeverAmende asso={asso} amendeId={a.id} />
                    ) : null}
                  </div>
                  <span className="tabular shrink-0 text-sm font-semibold text-warning">
                    {formatMontant(a.montant - a.regle, devise)}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {peut('cotisations.ecrire') && caisses.length > 0 ? (
            <PanneauEncaissement
              asso={asso}
              membreId={membre.id}
              duLibelle={formatMontant(du, devise)}
              duSaisie={formatNombre(du, devise).replace(/[\s  ]/g, '')}
              caisses={caisses}
            />
          ) : null}
        </Carte>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Carte>
          <EnteteCarte titre="Coordonnées" />
          <dl className="divide-y divide-line">
            <Ligne libelle="Téléphone" valeur={formatTelephone(membre.telephone)} />
            {membre.telephone2 ? (
              <Ligne libelle="Second numéro" valeur={formatTelephone(membre.telephone2)} />
            ) : null}
            {membre.telephoneMobileMoney ? (
              <Ligne
                libelle="Mobile money"
                valeur={formatTelephone(membre.telephoneMobileMoney)}
              />
            ) : null}
            <Ligne libelle="E-mail" valeur={membre.email ?? '—'} />
            <Ligne
              libelle="Type"
              valeur={TYPE_MEMBRE_LIBELLES[membre.type as TypeMembre] ?? membre.type}
            />
            {membre.profession ? <Ligne libelle="Profession" valeur={membre.profession} /> : null}
            {membre.dateNaissance ? (
              <Ligne libelle="Naissance" valeur={formatDate(membre.dateNaissance)} />
            ) : null}
            {/* Renseignée ou non, la ligne reste : son absence est une
                information — c'est celle qu'il faut aller chercher. */}
            <Ligne libelle="À prévenir" valeur={aPrevenir} />
          </dl>
        </Carte>

        <Carte>
          <EnteteCarte titre="Origine et résidence" />
          <dl className="divide-y divide-line">
            <Ligne libelle="Village d’origine" valeur={membre.villageOrigine ?? '—'} />
            <Ligne libelle="Quartier" valeur={membre.quartier ?? '—'} />
            <Ligne libelle="Commune" valeur={membre.commune ?? '—'} />
            <Ligne libelle="Préfecture" valeur={membre.prefecture ?? '—'} />
            <Ligne
              libelle="Convocations et relances"
              valeur={membre.accepteMessages ? 'Acceptées' : 'Refusées'}
            />
          </dl>
        </Carte>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {voitLArgent ? (
          <Carte>
            <EnteteCarte titre="Derniers règlements" />
            {reglements.length === 0 ? (
              <EtatVide titre="Aucun règlement" description="Rien n’a encore été encaissé." />
            ) : (
              <ul className="divide-y divide-line">
                {reglements.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0">
                      <p className="text-sm text-ink">
                        {MOYEN_LIBELLES[r.moyen as Moyen] ?? r.moyen}
                        {r.caisse ? ` · ${r.caisse.nom}` : ''}
                      </p>
                      <p className="tabular text-xs text-ink-faint">
                        {formatDateCourte(r.date)}
                        {r.referenceTransaction ? ` · ${r.referenceTransaction}` : ''}
                      </p>
                    </div>
                    <span className="tabular shrink-0 text-sm font-semibold text-positive">
                      {formatMontant(r.montant, devise)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Carte>
        ) : null}

        <Carte>
          <EnteteCarte titre="Présences récentes" />
          {presences.length === 0 ? (
            <EtatVide titre="Aucune assemblée" description="Ce membre n’a pas encore été pointé." />
          ) : (
            <ul className="divide-y divide-line">
              {presences.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-ink">{p.reunion.titre}</p>
                    <p className="tabular text-xs text-ink-faint">
                      {formatDateCourte(p.reunion.debutLe)}
                    </p>
                  </div>
                  <Pastille ton={TON_PRESENCE[p.statut] ?? 'neutre'}>
                    {STATUT_PRESENCE_LIBELLES[p.statut as StatutPresence] ?? p.statut}
                  </Pastille>
                </li>
              ))}
            </ul>
          )}
        </Carte>
      </div>

      {membre.notes ? (
        <Carte className="mt-4 px-4 py-4 sm:px-5">
          <h2 className="text-sm font-semibold text-ink">Notes internes</h2>
          <p className="mt-2 whitespace-pre-line text-sm text-ink-soft">{membre.notes}</p>
        </Carte>
      ) : null}

      {peut('membres.ecrire') ? (
        <Carte className="mt-4 px-4 py-4 sm:px-5">
          <h2 className="text-sm font-semibold text-ink">Situation dans l&apos;association</h2>
          <p className="mt-0.5 mb-3 text-sm text-ink-faint">
            Une sortie retire le membre des appels de cotisation et du corps électoral, sans
            effacer ce qu&apos;il a versé.
          </p>
          <PanneauSituation asso={asso} membreId={membre.id} statut={membre.statut} />
        </Carte>
      ) : null}

      {peut('membres.supprimer') ? (
        <div className="mt-4 px-1">
          <PanneauSuppression asso={asso} membreId={membre.id} nom={nom} />
        </div>
      ) : null}
    </>
  )
}

const TON_PRESENCE: Record<string, 'neutre' | 'positif' | 'attention' | 'danger' | 'marque'> = {
  PRESENT: 'positif',
  REPRESENTE: 'marque',
  EXCUSE: 'neutre',
  ABSENT: 'danger',
  CONVOQUE: 'neutre',
}

function Ligne({ libelle, valeur }: { libelle: string; valeur: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-2.5 sm:px-5">
      <dt className="shrink-0 text-sm text-ink-faint">{libelle}</dt>
      <dd className="tabular min-w-0 truncate text-right text-sm text-ink">{valeur}</dd>
    </div>
  )
}
