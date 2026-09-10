import type { Metadata } from 'next'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { NATURE_LIBELLES, ROLE_LIBELLES, type Nature, type Role } from '@core/enums'
import { formatDate, formatTelephone, versSaisieDate } from '@core/format'
import { PACKS, packsSuggeres } from '@core/packs'
import { Carte, EnteteCarte, EntetePage, Indicateur, Pastille } from '@core/ui/composants'
import { BoutonRedonnerAcces } from '@modules/association/bouton-acces'
import {
  ArchiverCategorie,
  ChoixComptabilite,
  ChoixDevise,
  FormulaireAssociation,
  FormulaireCategorie,
  InterrupteurPack,
} from '@modules/association/formulaires'

export const metadata: Metadata = { title: 'Réglages' }

export default async function PageReglages(props: PageProps<'/[asso]/reglages'>) {
  const { asso } = await props.params
  const { association, packs, peut } = await exigerPermission(asso, 'association.parametres')

  const [fiche, categories, membres, mouvements, appels, adhesions] = await Promise.all([
    db.association.findUniqueOrThrow({
      where: { id: association.id },
      select: {
        nom: true,
        denomination: true,
        nature: true,
        email: true,
        telephone: true,
        telephone2: true,
        siteWeb: true,
        adresse: true,
        quartier: true,
        commune: true,
        prefecture: true,
        region: true,
        numeroRecepisse: true,
        dateRecepisse: true,
        numeroAgrement: true,
        nif: true,
        niveauComptable: true,
        creeeLe: true,
      },
    }),
    db.categorieMembre.findMany({
      where: { associationId: association.id },
      orderBy: [{ archiveeLe: 'asc' }, { position: 'asc' }],
      select: {
        id: true,
        nom: true,
        code: true,
        description: true,
        droitDeVote: true,
        exemptCotisation: true,
        archiveeLe: true,
        _count: { select: { membres: true } },
      },
    }),
    db.membre.count({ where: { associationId: association.id } }),
    db.mouvementCaisse.count({ where: { associationId: association.id } }),
    db.appelCotisation.count({ where: { associationId: association.id } }),
    db.adhesion.findMany({
      where: { associationId: association.id, sortiLe: null },
      orderBy: { entreLe: 'asc' },
      select: {
        id: true,
        role: true,
        fonction: true,
        compte: { select: { prenom: true, nom: true, telephone: true } },
      },
    }),
  ])

  const suggeres = new Set(packsSuggeres(fiche.nature))
  const deviseVerrouillee = mouvements > 0 || appels > 0

  return (
    <>
      <EntetePage
        titre="Réglages"
        description="L’identité de l’association, ses modules, ses catégories de membres."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicateur
          libelle="Nature"
          valeur={NATURE_LIBELLES[fiche.nature as Nature] ?? fiche.nature}
          precision={`Créée le ${formatDate(fiche.creeeLe)}`}
          className="col-span-2"
        />
        <Indicateur
          libelle="Modules actifs"
          valeur={`${packs.size} / ${PACKS.length}`}
          precision="En plus du socle"
        />
        <Indicateur
          libelle="Devise"
          valeur={association.devise.code}
          precision={deviseVerrouillee ? 'Figée par les écritures' : 'Modifiable'}
        />
      </div>

      <Carte className="mt-4">
        <EnteteCarte
          titre="Modules"
          description="Le socle — membres, cotisations, caisse, réunions, documents — sert toute association. Le reste s’active selon ce que fait la vôtre."
        />

        <div className="divide-y divide-line">
          {PACKS.map((pack) => (
            <InterrupteurPack
              key={pack.cle}
              asso={asso}
              cle={pack.cle}
              nom={pack.nom}
              description={pack.description}
              actif={packs.has(pack.cle)}
              suggere={suggeres.has(pack.cle)}
            />
          ))}
        </div>
      </Carte>

      <Carte className="mt-4">
        <EnteteCarte titre="Identité" description="Ce qui figure sur les documents officiels." />
        <FormulaireAssociation
          asso={asso}
          valeurs={{
            nom: fiche.nom,
            denomination: fiche.denomination ?? '',
            nature: fiche.nature,
            email: fiche.email ?? '',
            telephone: fiche.telephone ?? '',
            telephone2: fiche.telephone2 ?? '',
            siteWeb: fiche.siteWeb ?? '',
            adresse: fiche.adresse ?? '',
            quartier: fiche.quartier ?? '',
            commune: fiche.commune ?? '',
            prefecture: fiche.prefecture ?? '',
            region: fiche.region ?? '',
            numeroRecepisse: fiche.numeroRecepisse ?? '',
            dateRecepisse: fiche.dateRecepisse ? versSaisieDate(fiche.dateRecepisse) : '',
            numeroAgrement: fiche.numeroAgrement ?? '',
            nif: fiche.nif ?? '',
          }}
        />
      </Carte>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Carte className="self-start">
          <EnteteCarte
            titre="Comptabilité"
            description="Deux niveaux : on peut commencer simple et se mettre en conformité plus tard."
          />
          <ChoixComptabilite asso={asso} niveau={fiche.niveauComptable} />
        </Carte>

        <Carte className="self-start">
          <EnteteCarte titre="Devise" description="Choisie à la création, figée dès la première écriture." />
          <ChoixDevise
            asso={asso}
            devise={association.devise.code}
            verrouille={deviseVerrouillee}
          />
        </Carte>
      </div>

      <Carte className="mt-4">
        <EnteteCarte
          titre="Catégories de membres"
          description="Elles déterminent le barème de cotisation et le droit de vote."
          action={
            <span className="tabular text-sm text-ink-faint">
              {membres} membre{membres > 1 ? 's' : ''}
            </span>
          }
        />

        <ul className="divide-y divide-line">
          {categories.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className={`truncate font-medium ${c.archiveeLe ? 'text-ink-faint' : 'text-ink'}`}>
                  {c.nom}
                  <span className="ml-2 text-xs font-normal text-ink-faint">{c.code}</span>
                </p>
                <p className="truncate text-xs text-ink-faint">
                  {c._count.membres} membre{c._count.membres > 1 ? 's' : ''}
                  {c.droitDeVote ? ' · vote en assemblée' : ' · sans droit de vote'}
                  {c.exemptCotisation ? ' · dispensé de cotisation' : ''}
                </p>
                {c.description ? (
                  <p className="truncate text-xs text-ink-faint">{c.description}</p>
                ) : null}
              </div>

              <div className="shrink-0 text-right">
                {c.archiveeLe ? <Pastille ton="neutre">Archivée</Pastille> : null}
                <ArchiverCategorie
                  asso={asso}
                  categorieId={c.id}
                  archivee={c.archiveeLe !== null}
                />
              </div>
            </li>
          ))}
        </ul>

        <div className="border-t border-line">
          <details>
            <summary className="min-h-cible cursor-pointer list-none px-4 py-3 text-sm font-medium text-brand hover:bg-surface-muted sm:px-5">
              Créer une catégorie
            </summary>
            <FormulaireCategorie asso={asso} />
          </details>
        </div>
      </Carte>

      <Carte className="mt-4">
        <EnteteCarte
          titre="Accès à l’application"
          description="Qui peut se connecter, et à quel titre. Les autres membres n’ont pas de compte : c’est le bureau qui saisit."
        />

        {/* C'est ici que se règle la perte de mot de passe la plus fréquente.
            Le lien envoyé par courriel suppose une adresse électronique, que
            la plupart des responsables n'ont pas : leur recours est de venir
            voir le bureau, qui leur redonne un mot de passe provisoire. */}
        <ul className="divide-y divide-line">
          {adhesions.map((a) => (
            <li key={a.id} className="px-4 py-3 sm:px-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {a.compte.prenom} {a.compte.nom}
                  </p>
                  <p className="tabular truncate text-xs text-ink-faint">
                    {formatTelephone(a.compte.telephone)}
                    {a.fonction ? ` · ${a.fonction}` : ''}
                  </p>
                </div>
                <Pastille ton="marque">{ROLE_LIBELLES[a.role as Role] ?? a.role}</Pastille>
              </div>

              {peut('association.acces') ? (
                <div className="mt-2.5">
                  <BoutonRedonnerAcces
                    asso={asso}
                    adhesionId={a.id}
                    nom={`${a.compte.prenom} ${a.compte.nom}`}
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </Carte>
    </>
  )
}
