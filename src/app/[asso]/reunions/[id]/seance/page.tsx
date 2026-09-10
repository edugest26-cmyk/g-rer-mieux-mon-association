import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import {
  STATUT_REUNION_LIBELLES,
  TYPE_REUNION_LIBELLES,
  type StatutReunion,
  type TypeReunion,
} from '@core/enums'
import { formatDateHeure, formatMontant, formatNombre, nomMembre } from '@core/format'
import { Carte, EntetePage, EtatVide, Indicateur, Pastille, type Ton } from '@core/ui/composants'
import { CommandesSeance } from '@modules/seance/commandes'
import { LigneMembreSeance, type LigneMembre } from '@modules/seance/ligne-membre'

export const metadata: Metadata = { title: 'Feuille de séance' }

const TONS_STATUT: Record<string, Ton> = {
  PROGRAMMEE: 'neutre',
  CONVOQUEE: 'marque',
  EN_COURS: 'attention',
  TENUE: 'positif',
  PV_APPROUVE: 'positif',
  ANNULEE: 'danger',
}

export default async function PageSeance(props: PageProps<'/[asso]/reunions/[id]/seance'>) {
  const { asso, id } = await props.params
  const { association, peut } = await exigerPermission(asso, 'reunions.pointer')
  const devise = association.devise

  const reunion = await db.reunion.findFirst({
    where: { id, associationId: association.id },
    select: {
      id: true,
      titre: true,
      type: true,
      statut: true,
      debutLe: true,
      lieu: true,
      ordreDuJour: true,
      quorumPourMille: true,
      amendeAbsence: true,
      presences: { select: { membreId: true, statut: true } },
    },
  })

  if (!reunion) notFound()

  // Les membres d'honneur ne cotisent pas mais siègent : ils figurent sur la
  // feuille, sans montant dû.
  const membres = await db.membre.findMany({
    where: {
      associationId: association.id,
      statut: { in: ['A_JOUR', 'EN_RETARD', 'EN_ATTENTE', 'SUSPENDU'] },
      sortiLe: null,
    },
    orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
    select: {
      id: true,
      numero: true,
      type: true,
      prenom: true,
      nom: true,
      denomination: true,
      categorie: { select: { droitDeVote: true } },
      appels: {
        where: { statut: { in: ['A_REGLER', 'PARTIEL'] } },
        select: { montant: true, regle: true },
      },
      amendes: {
        where: { statut: { in: ['A_REGLER', 'PARTIEL'] } },
        select: { montant: true, regle: true },
      },
    },
  })

  const caisses = await db.caisse.findMany({
    where: { associationId: association.id, archiveeLe: null },
    orderBy: { type: 'asc' },
    select: { id: true, nom: true, type: true },
  })

  // Recette de la séance : les mouvements que cette réunion a produits.
  const recette = await db.mouvementCaisse.aggregate({
    where: {
      associationId: association.id,
      origineType: 'Reunion',
      origineId: reunion.id,
      sens: 'ENTREE',
    },
    _sum: { montant: true },
  })

  const parMembre = new Map(reunion.presences.map((p) => [p.membreId, p.statut]))

  const lignes: LigneMembre[] = membres.map((m) => {
    const du =
      m.appels.reduce((s, a) => s + (a.montant - a.regle), 0n) +
      m.amendes.reduce((s, a) => s + (a.montant - a.regle), 0n)

    return {
      id: m.id,
      nom: nomMembre(m),
      numero: m.numero,
      statutPresence: parMembre.get(m.id) ?? 'CONVOQUE',
      votant: m.categorie?.droitDeVote ?? true,
      duLibelle: formatMontant(du, devise),
      duBrut: du.toString(),
      // Ce que le champ montre à l'ouverture du volet : le dû total, mis en
      // forme sans séparateur de milliers pour rester saisissable tel quel.
      duSaisie: formatNombre(du, devise).replace(/[\s ]/g, ''),
    }
  })

  const presents = lignes.filter((l) => l.statutPresence === 'PRESENT').length
  const representes = lignes.filter((l) => l.statutPresence === 'REPRESENTE').length
  const absents = lignes.filter((l) => l.statutPresence === 'ABSENT').length
  const nonPointes = lignes.filter((l) => l.statutPresence === 'CONVOQUE').length

  // Le quorum se mesure sur le corps électoral. Les catégories sans droit
  // de vote figurent sur la feuille de présence — elles siègent — mais ne
  // comptent pas dans la base, sans quoi le seuil serait faussé à la hausse.
  const baseVotante = lignes.filter((l) => l.votant).length
  const quorumRequis = Math.ceil((baseVotante * reunion.quorumPourMille) / 1000)
  const quorumAtteint = presents + representes >= quorumRequis

  const seanceOuverte = reunion.statut === 'EN_COURS'
  const totalDu = lignes.reduce((s, l) => s + BigInt(l.duBrut), 0n)

  return (
    <>
      <Link
        href={`/${asso}/reunions`}
        className="mb-4 inline-block text-sm text-ink-soft hover:text-brand"
      >
        ← Retour aux réunions
      </Link>

      <EntetePage
        titre={reunion.titre}
        description={
          <>
            {TYPE_REUNION_LIBELLES[reunion.type as TypeReunion] ?? reunion.type} ·{' '}
            {formatDateHeure(reunion.debutLe)}
            {reunion.lieu ? ` · ${reunion.lieu}` : ''}
          </>
        }
        action={
          <Pastille ton={TONS_STATUT[reunion.statut] ?? 'neutre'}>
            {STATUT_REUNION_LIBELLES[reunion.statut as StatutReunion] ?? reunion.statut}
          </Pastille>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicateur
          libelle="Présents"
          valeur={presents}
          precision={representes > 0 ? `+ ${representes} représenté${representes > 1 ? 's' : ''}` : 'Aucun pouvoir'}
          ton={presents > 0 ? 'positif' : 'neutre'}
        />
        <Indicateur
          libelle="Quorum"
          valeur={`${presents + representes} / ${quorumRequis}`}
          precision={
            reunion.quorumPourMille === 0
              ? 'Aucun quorum exigé'
              : quorumAtteint
                ? 'Atteint'
                : 'Non atteint'
          }
          ton={reunion.quorumPourMille === 0 ? 'neutre' : quorumAtteint ? 'positif' : 'attention'}
        />
        <Indicateur
          libelle="Encaissé en séance"
          valeur={formatMontant(recette._sum.montant ?? 0n, devise)}
          precision={`Reste dû : ${formatMontant(totalDu, devise)}`}
          ton="positif"
        />
        <Indicateur
          libelle="Reste à pointer"
          valeur={nonPointes}
          precision={`${absents} absent${absents > 1 ? 's' : ''} pour l'instant`}
          ton={nonPointes > 0 ? 'attention' : 'positif'}
        />
      </div>

      <Carte className="mt-4 px-4 py-4 sm:px-5">
        <CommandesSeance
          asso={asso}
          reunionId={reunion.id}
          statut={reunion.statut}
          nbAbsents={absents}
          amendeAbsenceLibelle={
            reunion.amendeAbsence > 0n ? formatMontant(reunion.amendeAbsence, devise) : null
          }
          peutCloturer={peut('reunions.ecrire')}
        />
      </Carte>

      {!seanceOuverte && reunion.statut !== 'TENUE' && reunion.statut !== 'PV_APPROUVE' ? (
        <p className="mt-4 text-sm text-ink-soft">
          Ouvrez la séance pour pointer les présences et encaisser.
        </p>
      ) : null}

      <Carte className="mt-4">
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-ink">Feuille de présence</h2>
            <p className="mt-0.5 text-sm text-ink-faint">
              P présent · R représenté · E excusé · A absent
            </p>
          </div>
          <span className="tabular shrink-0 text-sm text-ink-faint">{lignes.length} membres</span>
        </div>

        {lignes.length === 0 ? (
          <EtatVide
            titre="Aucun membre à pointer"
            description="Ajoutez des membres pour tenir une feuille de séance."
          />
        ) : (
          <ul>
            {lignes.map((ligne) => (
              <LigneMembreSeance
                key={ligne.id}
                asso={asso}
                reunionId={reunion.id}
                membre={ligne}
                membres={lignes.map((l) => ({ id: l.id, nom: l.nom }))}
                caisses={caisses}
                peutEncaisser={peut('cotisations.ecrire') && caisses.length > 0}
                seanceOuverte={seanceOuverte}
              />
            ))}
          </ul>
        )}
      </Carte>

      {reunion.ordreDuJour ? (
        <Carte className="mt-4 px-4 py-4 sm:px-5">
          <h2 className="text-sm font-semibold text-ink">Ordre du jour</h2>
          <p className="mt-2 whitespace-pre-line text-sm text-ink-soft">{reunion.ordreDuJour}</p>
        </Carte>
      ) : null}
    </>
  )
}
