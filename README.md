# GERMA — Gérer Mieux Mon Association

> Une association bien gérée, un avenir meilleur.

SaaS multi-association : adhérents, cotisations, comptabilité, événements, gouvernance et
documents, chaque structure étant strictement cloisonnée des autres.

## Démarrer

```bash
npm install
```

Démarrez une base PostgreSQL locale — aucune installation ni Docker requis, elle est fournie
par Prisma :

```bash
npm run db:dev
```

Copiez `.env.example` vers `.env` et reportez-y l'URL affichée par la commande précédente, en
remplaçant la base `template1` par `germa`. Puis :

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

```bash
npm run dev
```

L'application est disponible sur http://localhost:3000.

### Comptes de démonstration

| Compte                  | Mot de passe      | Rôle       |
| ----------------------- | ----------------- | ---------- |
| `demo@germa.fr`      | `Association2026` | Propriétaire |
| `tresorier@germa.fr` | `Association2026` | Trésorier  |

Le second compte sert à constater le RBAC : la rubrique « Paramètres » disparaît de la
navigation, et son accès direct par URL renvoie une page 403.

## Architecture

### Multi-association (multi-tenant)

L'isolation repose sur une colonne `organizationId` portée par chaque modèle métier, et sur
un point de passage unique : `requireOrganization(slug)` dans `src/core/auth/dal.ts`. C'est la
seule fonction qui vérifie que l'utilisateur connecté appartient bien à l'association
demandée ; toutes les requêtes Prisma filtrent ensuite sur cet `organizationId`.

Deux choix méritent d'être signalés :

- une association inconnue et une association à laquelle on n'appartient pas renvoient
  **toutes deux un 404**. Répondre 403 sur la seconde révélerait son existence ;
- un identifiant d'adhérent appartenant à une autre association, injecté dans sa propre URL,
  renvoie également 404, parce que le `findFirst` porte toujours sur le couple
  `{ id, organizationId }`.

### Authentification

Sessions **opaques stockées en base** plutôt que JWT autoporteurs : le cookie ne contient
qu'un secret aléatoire dont seul le SHA-256 est conservé, ce qui rend les sessions
révocables immédiatement.

Le `proxy.ts` (ex-middleware, renommé dans Next.js 16) ne fait qu'un contrôle *optimiste* de
présence du cookie. Il ne redirige délibérément pas un porteur de cookie hors de la page de
connexion : ne sachant pas si ce cookie est encore valide, il provoquerait une boucle
infinie avec la DAL dès qu'une session expire. Cette redirection est faite par la page de
connexion, qui valide réellement la session.

### Permissions

`src/core/permissions.ts` définit les permissions `domaine.action` et le socle attaché à
chaque rôle (propriétaire, administrateur, trésorier, secrétaire, responsable, adhérent,
lecteur). Le champ JSON `Membership.permissions` permet d'ajuster ce socle au cas par cas
sans créer de rôle supplémentaire. Les Server Actions qui écrivent appellent
`requirePermission()`.

### Organisation du code

Trois couches, sur le modèle de GMA :

| Dossier | Rôle |
| ------- | ---- |
| `src/core/` | Le socle : base, authentification, permissions, rubriques, e-mail, composants d'interface. Ne connaît aucun métier. |
| `src/modules/` | Un dossier par métier — adhérents, cotisations, événements… — contenant ses Server Actions et ses formulaires. |
| `src/app/` | Les routes Next.js, minces : elles chargent les données et appellent les modules. |

Les alias `@core/*` et `@modules/*` sont déclarés dans `tsconfig.json`. Un module ne doit
jamais en importer un autre : ce qu'ils partagent remonte dans `core`.

### Base de données

Schéma éclaté en un fichier par module dans `prisma/schema/` :

| Fichier                     | Contenu                                                                     |
| --------------------------- | --------------------------------------------------------------------------- |
| `00-socle.prisma`           | Association, comptes, sessions, jetons, adhésions, invitations, abonnement, journal |
| `10-membres.prisma`         | Catégories, membres, compétences, barèmes, appels de cotisation, amendes    |
| `20-caisse.prisma`          | Caisses, mouvements, règlements, exercices, plan comptable, écritures, budgets |
| `30-vie-associative.prisma` | Réunions, présences et pouvoirs, résolutions, votes, mandats, documents     |
| `50-pack-entraide.prisma`   | Barème d'aide, événements familiaux, contributions                          |
| `51-pack-tontine.prisma`    | Tontines, participants, tours, mises                                        |

Conventions transverses :

- **montants en `BigInt`, dans l'unité mineure de la devise** — le franc guinéen n'a pas de
  subdivision (`deviseDecimales = 0`), l'euro en a deux. Jamais de flottant : l'erreur
  d'arrondi devient indéfendable dès qu'on additionne quelques centaines de cotisations, et
  un entier 32 bits déborderait silencieusement au-delà de 2,1 milliards GNF ;
- **statuts en `String` plutôt qu'en `enum`** : les valeurs admises et leurs libellés
  français vivent dans `src/core/enums.ts`, ce qui permet d'ajouter un statut sans migration ;
- **isolation par `associationId`** : chaque modèle métier le porte, et tout index ou
  contrainte d'unicité commence par lui ;
- **deux niveaux comptables** : livre de caisse (`MouvementCaisse`) pour la plupart des
  associations, partie double OHADA (`Ecriture` / `LigneEcriture`) pour celles qui la tiennent.

## Déploiement (Cloudflare Workers + Supabase)

L'application tourne sur Cloudflare Workers via [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare),
qui adapte la construction Next.js au runtime Workers.

> **À savoir avant de s'engager.** Cloudflare n'est pas un *adaptateur vérifié* au sens de
> Next.js : la documentation officielle précise que « le support des fonctionnalités et la
> compatibilité peuvent varier ». Et la construction signale que la prise en charge du
> middleware Node — notre `src/proxy.ts` — est **expérimentale** chez OpenNext. C'est le
> point à surveiller en premier si un comportement d'authentification devient étrange.

### 0. Le plan : Workers Paid (5 $/mois)

GERMA dépasse chacune des deux limites du plan gratuit :

| Limite | Plan gratuit | GERMA | Workers Paid |
| ------ | ------------ | ----- | ------------ |
| Taille du Worker (compressé) | 3 Mo | ~4,2 Mo | 10 Mo |
| Processeur par requête | 10 ms | ~525 ms à la connexion (PBKDF2, 600 000 itérations) | 30 s |

Le reste de l'application tiendrait en 10 ms : les pages qui lisent la base attendent le
réseau, et l'attente ne compte pas dans le temps processeur. Les codes QR, eux, sont dessinés
par le navigateur (`src/modules/membres/code-qr.tsx`).

Revenir un jour au plan gratuit demanderait de passer sous 3 Mo — minification et compilateur
Prisma « small », à quelques dizaines de Ko de la limite — et d'abaisser le hachage par
`PBKDF2_ITERATIONS` (10 000 au minimum) **avant** tout nouveau compte : une empreinte est
vérifiée avec le nombre d'itérations de sa création. Voir `wrangler.jsonc`.

Hyperdrive est inclus, à 100 000 requêtes de base par jour.

### 1. Poste de déploiement

Toutes les commandes wrangler passent par `npm run wrangler -- …`. Ce lanceur
(`scripts/wrangler.mjs`) écarte la variable `CLOUDFLARE_API_TOKEN` si elle existe — la clé
d'un autre projet, sur un autre compte Cloudflare, qui passerait sinon avant la connexion
GERMA. Le compte visé est fixé par `account_id` dans `wrangler.jsonc`.

```bash
npm run wrangler -- login
```

### 2. Base Supabase

Créez un projet **en région européenne** (les fiches adhérents sont des données personnelles
au sens du RGPD). Relevez deux chaînes (bouton *Connect* du projet) et placez-les dans
**`.env.supabase`** — surtout pas dans `.env.production` : Next.js et l'adaptateur Cloudflare
chargent ce fichier et **en embarquent les valeurs dans le Worker**. `.env.production` ne sert
qu'aux réglages publics de la construction (`NEXT_PUBLIC_APP_URL`), jamais à un secret.

| Variable       | Chaîne Supabase | Pourquoi |
| -------------- | --------------- | -------- |
| `DATABASE_URL` | **Transaction pooler** (port 6543) | Chemin de repli de l'application si Hyperdrive n'est pas lié. |
| `DIRECT_URL`   | **Session pooler** (port 5432)     | Migrate pose des verrous de session, qu'un pooler en mode transaction ne relaie pas. La *Direct connection* conviendrait aussi, mais Supabase ne la sert qu'en IPv6, que peu de réseaux atteignent. |

Les deux chaînes partagent serveur, utilisateur et mot de passe : seul le port change.

### 3. Migrations

Elles ne partent **pas** du Worker. Depuis votre poste :

```bash
npm run db:deploy:supabase
```

La commande lit `.env.supabase` ; le `.env` local reste pointé sur la base de développement.

Sur une base neuve, trois migrations s'appliquent : `init_guinee`, `contact_urgence` et
`securite_supabase`. Cette dernière ferme l'API REST que Supabase ouvre d'office sur chaque
table — voir son en-tête. **Toute nouvelle table** devra y ajouter son
`ALTER TABLE … ENABLE ROW LEVEL SECURITY`, que Prisma ne génère pas.

Ne jouez jamais `db:seed` sur la base de production : il efface et recrée l'association de
démonstration.

### 4. Hyperdrive

Un Worker ne garde pas de pool entre deux requêtes : sans intermédiaire, chaque invocation
ouvrirait sa propre connexion PostgreSQL et Supabase atteindrait sa limite en quelques
secondes de trafic. Hyperdrive tient ce pool côté Cloudflare, et c'est le seul chemin vers
PostgreSQL que Cloudflare documente depuis un Worker.

Créez-le avec la **connexion directe** (`db.<ref>.supabase.co`, port 5432, utilisateur
`postgres`) : Cloudflare l'atteint, et Hyperdrive fait lui-même le pooling. **Cache
désactivé** : par défaut, Hyperdrive resservirait pendant 60 s le résultat d'une lecture —
un paiement qui n'apparaît pas, une session encore valide après la déconnexion.

```bash
npm run wrangler -- hyperdrive create germa-db --connection-string="postgres://postgres:…@db.<ref>.supabase.co:5432/postgres" --caching-disabled
```

Reportez l'identifiant renvoyé dans `wrangler.jsonc` (`hyperdrive[0].id`).

### 5. Secrets du Worker

Facultatif, un repli si Hyperdrive venait à manquer :

```bash
npm run wrangler -- secret put DATABASE_URL
```

Puis, **si vous voulez que la réinitialisation de mot de passe fonctionne** :

```bash
npm run wrangler -- secret put RESEND_API_KEY
```

et, dans la section `vars` de `wrangler.jsonc`, `EMAIL_PROVIDER="resend"` avec un
`EMAIL_FROM` appartenant à un domaine vérifié chez le prestataire.

Sans cela le transport reste `console` : les messages sont **écrits dans les journaux du
Worker et personne ne les reçoit**. La récupération par le bureau (Réglages › Accès à
l'application) continue de fonctionner, elle ne dépend d'aucun prestataire — mais le lien
« mot de passe oublié » ne mènera nulle part.

### 6. Construire et déployer

La construction écarte du Worker l'outillage Prisma que Turbopack y trace par excès
(`outputFileTracingExcludes`, dans `next.config.ts`) : sans cela il pèserait 19 Mo
compressés, au-delà de toute limite.

```bash
npm run cf:deploy
```

Pour éprouver la construction Workers en local avant de pousser :

```bash
npm run cf:preview
```

> **Sous Windows**, la construction échoue avec `EPERM: operation not permitted, symlink`
> tant que le **mode développeur** n'est pas activé (*Paramètres › Confidentialité et
> sécurité › Espace développeurs*). Sans lui, seul un terminal administrateur — ou une
> construction sur Linux, en intégration continue — aboutit.

### 7. Premier compte

Créez votre compte via `/inscription`, puis votre association via `/associations/nouvelle`.
Fermez ensuite l'inscription publique si le service n'est pas ouvert à tous.

### Ce qui reste à vérifier en conditions réelles

Trois défauts propres à Workers ont été trouvés et corrigés en faisant tourner le Worker :
création paresseuse du client Prisma, moteur WebAssembly matérialisé à l'installation
(`scripts/wasm-workerd.mjs`, branché sur `postinstall`), et **un client par requête** — un
client mis en cache détient une socket, et le runtime refuse qu'un objet d'entrée-sortie créé
pendant une requête serve à une autre.

Reste un symptôme non élucidé : sous `wrangler dev`, les pages authentifiées qui enchaînent
plusieurs requêtes échouent sur `Connection terminated unexpectedly`. Or `wrangler dev`
**émule** Hyperdrive au lieu de l'exécuter ; impossible de dire si le défaut est celui de
l'émulateur ou du code. C'est la première chose à observer sur le vrai déploiement.

## E-mails

Aucune dépendance : l'API REST du prestataire est appelée avec `fetch` (`src/core/email/`).
Changer de fournisseur revient à réécrire une seule fonction.

Sans `EMAIL_PROVIDER`, **rien n'est envoyé** : chaque message est écrit dans le terminal du
serveur, destinataire et contenu compris. C'est le mode de développement — on relit ses
gabarits sans risquer d'écrire à de vrais adhérents. L'interface le signale explicitement
plutôt que de laisser croire à un envoi.

Pour un envoi réel, renseignez `EMAIL_PROVIDER="resend"`, `RESEND_API_KEY` et `EMAIL_FROM`
— cette dernière devant appartenir à un domaine vérifié chez le prestataire, faute de quoi
les messages partiront en indésirables.

Trois gabarits sont branchés : relance de cotisation, réinitialisation de mot de passe et
invitation ; un quatrième (convocation à une assemblée) est écrit mais pas encore appelé.

L'envoi en lot est **séquentiel** : les prestataires limitent le débit, et paralléliser sur
deux cents adhérents déclencherait un throttling qui ferait perdre des messages. Au-delà de
quelques centaines de destinataires, cette tâche devra sortir de la requête HTTP.

Sur les relances, `remindersSent` n'est incrémenté que pour les envois **réussis** : un
compteur qui avancerait malgré un échec masquerait les adhérents jamais joints. Ceux qui
n'ont pas d'adresse e-mail sont comptés à part dans le compte rendu — ce sont eux qu'il
faudra relancer par courrier.

## Avant une mise en service réelle

Le socle est fonctionnel, mais un service ouvert au public demande encore :

- **téléversement de fichiers** — la GED stocke des URL, pas encore les documents ;
- **limitation du nombre de tentatives de connexion** ;
- **invitation d'un co-administrateur** — le gabarit et le modèle `Invitation` existent,
  l'écran qui les relie non ;
- **paiement en ligne** — `OrgSubscription` prévoit les identifiants d'un prestataire, sans
  intégration ;
- **sauvegardes** de la base, et registre RGPD des traitements.

## Vérifications

```bash
npx tsc --noEmit
```

```bash
npx eslint src prisma
```

```bash
npm run build
```

## État d'avancement

Fonctionnel de bout en bout : inscription, connexion, déconnexion, création d'associations
supplémentaires, tableau de bord agrégé, fichier des adhérents (recherche, filtres,
pagination), fiche adhérent, cotisations, comptabilité avec suivi budgétaire, événements et
billetterie, gouvernance avec quorum et dépouillement des votes, GED, paramètres.

**Écriture disponible** sur les adhérents : création, modification et radiation, avec
validation serveur, attribution automatique du numéro d'adhérent et journalisation de
l'auteur et des champs modifiés (visible dans Paramètres › Journal d'activité).

**Écriture disponible** sur les cotisations : barèmes (création, modification, archivage),
émission en masse des appels, enregistrement des règlements et exonérations.

L'émission en masse est **rejouable sans risque** : un adhérent qui a déjà un appel
chevauchant la période est ignoré, jamais facturé deux fois. Un adhérent dont la catégorie
n'a pas de barème est également ignoré plutôt qu'appelé à zéro euro. Le compte rendu
distingue explicitement ces deux cas.

L'écriture comptable d'un règlement est **proposée, jamais générée en silence** : produire
des écritures à l'insu du trésorier fausserait une comptabilité dont il est seul
responsable. Quand l'option est retenue, le rapprochement se fait par numéro de compte du
PCG — débit 512 banque, ou 530 caisse pour un encaissement en espèces, crédit 756
cotisations. Si ces comptes sont absents du plan, le règlement est enregistré et l'absence
d'écriture est signalée plutôt que silencieuse.

Le numéro d'adhérent suit la règle « plus grand numéro existant + 1 », afin de ne jamais
réattribuer un numéro libéré — les cotisations et reçus fiscaux passés y font référence. Une
association qui réserve des plages par catégorie (9000+ pour les personnes morales, par
exemple) doit donc saisir le numéro à la main.

**Écriture disponible** sur les événements : création et modification, publication et
annulation, tarifs, inscriptions, désinscriptions et pointage des présences.

La jauge est gérée de bout en bout. Au-delà de la capacité, une inscription part en **liste
d'attente** plutôt que d'être refusée, et l'événement bascule en « complet ». Une
désinscription **repêche automatiquement** la première personne en attente, dans l'ordre
d'inscription et seulement si sa réservation tient dans la place libérée — promouvoir une
réservation de quatre places sur une seule place libre recréerait un sur-booking. La jauge ne
peut pas non plus descendre sous le nombre de places déjà confirmées : l'action refuse
plutôt que de trancher à la place du responsable.

Annuler un événement annule aussi ses inscriptions : les laisser « confirmées » produirait
des feuilles de présence pour une soirée qui n'aura pas lieu.

Restent en **lecture seule** : saisie libre d'écritures comptables, convocations aux
assemblées et vote en ligne. Elles s'ajoutent en Server Actions derrière
`requirePermission()`, sur le modèle de `src/modules/evenements/actions.ts`.

## Identité visuelle

Le logo se trouve dans `public/germa-logo.jpg` et s'affiche via `src/components/logo.tsx`.
Le fichier fourni est un JPEG **à fond noir opaque** : le composant le pose donc sur une
plaque noire, dont le raccord est invisible. Fournir un PNG détouré permettrait de retirer
cette plaque et de poser le logo directement sur fond clair.

La variante `mark` recadre sur le seul mot « GERMA » pour les emplacements étroits (barre
latérale, en-tête), où le slogan ne serait plus lisible.
