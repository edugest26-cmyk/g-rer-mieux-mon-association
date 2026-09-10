'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { journaliser } from '@core/audit'
import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { SENS, TYPES_CAISSE } from '@core/enums'
import { formatMontant, lireJour, lireMontant, normaliseTelephone } from '@core/format'
import { erreursDeChamp, type EtatFormulaire } from '@core/formulaire'
import { soldeDeCaisse } from '@modules/caisse/soldes'

/**
 * Le livre de caisse.
 *
 * Ce qui entre, ce qui sort, ce qui reste. C'est le cahier que tient un
 * trésorier bénévole, et l'outil ne doit pas lui demander davantage.
 *
 * Deux règles gouvernent ce module :
 *
 * · **On n'efface pas un mouvement, on l'annule.** Une ligne qui disparaît
 *   laisse un trou que personne ne sait expliquer six mois plus tard. Une
 *   ligne annulée avec son motif se défend devant l'assemblée.
 *
 * · **Une caisse ne descend pas sous zéro.** On ne sort pas d'une boîte des
 *   billets qui n'y sont pas : une sortie qui rendrait le solde négatif est
 *   presque toujours une erreur de saisie, et vaut d'être signalée tout de
 *   suite plutôt que découverte au moment de compter.
 */

function rafraichir(asso: string, caisseId?: string) {
  revalidatePath(`/${asso}/caisse`)
  if (caisseId) revalidatePath(`/${asso}/caisse/${caisseId}`)
  revalidatePath(`/${asso}/aujourdhui`)
}

const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()

// ── Mouvements ───────────────────────────────────────────────

const schemaMouvement = z.object({
  caisseId: z.string().min(1, 'Choisissez une caisse.'),
  sens: z.enum(SENS),
  montant: z.string().trim().min(1, 'Montant requis.'),
  libelle: z.string().trim().min(1, 'Dites à quoi correspond l’opération.').max(160),
  rubrique: texte(80),
  date: z.string().trim().min(1, 'Date requise.'),
  reference: texte(80),
})

export async function enregistrerMouvement(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'caisse.ecrire')

  const lu = schemaMouvement.safeParse({
    caisseId: donnees.get('caisseId'),
    sens: donnees.get('sens'),
    montant: donnees.get('montant'),
    libelle: donnees.get('libelle'),
    rubrique: donnees.get('rubrique') ?? '',
    date: donnees.get('date'),
    reference: donnees.get('reference') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const montant = lireMontant(lu.data.montant, association.devise)
  if (montant === null || montant <= 0n) {
    return { erreur: 'Montant invalide.', champs: { montant: 'Saisissez un montant.' } }
  }

  const date = lireJour(lu.data.date)
  if (!date) return { erreur: 'Date invalide.', champs: { date: 'Date invalide.' } }

  const caisse = await db.caisse.findFirst({
    where: { id: lu.data.caisseId, associationId: association.id, archiveeLe: null },
    select: { id: true, nom: true },
  })
  if (!caisse) return { erreur: 'Caisse introuvable.' }

  if (lu.data.sens === 'SORTIE') {
    const solde = await soldeDeCaisse(association.id, caisse.id)
    if (montant > solde) {
      return {
        erreur: `${caisse.nom} ne contient que ${formatMontant(solde, association.devise)}. Vérifiez le montant ou la caisse.`,
        champs: { montant: 'Supérieur au solde.' },
      }
    }
  }

  const mouvement = await db.mouvementCaisse.create({
    data: {
      associationId: association.id,
      caisseId: caisse.id,
      sens: lu.data.sens,
      montant,
      libelle: lu.data.libelle,
      rubrique: lu.data.rubrique,
      date,
      reference: lu.data.reference,
      statut: 'VALIDE',
    },
    select: { id: true },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: lu.data.sens === 'ENTREE' ? 'Entrée en caisse' : 'Sortie de caisse',
    objetType: 'Mouvement',
    objetId: mouvement.id,
    changements: { caisse: caisse.nom, montant, libelle: lu.data.libelle, rubrique: lu.data.rubrique },
  })

  rafraichir(asso, caisse.id)

  return {
    succes: `${lu.data.sens === 'ENTREE' ? 'Entrée' : 'Sortie'} de ${formatMontant(montant, association.devise)} enregistrée.`,
  }
}

/**
 * Annule un mouvement, sans l'effacer.
 *
 * Un encaissement de cotisation ne s'annule pas d'ici : il a soldé des
 * échéances, et les défaire suppose de revenir sur l'ardoise du membre.
 * On renvoie donc vers sa fiche plutôt que de laisser la caisse et les
 * cotisations se contredire.
 */
export async function annulerMouvement(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const mouvementId = String(donnees.get('mouvementId') ?? '')
  const motif = String(donnees.get('motif') ?? '').trim()
  const { association, compte } = await exigerPermission(asso, 'caisse.ecrire')

  if (motif === '') {
    return { erreur: 'Dites pourquoi cette opération est annulée.', champs: { motif: 'Motif requis.' } }
  }

  const mouvement = await db.mouvementCaisse.findFirst({
    where: { id: mouvementId, associationId: association.id },
    select: {
      id: true,
      statut: true,
      montant: true,
      libelle: true,
      caisseId: true,
      reglement: { select: { id: true } },
    },
  })
  if (!mouvement) return { erreur: 'Opération introuvable.' }
  if (mouvement.statut === 'ANNULE') return { erreur: 'Cette opération est déjà annulée.' }

  if (mouvement.reglement) {
    return {
      erreur:
        'Cette entrée règle des cotisations ou des amendes. Passez par la fiche du membre pour la corriger, sinon la caisse et les ardoises ne diraient plus la même chose.',
    }
  }

  await db.mouvementCaisse.update({
    where: { id: mouvementId },
    data: {
      statut: 'ANNULE',
      // Le motif reste lisible sur la ligne : c'est ce qui explique l'écart
      // à quiconque relit le journal plus tard.
      libelle: `${mouvement.libelle} — annulé : ${motif}`,
    },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Annulation de mouvement',
    objetType: 'Mouvement',
    objetId: mouvementId,
    changements: { montant: mouvement.montant, libelle: mouvement.libelle, motif },
  })

  rafraichir(asso, mouvement.caisseId)
  return { succes: 'Opération annulée.' }
}

// ── Transfert entre caisses ──────────────────────────────────

const schemaTransfert = z.object({
  sourceId: z.string().min(1, 'Choisissez la caisse de départ.'),
  destinationId: z.string().min(1, 'Choisissez la caisse d’arrivée.'),
  montant: z.string().trim().min(1, 'Montant requis.'),
  date: z.string().trim().min(1, 'Date requise.'),
  frais: texte(20),
})

/**
 * Déplace de l'argent d'une caisse à l'autre.
 *
 * Geste très courant : on dépose les espèces de l'assemblée sur le compte
 * Orange Money, on retire du liquide de la banque avant une dépense. Deux
 * saisies séparées laisseraient une sortie sans contrepartie visible, et la
 * somme paraîtrait perdue le temps qu'on retrouve l'autre ligne. Les deux
 * mouvements partagent donc une même origine, et se lisent ensemble.
 *
 * Les frais de retrait ou de dépôt — réels sur le mobile money — sont une
 * sortie distincte : les inclure dans le transfert ferait arriver moins que
 * ce qui est parti, sans que rien ne l'explique.
 */
export async function transfererEntreCaisses(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'caisse.ecrire')

  const lu = schemaTransfert.safeParse({
    sourceId: donnees.get('sourceId'),
    destinationId: donnees.get('destinationId'),
    montant: donnees.get('montant'),
    date: donnees.get('date'),
    frais: donnees.get('frais') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  if (lu.data.sourceId === lu.data.destinationId) {
    return {
      erreur: 'La caisse de départ et celle d’arrivée sont les mêmes.',
      champs: { destinationId: 'Choisissez une autre caisse.' },
    }
  }

  const montant = lireMontant(lu.data.montant, association.devise)
  if (montant === null || montant <= 0n) {
    return { erreur: 'Montant invalide.', champs: { montant: 'Saisissez un montant.' } }
  }

  const frais = lu.data.frais ? (lireMontant(lu.data.frais, association.devise) ?? 0n) : 0n
  if (frais < 0n) return { erreur: 'Frais invalides.', champs: { frais: 'Montant invalide.' } }

  const [source, destination] = await Promise.all([
    db.caisse.findFirst({
      where: { id: lu.data.sourceId, associationId: association.id, archiveeLe: null },
      select: { id: true, nom: true },
    }),
    db.caisse.findFirst({
      where: { id: lu.data.destinationId, associationId: association.id, archiveeLe: null },
      select: { id: true, nom: true },
    }),
  ])
  if (!source || !destination) return { erreur: 'Caisse introuvable.' }

  const solde = await soldeDeCaisse(association.id, source.id)
  if (montant + frais > solde) {
    return {
      erreur: `${source.nom} ne contient que ${formatMontant(solde, association.devise)}.`,
      champs: { montant: 'Supérieur au solde.' },
    }
  }

  const date = lireJour(lu.data.date)
  if (!date) return { erreur: 'Date invalide.', champs: { date: 'Date invalide.' } }

  // Une même origine relie les deux lignes : le journal montre alors le
  // départ et l'arrivée comme une seule opération.
  const origineId = crypto.randomUUID()

  await db.$transaction(async (tx) => {
    await tx.mouvementCaisse.createMany({
      data: [
        {
          associationId: association.id,
          caisseId: source.id,
          sens: 'SORTIE',
          montant,
          libelle: `Transfert vers ${destination.nom}`,
          rubrique: 'Transfert interne',
          date,
          statut: 'VALIDE',
          origineType: 'Transfert',
          origineId,
        },
        {
          associationId: association.id,
          caisseId: destination.id,
          sens: 'ENTREE',
          montant,
          libelle: `Transfert depuis ${source.nom}`,
          rubrique: 'Transfert interne',
          date,
          statut: 'VALIDE',
          origineType: 'Transfert',
          origineId,
        },
      ],
    })

    if (frais > 0n) {
      await tx.mouvementCaisse.create({
        data: {
          associationId: association.id,
          caisseId: source.id,
          sens: 'SORTIE',
          montant: frais,
          libelle: `Frais de transfert vers ${destination.nom}`,
          rubrique: 'Frais bancaires et mobile money',
          date,
          statut: 'VALIDE',
          origineType: 'Transfert',
          origineId,
        },
      })
    }
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Transfert entre caisses',
    objetType: 'Caisse',
    objetId: source.id,
    changements: { de: source.nom, vers: destination.nom, montant, frais },
  })

  rafraichir(asso, source.id)
  revalidatePath(`/${asso}/caisse/${destination.id}`)

  return {
    succes: `${formatMontant(montant, association.devise)} transférés de ${source.nom} vers ${destination.nom}.`,
  }
}

// ── Caisses ──────────────────────────────────────────────────

const schemaCaisse = z.object({
  nom: z.string().trim().min(1, 'Donnez un nom à cette caisse.').max(80),
  type: z.enum(TYPES_CAISSE),
  soldeInitial: z.string().trim(),
  detenteurId: texte(40),
  banque: texte(80),
  numeroCompte: texte(60),
  telephone: texte(30),
})

/**
 * Ouvre une caisse.
 *
 * Le mobile money est un contenant à part entière, pas un simple moyen de
 * paiement : il a son propre solde, que le trésorier rapproche du relevé de
 * l'opérateur. Le mêler aux espèces rendrait les deux incontrôlables.
 */
export async function creerCaisse(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'caisse.ecrire')

  const lu = schemaCaisse.safeParse({
    nom: donnees.get('nom'),
    type: donnees.get('type'),
    soldeInitial: donnees.get('soldeInitial') ?? '0',
    detenteurId: donnees.get('detenteurId') ?? '',
    banque: donnees.get('banque') ?? '',
    numeroCompte: donnees.get('numeroCompte') ?? '',
    telephone: donnees.get('telephone') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const soldeInitial =
    lu.data.soldeInitial === ''
      ? 0n
      : (lireMontant(lu.data.soldeInitial, association.devise) ?? null)
  if (soldeInitial === null || soldeInitial < 0n) {
    return { erreur: 'Solde de départ invalide.', champs: { soldeInitial: 'Montant invalide.' } }
  }

  if (lu.data.detenteurId) {
    const detenteur = await db.membre.findFirst({
      where: { id: lu.data.detenteurId, associationId: association.id },
      select: { id: true },
    })
    if (!detenteur) {
      return { erreur: 'Détenteur inconnu.', champs: { detenteurId: 'Choisissez un membre.' } }
    }
  }

  const caisse = await db.caisse.create({
    data: {
      associationId: association.id,
      nom: lu.data.nom,
      type: lu.data.type,
      soldeInitial,
      devise: association.devise.code,
      detenteurId: lu.data.detenteurId,
      banque: lu.data.banque,
      numeroCompte: lu.data.numeroCompte,
      telephone: lu.data.telephone ? normaliseTelephone(lu.data.telephone) : null,
    },
    select: { id: true, nom: true },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Ouverture de caisse',
    objetType: 'Caisse',
    objetId: caisse.id,
    changements: { nom: caisse.nom, type: lu.data.type, soldeInitial },
  })

  rafraichir(asso)
  return { succes: `${caisse.nom} ouverte.` }
}
