'use server'

import { revalidatePath } from 'next/cache'

import { journaliser } from '@core/audit'
import { exigerPermission } from '@core/auth/dal'
import { motDePasseProvisoire } from '@core/auth/jeton'
import { hacherMotDePasse } from '@core/auth/mot-de-passe'
import { db } from '@core/db'
import type { EtatFormulaire } from '@core/formulaire'

/**
 * Redonner un accès depuis le bureau.
 *
 * **C'est le vrai chemin de récupération, ici.** Le lien envoyé par courriel
 * suppose une adresse électronique ; or la plupart des responsables
 * d'association guinéens n'en ont pas, et se connectent avec leur numéro. Le
 * « mot de passe oublié » ne leur servirait à rien.
 *
 * Le recours est donc celui qu'ils emploient déjà pour tout le reste : on va
 * voir le président ou le secrétaire. Il délivre un mot de passe provisoire,
 * lisible, qui se dicte au téléphone ou se recopie d'un carnet.
 *
 * Ce pouvoir est réel — il permet d'entrer dans le compte d'un autre membre
 * du bureau. Trois garde-fous l'encadrent : il exige la permission
 * `association.acces`, il ne s'applique qu'aux comptes rattachés à cette
 * association, et il laisse une trace nominative au journal. Une association
 * qui s'inquiète de qui l'a exercé peut le lire.
 */
export async function redonnerAcces(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const adhesionId = String(donnees.get('adhesionId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'association.acces')

  const adhesion = await db.adhesion.findFirst({
    where: { id: adhesionId, associationId: association.id },
    select: {
      compte: { select: { id: true, prenom: true, nom: true, desactiveLe: true } },
    },
  })
  if (!adhesion) return { erreur: 'Accès introuvable.' }

  /*
    Pas sur soi-même.

    Révoquer ses propres sessions au milieu de l'opération déconnecterait
    celui qui la lance, qui verrait une redirection plutôt qu'un mot de
    passe — et croirait à une panne. Pour son propre compte, le chemin est
    « mot de passe oublié ».
  */
  if (adhesion.compte.id === compte.id) {
    return {
      erreur:
        'Pour votre propre compte, passez par « mot de passe oublié » depuis l’écran de connexion.',
    }
  }

  if (adhesion.compte.desactiveLe) {
    return { erreur: 'Ce compte est désactivé. Réactivez-le avant de lui redonner un accès.' }
  }

  const provisoire = motDePasseProvisoire()

  await db.compte.update({
    where: { id: adhesion.compte.id },
    data: { motDePasseHash: await hacherMotDePasse(provisoire) },
  })

  // Les sessions ouvertes tombent : si l'accès a été perdu parce qu'il était
  // entre d'autres mains, les y laisser rendrait l'opération inutile.
  await db.session.updateMany({
    where: { compteId: adhesion.compte.id, revoqueeLe: null },
    data: { revoqueeLe: new Date() },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Réinitialisation d’un accès',
    objetType: 'Compte',
    objetId: adhesion.compte.id,
    // Le mot de passe lui-même n'entre pas au journal : celui-ci se relit,
    // s'exporte, et n'a pas à conserver de secret en clair.
    changements: { beneficiaire: `${adhesion.compte.prenom} ${adhesion.compte.nom}` },
  })

  revalidatePath(`/${asso}/reglages`)

  return {
    succes: provisoire,
  }
}
