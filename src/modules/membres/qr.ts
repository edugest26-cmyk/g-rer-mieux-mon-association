/**
 * Contenu du code QR d'une carte de membre.
 *
 * **Ce qu'il contient : une vCard.** Scanné, il ajoute le membre aux
 * contacts du téléphone — nom, association, numéro. C'est l'usage réel : on
 * scanne la carte de quelqu'un pour pouvoir l'appeler.
 *
 * **Ce qu'il ne contient pas : un lien de vérification.** Une adresse du
 * type `/verifier/<identifiant>` supposerait une page publique qui, pour
 * répondre, révélerait l'appartenance d'une personne à l'association à
 * quiconque scanne — ou devine un identifiant. Vérifier une carte demande un
 * jeton signé et une page réservée au bureau ; tant que ce n'est pas fait,
 * mieux vaut ne rien promettre.
 *
 * Le contenu reste court à dessein : chaque champ ajouté densifie le code,
 * et un code trop dense imprimé sur 15 mm ne se lit plus.
 *
 * Ce fichier ne dessine rien — le tracé se calcule dans le navigateur, voir
 * `code-qr.tsx`. Il ne fait que produire le texte, ce qui ne coûte rien et
 * peut donc rester côté serveur.
 */
export function vCarteMembre(
  membre: { nom: string; numero: string; telephone: string | null },
  association: string,
): string {
  // Les virgules et points-virgules structurent une vCard : non échappés,
  // un nom comme « Barry, Alpha » couperait le champ en deux.
  const echapper = (valeur: string) => valeur.replace(/([,;\\])/g, '\\$1')

  const lignes = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${echapper(membre.nom)}`,
    `ORG:${echapper(association)}`,
  ]

  if (membre.telephone) lignes.push(`TEL;TYPE=CELL:${membre.telephone}`)
  lignes.push(`NOTE:${echapper(membre.numero)}`, 'END:VCARD')

  return lignes.join('\n')
}
