import type { Metadata, Route } from 'next'
import Link from 'next/link'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { formatDate, nomMembre } from '@core/format'
import { Carte, EntetePage, EtatVide, Indicateur } from '@core/ui/composants'
import { BoutonImpression } from '@modules/membres/bouton-impression'
import { CARTES_PAR_PAGE, PlancheCartes } from '@modules/membres/planche'
import { STATUTS_ACTIFS } from '@modules/membres/situation'

export const metadata: Metadata = { title: 'Cartes de membre' }

export default async function PageCartes(props: PageProps<'/[asso]/membres/cartes'>) {
  const { asso } = await props.params
  const recherche = await props.searchParams
  const { association } = await exigerPermission(asso, 'membres.lire')

  const categorieId = premier(recherche.categorie)
  const membreId = premier(recherche.membre)
  const avecVerso = premier(recherche.verso) === '1'

  const [fiche, categories, membres] = await Promise.all([
    db.association.findUniqueOrThrow({
      where: { id: association.id },
      select: {
        nom: true,
        denomination: true,
        numeroRecepisse: true,
        dateRecepisse: true,
        telephone: true,
        telephone2: true,
        email: true,
        adresse: true,
        quartier: true,
        commune: true,
        prefecture: true,
        exerciceMoisDebut: true,
        exerciceJourDebut: true,
      },
    }),
    db.categorieMembre.findMany({
      where: { associationId: association.id, archiveeLe: null },
      orderBy: { position: 'asc' },
      select: { id: true, nom: true },
    }),
    db.membre.findMany({
      where: {
        associationId: association.id,
        ...(membreId
          ? { id: membreId }
          : {
              // Une carte ne s'imprime que pour un membre en règle
              // d'appartenance : un démissionnaire n'a pas à en détenir une.
              sortiLe: null,
              statut: { in: [...STATUTS_ACTIFS] },
              ...(categorieId ? { categorieId } : {}),
            }),
      },
      orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
      select: {
        id: true,
        numero: true,
        type: true,
        prenom: true,
        nom: true,
        denomination: true,
        telephone: true,
        adhereLe: true,
        photoUrl: true,
        contactUrgenceNom: true,
        contactUrgenceLien: true,
        contactUrgenceTelephone: true,
        categorie: { select: { nom: true } },
      },
    }),
  ])

  const finExercice = finDExercice(fiche.exerciceMoisDebut, fiche.exerciceJourDebut)
  const feuilles = Math.ceil(membres.length / CARTES_PAR_PAGE)

  const lien = (modif: { categorie?: string; verso?: boolean }): Route => {
    const params = new URLSearchParams()
    if (membreId) params.set('membre', membreId)
    const categorie = modif.categorie ?? categorieId
    if (categorie) params.set('categorie', categorie)
    if (modif.verso ?? avecVerso) params.set('verso', '1')
    const suite = params.toString()
    return (suite ? `/${asso}/membres/cartes?${suite}` : `/${asso}/membres/cartes`) as Route
  }

  return (
    <>
      <div className="sans-impression">
        <Link
          href={`/${asso}/membres`}
          className="mb-4 inline-block text-sm text-ink-soft hover:text-brand"
        >
          ← Retour aux membres
        </Link>

        <EntetePage
          titre="Cartes de membre"
          description={`Deux cartes par ligne, au format d’une carte bancaire. Valables jusqu’au ${formatDate(finExercice)}.`}
          action={
            <BoutonImpression
              libelle={`Imprimer ${membres.length} carte${membres.length > 1 ? 's' : ''}`}
            />
          }
        />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Indicateur
            libelle="Cartes à imprimer"
            valeur={membres.length}
            precision={membreId ? 'Un membre choisi' : 'Membres en règle d’appartenance'}
          />
          <Indicateur
            libelle="Feuilles A4"
            valeur={feuilles}
            precision={
              avecVerso
                ? `${CARTES_PAR_PAGE} cartes par feuille, recto-verso`
                : `${CARTES_PAR_PAGE} cartes par feuille`
            }
          />
          <Indicateur
            libelle="Fin de validité"
            valeur={formatDate(finExercice)}
            precision="Fin de l’exercice en cours"
            className="col-span-2 lg:col-span-1"
          />
        </div>

        <Carte className="mt-4 px-4 py-4 sm:px-5">
          <p className="mb-3 text-sm text-ink-soft">
            Format 85,6 × 54 mm, celui d&apos;une carte bancaire : les étuis existent déjà.
            Imprimez sur papier fort (160 g au moins), puis découpez. Le bouton lance
            l&apos;impression du navigateur, qui sait aussi enregistrer en PDF.
          </p>

          <div className="flex flex-wrap gap-1.5">
            <Onglet vers={lien({ categorie: '' })} actif={!categorieId} libelle="Tous les membres" />
            {categories.map((c) => (
              <Onglet
                key={c.id}
                vers={lien({ categorie: c.id })}
                actif={c.id === categorieId}
                libelle={c.nom}
              />
            ))}
          </div>

          <div className="mt-4 border-t border-line pt-4">
            <Onglet
              vers={lien({ verso: !avecVerso })}
              actif={avecVerso}
              libelle={avecVerso ? '✓ Verso imprimé' : 'Imprimer aussi le verso'}
            />

            {avecVerso ? (
              /*
                L'instruction n'est pas décorative. Le sens du retournement
                décide de tout : sur le bord court, chaque dos atterrit à
                l'envers et derrière la mauvaise carte.
              */
              <p className="mt-2.5 text-sm text-ink-soft">
                Dans la fenêtre d&apos;impression, choisissez <strong>recto-verso</strong> avec
                retournement <strong>sur le bord long</strong> — le réglage par défaut. Faites un
                essai sur une feuille avant de lancer la série : c&apos;est là qu&apos;on voit si
                l&apos;imprimante décale. Sur une imprimante simple face, imprimez les pages
                impaires, remettez la pile telle quelle, puis les paires.
              </p>
            ) : (
              <p className="mt-2.5 text-sm text-ink-faint">
                Personne à prévenir en cas d&apos;urgence, conditions d&apos;usage, coordonnées
                de l&apos;association et emplacement des signatures. Demande une imprimante
                recto-verso.
              </p>
            )}
          </div>
        </Carte>
      </div>

      {membres.length === 0 ? (
        <Carte className="mt-4 sans-impression">
          <EtatVide
            titre="Aucune carte à imprimer"
            description="Aucun membre ne correspond à ce choix."
          />
        </Carte>
      ) : (
        <div className="mt-4">
          <PlancheCartes
            association={fiche}
            valableJusquau={formatDate(finExercice)}
            avecVerso={avecVerso}
            membres={membres.map((m) => ({
              id: m.id,
              numero: m.numero,
              nom: nomMembre(m),
              categorie: m.categorie?.nom ?? null,
              telephone: m.telephone,
              adhereLe: m.adhereLe,
              photoUrl: m.photoUrl,
              contactUrgenceNom: m.contactUrgenceNom,
              contactUrgenceLien: m.contactUrgenceLien,
              contactUrgenceTelephone: m.contactUrgenceTelephone,
            }))}
          />
        </div>
      )}
    </>
  )
}

function Onglet({ vers, actif, libelle }: { vers: Route; actif: boolean; libelle: string }) {
  return (
    <Link
      href={vers}
      aria-current={actif ? 'page' : undefined}
      className={`inline-flex min-h-cible items-center rounded-lg px-3 text-sm font-medium ${
        actif
          ? 'bg-brand text-brand-ink'
          : 'border border-line-strong bg-surface text-ink-soft hover:bg-surface-muted'
      }`}
    >
      {libelle}
    </Link>
  )
}

/**
 * Dernier jour de l'exercice en cours.
 *
 * La carte vaut jusqu'à la fin de l'exercice, pas jusqu'au 31 décembre : une
 * association dont l'année court d'octobre à septembre renouvellerait sinon
 * ses cartes au mauvais moment, trois mois avant son assemblée annuelle.
 */
function finDExercice(moisDebut: number, jourDebut: number): Date {
  const maintenant = new Date()
  const debutCetteAnnee = new Date(maintenant.getFullYear(), moisDebut - 1, jourDebut)

  const prochainDebut =
    maintenant >= debutCetteAnnee
      ? new Date(maintenant.getFullYear() + 1, moisDebut - 1, jourDebut)
      : debutCetteAnnee

  // La veille du prochain début : le dernier jour couvert.
  prochainDebut.setDate(prochainDebut.getDate() - 1)
  return prochainDebut
}

function premier(valeur: string | string[] | undefined): string {
  if (Array.isArray(valeur)) return valeur[0] ?? ''
  return valeur ?? ''
}
