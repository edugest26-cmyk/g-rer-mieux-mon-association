'use client'

import { useActionState } from 'react'

import { LONGUEUR_MINIMALE } from '@core/auth/regles-mot-de-passe'
import type { EtatFormulaire } from '@core/formulaire'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Champ, Saisie } from '@core/ui/composants'
import {
  demanderReinitialisation,
  inscription,
  reinitialiser,
} from '@modules/compte/actions'

const AIDE_MOT_DE_PASSE = `Au moins ${LONGUEUR_MINIMALE} caractères, mêlant lettres et chiffres.`

/**
 * Création d'un compte.
 *
 * Le téléphone est demandé avant l'adresse e-mail, et c'est lui qui est
 * marqué requis : en Guinée, tout le monde a une ligne, peu ont une boîte.
 * L'adresse reste proposée parce qu'elle est, aujourd'hui, le seul moyen de
 * récupérer son accès tout seul.
 */
export function FormulaireInscription() {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(inscription, null)

  return (
    <form action={action} className="space-y-4">
      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Champ label="Prénom" erreur={etat?.champs?.prenom}>
          <Saisie name="prenom" autoComplete="given-name" required autoFocus />
        </Champ>

        <Champ label="Nom" erreur={etat?.champs?.nom}>
          <Saisie name="nom" autoComplete="family-name" required />
        </Champ>
      </div>

      <Champ
        label="Numéro de téléphone"
        erreur={etat?.champs?.telephone}
        aide="Ce sera votre identifiant de connexion."
      >
        <Saisie
          name="telephone"
          inputMode="tel"
          autoComplete="tel"
          placeholder="622 00 00 01"
          required
        />
      </Champ>

      <Champ
        label="Adresse e-mail"
        erreur={etat?.champs?.email}
        aide="Facultative, mais c’est elle qui permet de retrouver son mot de passe seul."
      >
        <Saisie name="email" type="email" autoComplete="email" />
      </Champ>

      <Champ
        label="Mot de passe"
        erreur={etat?.champs?.motDePasse}
        aide={AIDE_MOT_DE_PASSE}
      >
        <Saisie name="motDePasse" type="password" autoComplete="new-password" required />
      </Champ>

      <BoutonEnvoi className="w-full" enCours="Création…">
        Créer mon compte
      </BoutonEnvoi>
    </form>
  )
}

/**
 * Demande de réinitialisation.
 *
 * La réponse est la même quel que soit l'identifiant saisi — c'est voulu, et
 * expliqué côté serveur. Le formulaire reste donc affiché après l'envoi :
 * quelqu'un qui s'est trompé de numéro doit pouvoir recommencer sans revenir
 * en arrière.
 */
export function FormulaireOubli() {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(
    demanderReinitialisation,
    null,
  )

  return (
    <form action={action} className="space-y-4">
      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <Champ label="Numéro de téléphone ou e-mail">
        <Saisie
          name="identifiant"
          inputMode="tel"
          autoComplete="username"
          required
          autoFocus
          placeholder="622 00 00 01"
        />
      </Champ>

      <BoutonEnvoi className="w-full" enCours="Envoi…">
        Recevoir un lien
      </BoutonEnvoi>
    </form>
  )
}

/** Choix du nouveau mot de passe, au bout du lien reçu. */
export function FormulaireReinitialisation({ jeton }: { jeton: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(reinitialiser, null)

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="jeton" value={jeton} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}

      <Champ
        label="Nouveau mot de passe"
        erreur={etat?.champs?.motDePasse}
        aide={AIDE_MOT_DE_PASSE}
      >
        <Saisie
          name="motDePasse"
          type="password"
          autoComplete="new-password"
          required
          autoFocus
        />
      </Champ>

      <Champ label="Répétez-le" erreur={etat?.champs?.confirmation}>
        <Saisie name="confirmation" type="password" autoComplete="new-password" required />
      </Champ>

      <BoutonEnvoi className="w-full" enCours="Enregistrement…">
        Changer mon mot de passe
      </BoutonEnvoi>
    </form>
  )
}
