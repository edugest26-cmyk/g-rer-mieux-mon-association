import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { nomMembre } from '@core/format'
import { EntetePage } from '@core/ui/composants'
import { modifierMembre } from '@modules/membres/actions'
import { FormulaireMembre } from '@modules/membres/formulaire'

export const metadata: Metadata = { title: 'Modifier la fiche' }

export default async function PageModifierMembre(
  props: PageProps<'/[asso]/membres/[id]/modifier'>,
) {
  const { asso, id } = await props.params
  const { association } = await exigerPermission(asso, 'membres.ecrire')

  const [membre, categories] = await Promise.all([
    db.membre.findFirst({
      where: { id, associationId: association.id },
      select: {
        id: true,
        type: true,
        numero: true,
        civilite: true,
        prenom: true,
        nom: true,
        denomination: true,
        telephone: true,
        telephone2: true,
        telephoneMobileMoney: true,
        email: true,
        contactUrgenceNom: true,
        contactUrgenceLien: true,
        contactUrgenceTelephone: true,
        categorieId: true,
        dateNaissance: true,
        genre: true,
        profession: true,
        villageOrigine: true,
        quartier: true,
        commune: true,
        prefecture: true,
        notes: true,
        photoUrl: true,
        accepteMessages: true,
        accepteImage: true,
      },
    }),
    db.categorieMembre.findMany({
      where: { associationId: association.id, archiveeLe: null },
      orderBy: { position: 'asc' },
      select: { id: true, nom: true },
    }),
  ])

  if (!membre) notFound()

  return (
    <>
      <Link
        href={`/${asso}/membres/${membre.id}`}
        className="mb-4 inline-block text-sm text-ink-soft hover:text-brand"
      >
        ← Retour à la fiche
      </Link>

      <EntetePage titre="Modifier la fiche" description={nomMembre(membre)} />

      <FormulaireMembre
        asso={asso}
        action={modifierMembre}
        categories={categories}
        intitule="Enregistrer les modifications"
        valeurs={{
          id: membre.id,
          type: membre.type,
          numero: membre.numero,
          civilite: membre.civilite ?? '',
          prenom: membre.prenom ?? '',
          nom: membre.nom ?? '',
          denomination: membre.denomination ?? '',
          telephone: membre.telephone ?? '',
          telephone2: membre.telephone2 ?? '',
          telephoneMobileMoney: membre.telephoneMobileMoney ?? '',
          email: membre.email ?? '',
          contactUrgenceNom: membre.contactUrgenceNom ?? '',
          contactUrgenceLien: membre.contactUrgenceLien ?? '',
          contactUrgenceTelephone: membre.contactUrgenceTelephone ?? '',
          categorieId: membre.categorieId ?? '',
          // `<input type="date">` n'accepte que le format ISO court.
          dateNaissance: membre.dateNaissance
            ? membre.dateNaissance.toISOString().slice(0, 10)
            : '',
          genre: membre.genre ?? '',
          profession: membre.profession ?? '',
          villageOrigine: membre.villageOrigine ?? '',
          quartier: membre.quartier ?? '',
          commune: membre.commune ?? '',
          prefecture: membre.prefecture ?? '',
          notes: membre.notes ?? '',
          photoUrl: membre.photoUrl ?? '',
          accepteMessages: membre.accepteMessages,
          accepteImage: membre.accepteImage,
        }}
      />
    </>
  )
}
