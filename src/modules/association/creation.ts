'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'

import { journaliser } from '@core/audit'
import { exigerCompte } from '@core/auth/dal'
import { db } from '@core/db'
import { CODES_DEVISE, DEVISES, NATURES } from '@core/enums'
import { versSlug } from '@core/format'
import { erreursDeChamp, type EtatFormulaire } from '@core/formulaire'
import { ecrirePacks, packsSuggeres } from '@core/packs'

/**
 * Création d'une association.
 *
 * **Le formulaire est court, et c'est délibéré.** Le nom, la nature, la
 * monnaie : trois questions auxquelles on répond sans rien aller chercher.
 * Le récépissé, l'adresse du siège, le mois d'ouverture de l'exercice se
 * complètent dans les réglages, le jour où l'on a les papiers sous la main.
 * Réclamer tout cela d'emblée ferait abandonner à la première case vide.
 *
 * Ce que la création décide en revanche pour de bon : celui qui crée devient
 * **président**. Il faut bien que quelqu'un puisse ouvrir les accès aux
 * autres, et une association sans personne pour le faire est un cul-de-sac.
 */
const schema = z.object({
  nom: z
    .string()
    .trim()
    .min(3, 'Donnez un nom à votre association.')
    .max(120, 'Nom trop long.'),
  nature: z.enum(NATURES),
  devise: z.enum(CODES_DEVISE),
})

export async function creerAssociation(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const compte = await exigerCompte()

  const lu = schema.safeParse({
    nom: donnees.get('nom') ?? '',
    nature: donnees.get('nature') ?? 'RESSORTISSANTS',
    devise: donnees.get('devise') ?? 'GNF',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const devise = DEVISES.find((d) => d.code === lu.data.devise)!
  const slug = await slugLibre(lu.data.nom)

  if (!slug) {
    return {
      erreur: 'Ce nom ne donne aucune adresse utilisable. Ajoutez-y des lettres.',
      champs: { nom: 'Nom inexploitable.' },
    }
  }

  const association = await db.association.create({
    data: {
      slug,
      nom: lu.data.nom,
      nature: lu.data.nature,
      // Les packs correspondant à la nature sont activés d'emblée : une
      // association de ressortissants qui ne verrait pas l'entraide au
      // premier écran croirait que l'outil ne la couvre pas. Ils se
      // désactivent en deux clics dans les réglages.
      packs: ecrirePacks(packsSuggeres(lu.data.nature)),
      devise: devise.code,
      deviseDecimales: devise.decimales,

      adhesions: {
        create: { compteId: compte.id, role: 'PRESIDENT' },
      },

      /*
        Deux objets de départ, sans lesquels l'association serait un décor.

        Une cotisation encaissée doit atterrir quelque part : sans caisse,
        le premier règlement est impossible. Et une catégorie de membres
        porte le barème et le droit de vote — le fichier des adhérents n'en
        exige pas, mais tout le reste s'y adosse.
      */
      caisses: {
        create: { nom: 'Caisse espèces', type: 'ESPECES', devise: devise.code },
      },
      categories: {
        create: { nom: 'Membre actif', code: 'ACTIF', couleur: '#1259c9', position: 1 },
      },
    },
    select: { id: true, slug: true, nom: true },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Création de l’association',
    objetType: 'Association',
    objetId: association.id,
    changements: { nom: association.nom, nature: lu.data.nature, devise: devise.code },
  })

  // Hors de tout `try` : `redirect()` signale par une exception.
  redirect(`/${association.slug}/aujourdhui`)
}

/**
 * Trouve une adresse libre à partir du nom.
 *
 * Deux « Association des jeunes de Kipé » dans deux quartiers différents,
 * cela arrive tous les jours. La seconde devient `...-2` plutôt que d'être
 * refusée : ce n'est pas à celle qui arrive en second de changer de nom.
 *
 * Renvoie `null` si le nom ne produit aucune lettre exploitable.
 */
async function slugLibre(nom: string): Promise<string | null> {
  const base = versSlug(nom)
  if (!base) return null

  for (let suffixe = 0; suffixe < 50; suffixe++) {
    const candidat = suffixe === 0 ? base : `${base}-${suffixe + 1}`
    const pris = await db.association.findUnique({
      where: { slug: candidat },
      select: { id: true },
    })
    if (!pris) return candidat
  }

  // Cinquante homonymes : on tranche par l'horodatage plutôt que d'échouer.
  return `${base}-${Date.now().toString(36)}`
}
