import { formatDate, formatDateCourte, formatTelephone, initiales } from '@core/format'
import { CodeQr } from '@modules/membres/code-qr'
import { vCarteMembre } from '@modules/membres/qr'

/**
 * Carte de membre, recto et verso.
 *
 * Ce que porte réellement une carte d'association en Guinée : le nom de la
 * structure, celui du porteur, son numéro d'adhérent, et surtout **jusqu'à
 * quand elle vaut**. C'est cette dernière mention qui en fait autre chose
 * qu'un souvenir — sans elle, une carte de 2019 se présente encore en 2026.
 *
 * Composants serveur : aucune interaction, et l'impression se fait par le
 * navigateur.
 */
export type MembreDeCarte = {
  id: string
  numero: string
  nom: string
  categorie: string | null
  telephone: string | null
  adhereLe: Date
  photoUrl: string | null
  contactUrgenceNom: string | null
  contactUrgenceLien: string | null
  contactUrgenceTelephone: string | null
}

export type AssociationDeCarte = {
  nom: string
  denomination: string | null
  numeroRecepisse: string | null
  dateRecepisse: Date | null
  telephone: string | null
  telephone2: string | null
  email: string | null
  adresse: string | null
  quartier: string | null
  commune: string | null
  prefecture: string | null
}

export function CarteMembre({
  membre,
  association,
  valableJusquau,
  avecVerso,
}: {
  membre: MembreDeCarte
  association: AssociationDeCarte
  valableJusquau: string
  /**
   * Le verso est-il imprimé ?
   *
   * Le recto s'adapte : récépissé et signature vivent au dos quand il
   * existe, et reviennent en pied de recto quand la carte s'imprime sur une
   * seule face. Sans cela, l'une des deux impressions perdrait ces mentions
   * — ou les répéterait des deux côtés.
   */
  avecVerso: boolean
}) {
  return (
    <div className="carte-membre">
      <div className="carte-membre-bandeau flex items-center gap-2 px-3 py-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-white/20 text-[9px] font-bold">
          {initiales(association.nom)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[9px] font-semibold uppercase tracking-wide">
            {association.denomination ?? association.nom}
          </span>
          <span className="block text-[8px] opacity-90">Carte de membre</span>
        </span>
      </div>

      <div className="flex flex-1 gap-3 px-3 py-2.5">
        {/* Photo si le membre en a une, initiales sinon : une carte sans
            visage reste une carte, une carte avec un cadre vide fait négligé. */}
        {membre.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={membre.photoUrl}
            alt=""
            className="h-[20mm] w-[15mm] shrink-0 rounded-sm object-cover"
          />
        ) : (
          <span className="carte-membre-vignette flex h-[20mm] w-[15mm] shrink-0 items-center justify-center rounded-sm text-base font-bold">
            {initiales(membre.nom)}
          </span>
        )}

        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold leading-tight">{membre.nom}</p>
            <p className="tabular text-[9px] text-[#414b5c]">{membre.numero}</p>
            {membre.categorie ? (
              <p className="truncate text-[9px] text-[#414b5c]">{membre.categorie}</p>
            ) : null}
          </div>

          <div className="text-[8px] leading-snug text-[#414b5c]">
            {membre.telephone ? (
              <p className="tabular">{formatTelephone(membre.telephone)}</p>
            ) : null}
            <p className="tabular">Membre depuis le {formatDateCourte(membre.adhereLe)}</p>
          </div>
        </div>

        {/* Code QR : scanné, il ajoute le membre aux contacts du téléphone.
            Le serveur n'envoie que la fiche de contact ; le tracé se calcule
            dans le navigateur, pour ne pas payer 5 ms de processeur par
            carte — 172 sur une planche complète. */}
        <CodeQr
          texte={vCarteMembre(membre, association.denomination ?? association.nom)}
          etiquette={`Fiche de contact de ${membre.nom}`}
        />
      </div>

      <div className="flex items-end justify-between gap-2 border-t border-[#dfe4ec] px-3 py-1.5">
        <span className="min-w-0">
          <span className="block text-[7px] uppercase tracking-wide text-[#5b6576]">
            Valable jusqu&apos;au
          </span>
          <span className="tabular block text-[9px] font-semibold">{valableJusquau}</span>
        </span>

        <span className="min-w-0 text-right">
          {avecVerso ? (
            association.telephone ? (
              <span className="tabular block truncate text-[7px] text-[#5b6576]">
                {formatTelephone(association.telephone)}
              </span>
            ) : null
          ) : (
            <>
              {association.numeroRecepisse ? (
                <span className="tabular block truncate text-[7px] text-[#5b6576]">
                  Récépissé {association.numeroRecepisse}
                </span>
              ) : null}
              <span className="block text-[7px] text-[#5b6576]">Le président</span>
            </>
          )}
        </span>
      </div>
    </div>
  )
}

/**
 * Verso de la carte.
 *
 * Une carte de membre n'est pas qu'un badge, c'est un petit contrat. Le dos
 * porte donc ce que le recto ne peut pas dire : à quoi engage sa détention,
 * où joindre l'association, et la place des deux signatures — c'est elle qui
 * rend la carte opposable.
 *
 * Le numéro d'adhérent y figure aussi, en petit. Il n'est pas là pour être
 * lu par le porteur mais par celui qui imprime : sur une planche
 * recto-verso, c'est ce qui permet de vérifier d'un coup d'œil que les deux
 * faces se correspondent.
 */
export function VersoCarteMembre({
  membre,
  association,
}: {
  membre: MembreDeCarte
  association: AssociationDeCarte
}) {
  const siege = [association.adresse, association.quartier, association.commune]
    .filter(Boolean)
    .join(', ')

  // Le lien de parenté se colle au nom, le numéro s'en détache : « Mariama
  // Bah (épouse) · 622 00 00 01 ». Un nom sans numéro reste utile — on
  // demandera autour de soi ; un numéro sans nom aussi.
  const aPrevenir = [
    membre.contactUrgenceNom
      ? membre.contactUrgenceNom +
        (membre.contactUrgenceLien ? ` (${membre.contactUrgenceLien})` : '')
      : null,
    membre.contactUrgenceTelephone ? formatTelephone(membre.contactUrgenceTelephone) : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="carte-membre">
      {/* Le même bandeau qu'au recto : deux faces qui se ressemblent se
          collationnent sans hésiter quand on ramasse les feuilles. */}
      <div className="carte-membre-bandeau flex items-baseline justify-between gap-2 px-3 py-1.5">
        <span className="min-w-0 truncate text-[8px] font-semibold uppercase tracking-wide">
          {association.denomination ?? association.nom}
        </span>
        <span className="tabular shrink-0 text-[7px] opacity-90">{membre.numero}</span>
      </div>

      {/* Le corps occupe toute la hauteur restante et répartit ses deux blocs :
          un dos de carte à moitié vide se lit comme un dos inachevé. */}
      <div className="flex flex-1 gap-3 px-3 py-2">
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-[7px] font-semibold uppercase tracking-wide text-[#5b6576]">
            Conditions
          </p>
          <ul className="mt-1.5 flex flex-1 flex-col justify-around text-[8px] leading-tight text-[#2b3444]">
            <li>Carte strictement personnelle et incessible.</li>
            <li>À présenter à chaque assemblée et sur demande du bureau.</li>
            <li>En cas de perte ou de vol, prévenir le secrétariat.</li>
            <li>Propriété de l&apos;association, à restituer en cas de sortie.</li>
          </ul>
        </div>

        <div className="flex w-[28mm] shrink-0 flex-col border-l border-[#dfe4ec] pl-3">
          <p className="text-[7px] font-semibold uppercase tracking-wide text-[#5b6576]">
            L&apos;association
          </p>
          <div className="mt-1.5 flex flex-1 flex-col justify-around text-[8px] leading-tight text-[#2b3444]">
            {/* L'adresse tient sur deux lignes : coupée à une, il ne reste
                souvent que « Immeuble… », qui ne mène nulle part. */}
            {siege ? <p className="line-clamp-2">{siege}</p> : null}
            {association.prefecture ? <p className="truncate">{association.prefecture}</p> : null}
            {association.telephone ? (
              <p className="tabular">{formatTelephone(association.telephone)}</p>
            ) : null}
            {association.telephone2 ? (
              <p className="tabular">{formatTelephone(association.telephone2)}</p>
            ) : null}
            {/* Coupée, une adresse électronique ne mène nulle part. Un cran
                plus petit, la plupart tiennent sur une ligne ; les plus
                longues passent à la suivante au lieu de perdre leur domaine. */}
            {association.email ? (
              <p className="break-words text-[7px]">{association.email}</p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Personne à prévenir.

          C'est la mention que quelqu'un cherchera en tremblant, dans une
          cour d'hôpital, sur une carte trouvée dans une poche. Elle a donc
          son propre aplat : le reste du dos se lit à tête reposée, pas
          elle. Elle disparaît entièrement quand la fiche ne la porte pas —
          un cadre « à compléter » sur une carte plastifiée ne se complète
          jamais. */}
      {aPrevenir ? (
        <div className="carte-membre-urgence px-3 py-1">
          <p className="text-[6.5px] font-bold uppercase tracking-wide">
            En cas d&apos;urgence, prévenir
          </p>
          <p className="truncate text-[8px] font-semibold leading-tight">{aPrevenir}</p>
        </div>
      ) : null}

      <div className="border-t border-[#dfe4ec] px-3 py-1.5">
        {association.numeroRecepisse ? (
          <p className="tabular truncate text-[7px] text-[#5b6576]">
            Récépissé n° {association.numeroRecepisse}
            {association.dateRecepisse ? ` du ${formatDate(association.dateRecepisse)}` : ''}
          </p>
        ) : null}

        {/* L'écart au-dessus n'est pas une marge : c'est la place où la main
            passe. Un trait collé au texte qui le précède ne se signe pas. */}
        <div className="mt-3.5 flex items-end gap-4">
          <span className="min-w-0 flex-1 border-t border-dotted border-[#98a3b4] pt-0.5 text-[7px] text-[#5b6576]">
            Signature du porteur
          </span>
          <span className="min-w-0 flex-1 border-t border-dotted border-[#98a3b4] pt-0.5 text-right text-[7px] text-[#5b6576]">
            Le président
          </span>
        </div>
      </div>
    </div>
  )
}
