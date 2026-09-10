'use server'

import type { Route } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { creerJeton, empreinteJeton } from '@core/auth/jeton'
import { doitEtreRehachee, hacherMotDePasse, verifierMotDePasse } from '@core/auth/mot-de-passe'
import { verifierRobustesse } from '@core/auth/regles-mot-de-passe'
import { fermerSession, ouvrirSession } from '@core/auth/session'
import { db } from '@core/db'
import { sendEmail } from '@core/email/send'
import { passwordResetEmail } from '@core/email/templates'
import { normaliseTelephone } from '@core/format'
import { erreursDeChamp, type EtatFormulaire } from '@core/formulaire'

/**
 * Empreinte de comparaison, dérivée d'un secret aléatoire jeté aussitôt.
 *
 * Elle ne correspond à aucun mot de passe : elle sert uniquement à faire
 * durer un identifiant inconnu aussi longtemps qu'un mot de passe faux.
 * Ses paramètres suivent ceux en vigueur, sinon la différence de durée
 * trahirait à nouveau l'absence de compte.
 */
const EMPREINTE_FACTICE =
  'pbkdf2$sha256$600000$VoGNpYZbPJmJELzCR0w0bA==$kqxc5ofltRSr980/FawKqjhopBFqkuWBI793VtTNxeo='

const schemaConnexion = z.object({
  identifiant: z.string().trim().min(1, 'Renseignez votre numéro ou votre e-mail.'),
  motDePasse: z.string().min(1, 'Mot de passe requis.'),
  suite: z.string().optional(),
})

/**
 * Connexion par **numéro de téléphone ou adresse e-mail**.
 *
 * Le numéro passe en premier : en Guinée, beaucoup de responsables
 * d'association n'ont pas d'adresse e-mail, mais tous ont une ligne. Un seul
 * champ accepte les deux, pour éviter de faire choisir avant de saisir.
 */
export async function connexion(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const lu = schemaConnexion.safeParse({
    identifiant: donnees.get('identifiant'),
    motDePasse: donnees.get('motDePasse'),
    suite: donnees.get('suite') ?? undefined,
  })

  if (!lu.success) {
    return { erreur: lu.error.issues[0]?.message ?? 'Formulaire incomplet.' }
  }

  const { identifiant, motDePasse, suite } = lu.data
  const estEmail = identifiant.includes('@')

  const compte = await db.compte.findFirst({
    where: estEmail
      ? { email: identifiant.toLowerCase().trim() }
      : { telephone: normaliseTelephone(identifiant) },
    select: { id: true, motDePasseHash: true, desactiveLe: true },
  })

  // Message identique dans les deux cas : distinguer « compte inconnu » de
  // « mot de passe faux » permettrait d'énumérer les comptes inscrits.
  const refus = { erreur: 'Identifiant ou mot de passe incorrect.' }

  if (!compte?.motDePasseHash) {
    /*
      Comparaison factice, pour que la réponse prenne le même temps qu'un
      échec de mot de passe et ne trahisse pas l'absence de compte.

      L'empreinte est au format en vigueur, jamais une ancienne : sur
      Cloudflare Workers, vérifier du bcrypt dépasse le budget processeur
      d'une requête. Une empreinte héritée ici permettrait de saturer le
      service en enchaînant les identifiants inconnus.
    */
    await verifierMotDePasse(motDePasse, EMPREINTE_FACTICE)
    return refus
  }

  if (compte.desactiveLe) {
    return { erreur: 'Ce compte a été désactivé. Contactez le président de votre association.' }
  }

  if (!(await verifierMotDePasse(motDePasse, compte.motDePasseHash))) return refus

  /*
    Reprise silencieuse de l'empreinte.

    Un compte haché avec l'ancien algorithme se met à jour à sa première
    connexion réussie — le mot de passe en clair n'est disponible qu'ici.
    Sans cela, une empreinte bcrypt survivrait indéfiniment et continuerait
    de coûter à chaque connexion ce que Workers refuse de payer.
  */
  if (doitEtreRehachee(compte.motDePasseHash)) {
    await db.compte.update({
      where: { id: compte.id },
      data: { motDePasseHash: await hacherMotDePasse(motDePasse) },
    })
  }

  const entetes = await headers()
  await ouvrirSession(compte.id, {
    adresseIp: entetes.get('x-forwarded-for'),
    navigateur: entetes.get('user-agent'),
  })

  await db.compte.update({
    where: { id: compte.id },
    data: { derniereConnexionLe: new Date() },
  })

  // `suite` vient de l'URL : on n'accepte qu'un chemin interne. `//exemple.gn`
  // est un chemin protocole-relatif, qui ferait sortir du site.
  const interne = suite && suite.startsWith('/') && !suite.startsWith('//')
  redirect((interne ? suite : await accueil(compte.id)) as Route)
}

/**
 * Où atterrir après s'être identifié.
 *
 * Un seul rattachement — le cas de presque tout le monde — et le choix n'a
 * pas lieu d'être : on entre directement dans l'association.
 *
 * Cette décision appartient à la connexion, pas à la page de liste. C'est
 * elle qui l'assurait autrefois, en redirigeant dès qu'elle ne trouvait
 * qu'une association ; le lien « mes associations » de l'en-tête y rebondissait
 * donc aussitôt, et la liste — donc le bouton qui permet d'en créer une
 * seconde — restait hors d'atteinte.
 */
async function accueil(compteId: string): Promise<string> {
  const adhesions = await db.adhesion.findMany({
    where: { compteId, sortiLe: null, association: { archiveeLe: null } },
    select: { association: { select: { slug: true } } },
    orderBy: [{ parDefaut: 'desc' }, { entreLe: 'asc' }],
    take: 2,
  })

  return adhesions.length === 1 ? `/${adhesions[0]!.association.slug}/aujourdhui` : '/associations'
}

export async function deconnexion(): Promise<void> {
  await fermerSession()
  redirect('/connexion')
}

// ── Inscription ──────────────────────────────────────────────

const schemaInscription = z
  .object({
    prenom: z.string().trim().min(1, 'Prénom requis.').max(60),
    nom: z.string().trim().min(1, 'Nom requis.').max(60),
    telephone: z.string().trim().max(30),
    email: z.string().trim().toLowerCase().max(160),
    motDePasse: z.string(),
  })
  .superRefine((v, ctx) => {
    // Le téléphone d'abord, l'e-mail ensuite, l'un des deux suffit : beaucoup
    // de responsables d'association n'ont pas d'adresse électronique, et en
    // exiger une fermerait la porte à ceux à qui l'outil est destiné.
    if (!v.telephone && !v.email) {
      ctx.addIssue({
        code: 'custom',
        path: ['telephone'],
        message: 'Donnez au moins un numéro de téléphone.',
      })
    }
    if (v.email && !z.email().safeParse(v.email).success) {
      ctx.addIssue({ code: 'custom', path: ['email'], message: 'Adresse e-mail invalide.' })
    }
    const souci = verifierRobustesse(v.motDePasse)
    if (souci) ctx.addIssue({ code: 'custom', path: ['motDePasse'], message: souci })
  })

/**
 * Création d'un compte.
 *
 * Un compte n'est pas une association : c'est une personne. La même se
 * retrouve souvent secrétaire ici et trésorière là — d'où deux objets
 * distincts, reliés par une adhésion.
 */
export async function inscription(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const lu = schemaInscription.safeParse({
    prenom: donnees.get('prenom') ?? '',
    nom: donnees.get('nom') ?? '',
    telephone: donnees.get('telephone') ?? '',
    email: donnees.get('email') ?? '',
    motDePasse: donnees.get('motDePasse') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const telephone = lu.data.telephone ? normaliseTelephone(lu.data.telephone) : null
  const email = lu.data.email || null

  /*
    Ici, on annonce qu'un identifiant est déjà pris.

    C'est une fuite assumée : sans elle, quelqu'un dont le numéro sert déjà
    ne comprendrait pas pourquoi son inscription échoue, et l'information
    reste de toute façon accessible en tentant une réinitialisation. La
    connexion, elle, demeure muette — c'est là que l'énumération coûterait.
  */
  const existant = await db.compte.findFirst({
    where: { OR: [...(telephone ? [{ telephone }] : []), ...(email ? [{ email }] : [])] },
    select: { telephone: true },
  })

  if (existant) {
    const memeNumero = Boolean(telephone) && existant.telephone === telephone
    return {
      erreur: memeNumero
        ? 'Un compte existe déjà avec ce numéro.'
        : 'Un compte existe déjà avec cette adresse e-mail.',
      champs: memeNumero ? { telephone: 'Déjà utilisé.' } : { email: 'Déjà utilisée.' },
    }
  }

  const compte = await db.compte.create({
    data: {
      prenom: lu.data.prenom,
      nom: lu.data.nom,
      telephone,
      email,
      motDePasseHash: await hacherMotDePasse(lu.data.motDePasse),
    },
    select: { id: true },
  })

  const entetes = await headers()
  await ouvrirSession(compte.id, {
    adresseIp: entetes.get('x-forwarded-for'),
    navigateur: entetes.get('user-agent'),
  })

  redirect('/associations')
}

// ── Mot de passe oublié ──────────────────────────────────────

/** Au-delà, le lien ne vaut plus rien : un courriel traîne longtemps. */
const VALIDITE_JETON_MINUTES = 60

/**
 * Délai avant qu'une nouvelle demande ne parte.
 *
 * Sans lui, un formulaire public suffit à inonder la boîte de quelqu'un
 * d'autre. Le lien déjà envoyé reste valable pendant ce temps.
 */
const DELAI_ENTRE_DEMANDES_MINUTES = 2

/**
 * Adresse publique de l'application, telle que le navigateur la voit.
 *
 * Déduite de la requête plutôt que d'une variable d'environnement : un lien
 * de réinitialisation qui pointe sur le mauvais hôte est un lien mort, et
 * c'est exactement le réglage qu'on oublie de poser en production.
 */
async function origine(): Promise<string> {
  const entetes = await headers()
  const hote = entetes.get('host')
  if (!hote) return process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

  const protocole =
    entetes.get('x-forwarded-proto') ?? (hote.startsWith('localhost') ? 'http' : 'https')
  return `${protocole}://${hote}`
}

/**
 * Demande de réinitialisation.
 *
 * **La réponse ne dépend jamais de ce qui a été trouvé.** Dire « aucun compte
 * à ce numéro » offrirait un annuaire des adhérents à qui essaierait des
 * numéros au hasard.
 *
 * Elle couvre donc les deux issues, dont celle qui concerne le plus de monde
 * ici : un compte sans adresse électronique, pour lequel aucun lien ne peut
 * partir. Ce n'est pas une lacune de l'outil mais la réalité du terrain — et
 * le recours existe, il passe par le bureau, qui redonne un mot de passe
 * provisoire depuis les réglages.
 */
export async function demanderReinitialisation(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const identifiant = String(donnees.get('identifiant') ?? '').trim()
  if (!identifiant) return { erreur: 'Renseignez votre numéro ou votre e-mail.' }

  const reponse: EtatFormulaire = {
    succes:
      'Si un compte correspond et qu’une adresse e-mail y est enregistrée, un lien vient de ' +
      `partir. Il vaut ${VALIDITE_JETON_MINUTES} minutes et ne sert qu’une fois. Sans adresse ` +
      'e-mail, seul le président ou le secrétaire de votre association peut vous redonner un ' +
      'accès : adressez-vous à lui.',
  }

  const estEmail = identifiant.includes('@')
  const compte = await db.compte.findFirst({
    where: estEmail
      ? { email: identifiant.toLowerCase() }
      : { telephone: normaliseTelephone(identifiant) },
    select: { id: true, prenom: true, email: true, desactiveLe: true },
  })

  if (!compte?.email || compte.desactiveLe) return reponse

  const recente = await db.jetonReinitialisation.findFirst({
    where: {
      compteId: compte.id,
      utiliseLe: null,
      creeLe: { gt: new Date(Date.now() - DELAI_ENTRE_DEMANDES_MINUTES * 60_000) },
    },
    select: { id: true },
  })
  if (recente) return reponse

  // Les demandes précédentes tombent : un ancien lien qui traîne dans une
  // boîte est une porte laissée ouverte.
  await db.jetonReinitialisation.deleteMany({ where: { compteId: compte.id, utiliseLe: null } })

  const { clair, empreinte } = creerJeton()
  await db.jetonReinitialisation.create({
    data: {
      compteId: compte.id,
      jetonHash: empreinte,
      expireLe: new Date(Date.now() + VALIDITE_JETON_MINUTES * 60_000),
    },
  })

  const message = passwordResetEmail({
    firstName: compte.prenom,
    resetUrl: `${await origine()}/reinitialiser?jeton=${clair}`,
    expiresInMinutes: VALIDITE_JETON_MINUTES,
  })

  await sendEmail({
    to: compte.email,
    subject: message.subject,
    html: message.html,
    text: message.text,
  })

  return reponse
}

// ── Choix d'un nouveau mot de passe ──────────────────────────

/**
 * Applique une réinitialisation.
 *
 * Le jeton est consommé **avant** le changement, et à la condition qu'il ne
 * l'ait pas déjà été : deux ouvertures simultanées du même lien ne doivent
 * pas aboutir à deux mots de passe différents, dont un seul serait connu de
 * son propriétaire.
 */
export async function reinitialiser(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const jeton = String(donnees.get('jeton') ?? '')
  const motDePasse = String(donnees.get('motDePasse') ?? '')
  const confirmation = String(donnees.get('confirmation') ?? '')

  const perime: EtatFormulaire = { erreur: 'Ce lien n’est plus valable. Demandez-en un nouveau.' }
  if (!jeton) return perime

  const souci = verifierRobustesse(motDePasse)
  if (souci) return { erreur: souci, champs: { motDePasse: souci } }

  if (motDePasse !== confirmation) {
    return { erreur: 'Les deux saisies diffèrent.', champs: { confirmation: 'Ne correspond pas.' } }
  }

  const enregistrement = await db.jetonReinitialisation.findUnique({
    where: { jetonHash: empreinteJeton(jeton) },
    select: { id: true, compteId: true, expireLe: true, utiliseLe: true },
  })

  if (!enregistrement || enregistrement.utiliseLe || enregistrement.expireLe < new Date()) {
    return perime
  }

  const consomme = await db.jetonReinitialisation.updateMany({
    where: { id: enregistrement.id, utiliseLe: null },
    data: { utiliseLe: new Date() },
  })
  if (consomme.count === 0) return perime

  await db.compte.update({
    where: { id: enregistrement.compteId },
    data: { motDePasseHash: await hacherMotDePasse(motDePasse) },
  })

  /*
    Toutes les sessions tombent, et dans cet ordre.

    Quelqu'un qui réinitialise son mot de passe le fait souvent parce qu'il
    soupçonne quelque chose. Laisser vivre les sessions ouvertes ailleurs
    rendrait l'opération décorative. La nouvelle s'ouvre après, pour ne pas
    se révoquer elle-même.
  */
  await db.session.updateMany({
    where: { compteId: enregistrement.compteId, revoqueeLe: null },
    data: { revoqueeLe: new Date() },
  })

  const entetes = await headers()
  await ouvrirSession(enregistrement.compteId, {
    adresseIp: entetes.get('x-forwarded-for'),
    navigateur: entetes.get('user-agent'),
  })

  redirect((await accueil(enregistrement.compteId)) as Route)
}
