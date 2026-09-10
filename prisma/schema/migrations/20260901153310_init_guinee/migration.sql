-- CreateTable
CREATE TABLE "Association" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "denomination" TEXT,
    "nature" TEXT NOT NULL DEFAULT 'RESSORTISSANTS',
    "packs" TEXT NOT NULL DEFAULT '[]',
    "devise" TEXT NOT NULL DEFAULT 'GNF',
    "deviseDecimales" INTEGER NOT NULL DEFAULT 0,
    "email" TEXT,
    "telephone" TEXT,
    "telephone2" TEXT,
    "siteWeb" TEXT,
    "adresse" TEXT,
    "quartier" TEXT,
    "commune" TEXT,
    "prefecture" TEXT,
    "region" TEXT,
    "pays" TEXT NOT NULL DEFAULT 'GN',
    "numeroRecepisse" TEXT,
    "dateRecepisse" TIMESTAMP(3),
    "numeroAgrement" TEXT,
    "nif" TEXT,
    "logoUrl" TEXT,
    "langue" TEXT NOT NULL DEFAULT 'fr',
    "fuseau" TEXT NOT NULL DEFAULT 'Africa/Conakry',
    "exerciceMoisDebut" INTEGER NOT NULL DEFAULT 1,
    "exerciceJourDebut" INTEGER NOT NULL DEFAULT 1,
    "niveauComptable" TEXT NOT NULL DEFAULT 'CAISSE',
    "rubriques" TEXT NOT NULL DEFAULT '{}',
    "reglages" TEXT NOT NULL DEFAULT '{}',
    "archiveeLe" TIMESTAMP(3),
    "creeeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieeLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Association_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Compte" (
    "id" TEXT NOT NULL,
    "telephone" TEXT,
    "email" TEXT,
    "motDePasseHash" TEXT,
    "emailVerifieLe" TIMESTAMP(3),
    "telephoneVerifieLe" TIMESTAMP(3),
    "prenom" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "photoUrl" TEXT,
    "langue" TEXT NOT NULL DEFAULT 'fr',
    "estSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
    "derniereConnexionLe" TIMESTAMP(3),
    "desactiveLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Compte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "compteId" TEXT NOT NULL,
    "jetonHash" TEXT NOT NULL,
    "adresseIp" TEXT,
    "navigateur" TEXT,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "revoqueeLe" TIMESTAMP(3),
    "vueLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JetonReinitialisation" (
    "id" TEXT NOT NULL,
    "compteId" TEXT NOT NULL,
    "jetonHash" TEXT NOT NULL,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "utiliseLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JetonReinitialisation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Adhesion" (
    "id" TEXT NOT NULL,
    "compteId" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MEMBRE',
    "permissions" TEXT NOT NULL DEFAULT '{}',
    "fonction" TEXT,
    "parDefaut" BOOLEAN NOT NULL DEFAULT false,
    "entreLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sortiLe" TIMESTAMP(3),

    CONSTRAINT "Adhesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "telephone" TEXT,
    "email" TEXT,
    "role" TEXT NOT NULL DEFAULT 'MEMBRE',
    "jetonHash" TEXT NOT NULL,
    "auteurId" TEXT,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "accepteeLe" TIMESTAMP(3),
    "revoqueeLe" TIMESTAMP(3),
    "creeeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Abonnement" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "formule" TEXT NOT NULL DEFAULT 'GRATUIT',
    "statut" TEXT NOT NULL DEFAULT 'ESSAI',
    "plafondMembres" INTEGER NOT NULL DEFAULT 100,
    "finEssaiLe" TIMESTAMP(3),
    "debutPeriode" TIMESTAMP(3),
    "finPeriode" TIMESTAMP(3),
    "resilieLe" TIMESTAMP(3),
    "referenceExterne" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Abonnement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalEntree" (
    "id" TEXT NOT NULL,
    "associationId" TEXT,
    "compteId" TEXT,
    "action" TEXT NOT NULL,
    "objetType" TEXT NOT NULL,
    "objetId" TEXT,
    "changements" TEXT NOT NULL DEFAULT '{}',
    "adresseIp" TEXT,
    "navigateur" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JournalEntree_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CategorieMembre" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "couleur" TEXT,
    "droitDeVote" BOOLEAN NOT NULL DEFAULT true,
    "exemptCotisation" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "archiveeLe" TIMESTAMP(3),
    "creeeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieeLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CategorieMembre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Membre" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'PHYSIQUE',
    "statut" TEXT NOT NULL DEFAULT 'EN_ATTENTE',
    "compteId" TEXT,
    "civilite" TEXT,
    "prenom" TEXT,
    "nom" TEXT,
    "denomination" TEXT,
    "dateNaissance" TIMESTAMP(3),
    "lieuNaissance" TEXT,
    "genre" TEXT,
    "nationalite" TEXT,
    "profession" TEXT,
    "telephone" TEXT,
    "telephone2" TEXT,
    "email" TEXT,
    "telephoneMobileMoney" TEXT,
    "adresse" TEXT,
    "quartier" TEXT,
    "commune" TEXT,
    "prefecture" TEXT,
    "pays" TEXT NOT NULL DEFAULT 'GN',
    "villageOrigine" TEXT,
    "categorieId" TEXT,
    "adhereLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sortiLe" TIMESTAMP(3),
    "motifSortie" TEXT,
    "photoUrl" TEXT,
    "notes" TEXT,
    "champsLibres" TEXT NOT NULL DEFAULT '{}',
    "etiquettes" TEXT NOT NULL DEFAULT '[]',
    "accepteMessages" BOOLEAN NOT NULL DEFAULT true,
    "accepteImage" BOOLEAN NOT NULL DEFAULT false,
    "consentementLe" TIMESTAMP(3),
    "anonymiseLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Membre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompetenceMembre" (
    "id" TEXT NOT NULL,
    "membreId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "niveau" TEXT NOT NULL DEFAULT 'MOYEN',

    CONSTRAINT "CompetenceMembre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bareme" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "montant" BIGINT NOT NULL,
    "periodicite" TEXT NOT NULL DEFAULT 'MENSUELLE',
    "categorieId" TEXT,
    "montantLibre" BOOLEAN NOT NULL DEFAULT false,
    "estDroitEntree" BOOLEAN NOT NULL DEFAULT false,
    "valableDu" TIMESTAMP(3),
    "valableAu" TIMESTAMP(3),
    "archiveLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bareme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppelCotisation" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "membreId" TEXT NOT NULL,
    "baremeId" TEXT,
    "libelle" TEXT NOT NULL,
    "montant" BIGINT NOT NULL,
    "regle" BIGINT NOT NULL DEFAULT 0,
    "statut" TEXT NOT NULL DEFAULT 'A_REGLER',
    "periodeDebut" TIMESTAMP(3) NOT NULL,
    "periodeFin" TIMESTAMP(3) NOT NULL,
    "echeanceLe" TIMESTAMP(3),
    "relancesEnvoyees" INTEGER NOT NULL DEFAULT 0,
    "derniereRelance" TIMESTAMP(3),
    "notes" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppelCotisation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Amende" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "membreId" TEXT NOT NULL,
    "reunionId" TEXT,
    "motif" TEXT NOT NULL DEFAULT 'ABSENCE',
    "libelle" TEXT,
    "montant" BIGINT NOT NULL,
    "regle" BIGINT NOT NULL DEFAULT 0,
    "statut" TEXT NOT NULL DEFAULT 'A_REGLER',
    "infligeeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leveeLe" TIMESTAMP(3),
    "motifLevee" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Amende_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Caisse" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'ESPECES',
    "banque" TEXT,
    "numeroCompte" TEXT,
    "telephone" TEXT,
    "soldeInitial" BIGINT NOT NULL DEFAULT 0,
    "devise" TEXT NOT NULL DEFAULT 'GNF',
    "detenteurId" TEXT,
    "archiveeLe" TIMESTAMP(3),
    "creeeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieeLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Caisse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MouvementCaisse" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "caisseId" TEXT NOT NULL,
    "sens" TEXT NOT NULL,
    "montant" BIGINT NOT NULL,
    "libelle" TEXT NOT NULL,
    "rubrique" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "reference" TEXT,
    "justificatifUrl" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'VALIDE',
    "origineType" TEXT,
    "origineId" TEXT,
    "ecritureId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MouvementCaisse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reglement" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "membreId" TEXT,
    "caisseId" TEXT,
    "mouvementId" TEXT,
    "appelId" TEXT,
    "amendeId" TEXT,
    "montant" BIGINT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "moyen" TEXT NOT NULL DEFAULT 'ESPECES',
    "referenceTransaction" TEXT,
    "telephoneEmetteur" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'ENCAISSE',
    "encaisseParId" TEXT,
    "notes" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reglement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Exercice" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "debut" TIMESTAMP(3) NOT NULL,
    "fin" TIMESTAMP(3) NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'OUVERT',
    "closLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Exercice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompteComptable" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "nature" TEXT NOT NULL,
    "parentId" TEXT,
    "systeme" BOOLEAN NOT NULL DEFAULT false,
    "archiveLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompteComptable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ecriture" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "exerciceId" TEXT,
    "reference" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "nature" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "total" BIGINT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ecriture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneEcriture" (
    "id" TEXT NOT NULL,
    "ecritureId" TEXT NOT NULL,
    "compteId" TEXT NOT NULL,
    "libelle" TEXT,
    "debit" BIGINT NOT NULL DEFAULT 0,
    "credit" BIGINT NOT NULL DEFAULT 0,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LigneEcriture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Budget" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "exerciceId" TEXT,
    "nom" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Budget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneBudget" (
    "id" TEXT NOT NULL,
    "budgetId" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "sens" TEXT NOT NULL DEFAULT 'DEPENSE',
    "prevu" BIGINT NOT NULL DEFAULT 0,
    "rubrique" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LigneBudget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reunion" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'ASSEMBLEE_MENSUELLE',
    "statut" TEXT NOT NULL DEFAULT 'PROGRAMMEE',
    "debutLe" TIMESTAMP(3) NOT NULL,
    "finLe" TIMESTAMP(3),
    "lieu" TEXT,
    "adresse" TEXT,
    "lienEnLigne" TEXT,
    "ordreDuJour" TEXT,
    "quorumPourMille" INTEGER NOT NULL DEFAULT 0,
    "nbPresents" INTEGER NOT NULL DEFAULT 0,
    "nbRepresentes" INTEGER NOT NULL DEFAULT 0,
    "baseVotante" INTEGER NOT NULL DEFAULT 0,
    "quorumAtteint" BOOLEAN,
    "convoqueeLe" TIMESTAMP(3),
    "proces" TEXT,
    "pvApprouveLe" TIMESTAMP(3),
    "amendeAbsence" BIGINT NOT NULL DEFAULT 0,
    "amendeRetard" BIGINT NOT NULL DEFAULT 0,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reunion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Presence" (
    "id" TEXT NOT NULL,
    "reunionId" TEXT NOT NULL,
    "membreId" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'CONVOQUE',
    "pouvoirAId" TEXT,
    "voix" INTEGER NOT NULL DEFAULT 1,
    "arriveLe" TIMESTAMP(3),
    "retardMinutes" INTEGER,
    "signatureUrl" TEXT,

    CONSTRAINT "Presence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Resolution" (
    "id" TEXT NOT NULL,
    "reunionId" TEXT,
    "numero" INTEGER NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT,
    "regleMajorite" TEXT NOT NULL DEFAULT 'SIMPLE',
    "secret" BOOLEAN NOT NULL DEFAULT false,
    "ouvertLe" TIMESTAMP(3),
    "clotLe" TIMESTAMP(3),
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "pour" INTEGER NOT NULL DEFAULT 0,
    "contre" INTEGER NOT NULL DEFAULT 0,
    "abstention" INTEGER NOT NULL DEFAULT 0,
    "position" INTEGER NOT NULL DEFAULT 0,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Resolution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vote" (
    "id" TEXT NOT NULL,
    "resolutionId" TEXT NOT NULL,
    "membreId" TEXT NOT NULL,
    "choix" TEXT NOT NULL,
    "poids" INTEGER NOT NULL DEFAULT 1,
    "emisLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "adresseIp" TEXT,

    CONSTRAINT "Vote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mandat" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "membreId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "titre" TEXT,
    "debutLe" TIMESTAMP(3) NOT NULL,
    "finLe" TIMESTAMP(3),
    "eluAReunionId" TEXT,
    "accesCaisse" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Mandat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DossierDocument" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "parentId" TEXT,
    "nom" TEXT NOT NULL,
    "systeme" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DossierDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "dossierId" TEXT,
    "reunionId" TEXT,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL DEFAULT 'AUTRE',
    "fichierUrl" TEXT NOT NULL,
    "mimeType" TEXT,
    "taille" INTEGER NOT NULL DEFAULT 0,
    "empreinte" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "visibilite" TEXT NOT NULL DEFAULT 'BUREAU',
    "etiquettes" TEXT NOT NULL DEFAULT '[]',
    "expireLe" TIMESTAMP(3),
    "deposeParId" TEXT,
    "archiveLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BaremeEntraide" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "evenement" TEXT NOT NULL,
    "lienParente" TEXT NOT NULL DEFAULT 'SANS_OBJET',
    "libelle" TEXT,
    "montantAide" BIGINT NOT NULL DEFAULT 0,
    "contributionParMembre" BIGINT NOT NULL DEFAULT 0,
    "carenceMois" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "archiveLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BaremeEntraide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvenementEntraide" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "membreId" TEXT NOT NULL,
    "baremeId" TEXT,
    "evenement" TEXT NOT NULL,
    "lienParente" TEXT NOT NULL DEFAULT 'SANS_OBJET',
    "concerne" TEXT,
    "description" TEXT,
    "survenuLe" TIMESTAMP(3) NOT NULL,
    "declareLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "statut" TEXT NOT NULL DEFAULT 'DECLARE',
    "montantAide" BIGINT NOT NULL DEFAULT 0,
    "montantVerse" BIGINT NOT NULL DEFAULT 0,
    "motifRefus" TEXT,
    "valideLe" TIMESTAMP(3),
    "valideParId" TEXT,
    "contributionAppelee" BIGINT NOT NULL DEFAULT 0,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EvenementEntraide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContributionEntraide" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "evenementId" TEXT NOT NULL,
    "membreId" TEXT NOT NULL,
    "montant" BIGINT NOT NULL,
    "regle" BIGINT NOT NULL DEFAULT 0,
    "statut" TEXT NOT NULL DEFAULT 'A_REGLER',
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContributionEntraide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tontine" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "mise" BIGINT NOT NULL,
    "periodicite" TEXT NOT NULL DEFAULT 'MENSUELLE',
    "modeAttribution" TEXT NOT NULL DEFAULT 'TIRAGE_AU_SORT',
    "debutLe" TIMESTAMP(3) NOT NULL,
    "finLe" TIMESTAMP(3),
    "statut" TEXT NOT NULL DEFAULT 'PREPARATION',
    "penaliteRetard" BIGINT NOT NULL DEFAULT 0,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tontine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParticipantTontine" (
    "id" TEXT NOT NULL,
    "tontineId" TEXT NOT NULL,
    "membreId" TEXT NOT NULL,
    "rang" INTEGER NOT NULL,
    "parts" INTEGER NOT NULL DEFAULT 1,
    "entreLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sortiLe" TIMESTAMP(3),
    "motifSortie" TEXT,

    CONSTRAINT "ParticipantTontine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TourTontine" (
    "id" TEXT NOT NULL,
    "tontineId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "beneficiaireId" TEXT,
    "prevuLe" TIMESTAMP(3),
    "tenuLe" TIMESTAMP(3),
    "montantAttendu" BIGINT NOT NULL DEFAULT 0,
    "montantCollecte" BIGINT NOT NULL DEFAULT 0,
    "montantVerse" BIGINT NOT NULL DEFAULT 0,
    "statut" TEXT NOT NULL DEFAULT 'A_VENIR',
    "notes" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TourTontine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MiseTontine" (
    "id" TEXT NOT NULL,
    "tourId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "montant" BIGINT NOT NULL,
    "regle" BIGINT NOT NULL DEFAULT 0,
    "statut" TEXT NOT NULL DEFAULT 'A_VERSER',
    "penalite" BIGINT NOT NULL DEFAULT 0,
    "verseLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MiseTontine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Association_slug_key" ON "Association"("slug");

-- CreateIndex
CREATE INDEX "Association_archiveeLe_idx" ON "Association"("archiveeLe");

-- CreateIndex
CREATE INDEX "Association_nature_idx" ON "Association"("nature");

-- CreateIndex
CREATE UNIQUE INDEX "Compte_telephone_key" ON "Compte"("telephone");

-- CreateIndex
CREATE UNIQUE INDEX "Compte_email_key" ON "Compte"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_jetonHash_key" ON "Session"("jetonHash");

-- CreateIndex
CREATE INDEX "Session_compteId_idx" ON "Session"("compteId");

-- CreateIndex
CREATE INDEX "Session_expireLe_idx" ON "Session"("expireLe");

-- CreateIndex
CREATE UNIQUE INDEX "JetonReinitialisation_jetonHash_key" ON "JetonReinitialisation"("jetonHash");

-- CreateIndex
CREATE INDEX "JetonReinitialisation_compteId_idx" ON "JetonReinitialisation"("compteId");

-- CreateIndex
CREATE INDEX "Adhesion_associationId_role_idx" ON "Adhesion"("associationId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "Adhesion_compteId_associationId_key" ON "Adhesion"("compteId", "associationId");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_jetonHash_key" ON "Invitation"("jetonHash");

-- CreateIndex
CREATE INDEX "Invitation_associationId_idx" ON "Invitation"("associationId");

-- CreateIndex
CREATE UNIQUE INDEX "Abonnement_associationId_key" ON "Abonnement"("associationId");

-- CreateIndex
CREATE INDEX "JournalEntree_associationId_creeLe_idx" ON "JournalEntree"("associationId", "creeLe");

-- CreateIndex
CREATE INDEX "JournalEntree_associationId_objetType_objetId_idx" ON "JournalEntree"("associationId", "objetType", "objetId");

-- CreateIndex
CREATE INDEX "CategorieMembre_associationId_idx" ON "CategorieMembre"("associationId");

-- CreateIndex
CREATE UNIQUE INDEX "CategorieMembre_associationId_code_key" ON "CategorieMembre"("associationId", "code");

-- CreateIndex
CREATE INDEX "Membre_associationId_statut_idx" ON "Membre"("associationId", "statut");

-- CreateIndex
CREATE INDEX "Membre_associationId_nom_idx" ON "Membre"("associationId", "nom");

-- CreateIndex
CREATE INDEX "Membre_associationId_telephone_idx" ON "Membre"("associationId", "telephone");

-- CreateIndex
CREATE INDEX "Membre_categorieId_idx" ON "Membre"("categorieId");

-- CreateIndex
CREATE UNIQUE INDEX "Membre_associationId_numero_key" ON "Membre"("associationId", "numero");

-- CreateIndex
CREATE INDEX "CompetenceMembre_membreId_idx" ON "CompetenceMembre"("membreId");

-- CreateIndex
CREATE UNIQUE INDEX "CompetenceMembre_membreId_nom_key" ON "CompetenceMembre"("membreId", "nom");

-- CreateIndex
CREATE INDEX "Bareme_associationId_archiveLe_idx" ON "Bareme"("associationId", "archiveLe");

-- CreateIndex
CREATE INDEX "AppelCotisation_associationId_statut_idx" ON "AppelCotisation"("associationId", "statut");

-- CreateIndex
CREATE INDEX "AppelCotisation_associationId_periodeFin_idx" ON "AppelCotisation"("associationId", "periodeFin");

-- CreateIndex
CREATE INDEX "AppelCotisation_membreId_idx" ON "AppelCotisation"("membreId");

-- CreateIndex
CREATE INDEX "Amende_associationId_statut_idx" ON "Amende"("associationId", "statut");

-- CreateIndex
CREATE INDEX "Amende_membreId_idx" ON "Amende"("membreId");

-- CreateIndex
CREATE INDEX "Amende_reunionId_idx" ON "Amende"("reunionId");

-- CreateIndex
CREATE INDEX "Caisse_associationId_archiveeLe_idx" ON "Caisse"("associationId", "archiveeLe");

-- CreateIndex
CREATE INDEX "MouvementCaisse_associationId_date_idx" ON "MouvementCaisse"("associationId", "date");

-- CreateIndex
CREATE INDEX "MouvementCaisse_associationId_statut_idx" ON "MouvementCaisse"("associationId", "statut");

-- CreateIndex
CREATE INDEX "MouvementCaisse_caisseId_date_idx" ON "MouvementCaisse"("caisseId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Reglement_mouvementId_key" ON "Reglement"("mouvementId");

-- CreateIndex
CREATE INDEX "Reglement_associationId_date_idx" ON "Reglement"("associationId", "date");

-- CreateIndex
CREATE INDEX "Reglement_membreId_idx" ON "Reglement"("membreId");

-- CreateIndex
CREATE INDEX "Reglement_appelId_idx" ON "Reglement"("appelId");

-- CreateIndex
CREATE INDEX "Reglement_amendeId_idx" ON "Reglement"("amendeId");

-- CreateIndex
CREATE INDEX "Exercice_associationId_statut_idx" ON "Exercice"("associationId", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "Exercice_associationId_libelle_key" ON "Exercice"("associationId", "libelle");

-- CreateIndex
CREATE INDEX "CompteComptable_associationId_nature_idx" ON "CompteComptable"("associationId", "nature");

-- CreateIndex
CREATE INDEX "CompteComptable_parentId_idx" ON "CompteComptable"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "CompteComptable_associationId_numero_key" ON "CompteComptable"("associationId", "numero");

-- CreateIndex
CREATE INDEX "Ecriture_associationId_date_idx" ON "Ecriture"("associationId", "date");

-- CreateIndex
CREATE INDEX "Ecriture_exerciceId_idx" ON "Ecriture"("exerciceId");

-- CreateIndex
CREATE UNIQUE INDEX "Ecriture_associationId_reference_key" ON "Ecriture"("associationId", "reference");

-- CreateIndex
CREATE INDEX "LigneEcriture_ecritureId_idx" ON "LigneEcriture"("ecritureId");

-- CreateIndex
CREATE INDEX "LigneEcriture_compteId_idx" ON "LigneEcriture"("compteId");

-- CreateIndex
CREATE INDEX "Budget_associationId_statut_idx" ON "Budget"("associationId", "statut");

-- CreateIndex
CREATE INDEX "LigneBudget_budgetId_idx" ON "LigneBudget"("budgetId");

-- CreateIndex
CREATE INDEX "Reunion_associationId_debutLe_idx" ON "Reunion"("associationId", "debutLe");

-- CreateIndex
CREATE INDEX "Reunion_associationId_statut_idx" ON "Reunion"("associationId", "statut");

-- CreateIndex
CREATE INDEX "Presence_reunionId_statut_idx" ON "Presence"("reunionId", "statut");

-- CreateIndex
CREATE INDEX "Presence_membreId_idx" ON "Presence"("membreId");

-- CreateIndex
CREATE UNIQUE INDEX "Presence_reunionId_membreId_key" ON "Presence"("reunionId", "membreId");

-- CreateIndex
CREATE INDEX "Resolution_reunionId_idx" ON "Resolution"("reunionId");

-- CreateIndex
CREATE INDEX "Vote_resolutionId_idx" ON "Vote"("resolutionId");

-- CreateIndex
CREATE UNIQUE INDEX "Vote_resolutionId_membreId_key" ON "Vote"("resolutionId", "membreId");

-- CreateIndex
CREATE INDEX "Mandat_associationId_role_idx" ON "Mandat"("associationId", "role");

-- CreateIndex
CREATE INDEX "Mandat_associationId_finLe_idx" ON "Mandat"("associationId", "finLe");

-- CreateIndex
CREATE INDEX "Mandat_membreId_idx" ON "Mandat"("membreId");

-- CreateIndex
CREATE INDEX "DossierDocument_associationId_parentId_idx" ON "DossierDocument"("associationId", "parentId");

-- CreateIndex
CREATE INDEX "Document_associationId_type_idx" ON "Document"("associationId", "type");

-- CreateIndex
CREATE INDEX "Document_associationId_expireLe_idx" ON "Document"("associationId", "expireLe");

-- CreateIndex
CREATE INDEX "Document_dossierId_idx" ON "Document"("dossierId");

-- CreateIndex
CREATE INDEX "BaremeEntraide_associationId_actif_idx" ON "BaremeEntraide"("associationId", "actif");

-- CreateIndex
CREATE UNIQUE INDEX "BaremeEntraide_associationId_evenement_lienParente_key" ON "BaremeEntraide"("associationId", "evenement", "lienParente");

-- CreateIndex
CREATE INDEX "EvenementEntraide_associationId_statut_idx" ON "EvenementEntraide"("associationId", "statut");

-- CreateIndex
CREATE INDEX "EvenementEntraide_associationId_survenuLe_idx" ON "EvenementEntraide"("associationId", "survenuLe");

-- CreateIndex
CREATE INDEX "EvenementEntraide_membreId_idx" ON "EvenementEntraide"("membreId");

-- CreateIndex
CREATE INDEX "ContributionEntraide_associationId_statut_idx" ON "ContributionEntraide"("associationId", "statut");

-- CreateIndex
CREATE INDEX "ContributionEntraide_membreId_idx" ON "ContributionEntraide"("membreId");

-- CreateIndex
CREATE UNIQUE INDEX "ContributionEntraide_evenementId_membreId_key" ON "ContributionEntraide"("evenementId", "membreId");

-- CreateIndex
CREATE INDEX "Tontine_associationId_statut_idx" ON "Tontine"("associationId", "statut");

-- CreateIndex
CREATE INDEX "ParticipantTontine_membreId_idx" ON "ParticipantTontine"("membreId");

-- CreateIndex
CREATE UNIQUE INDEX "ParticipantTontine_tontineId_membreId_key" ON "ParticipantTontine"("tontineId", "membreId");

-- CreateIndex
CREATE UNIQUE INDEX "ParticipantTontine_tontineId_rang_key" ON "ParticipantTontine"("tontineId", "rang");

-- CreateIndex
CREATE INDEX "TourTontine_tontineId_statut_idx" ON "TourTontine"("tontineId", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "TourTontine_tontineId_numero_key" ON "TourTontine"("tontineId", "numero");

-- CreateIndex
CREATE INDEX "MiseTontine_participantId_statut_idx" ON "MiseTontine"("participantId", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "MiseTontine_tourId_participantId_key" ON "MiseTontine"("tourId", "participantId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JetonReinitialisation" ADD CONSTRAINT "JetonReinitialisation_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Adhesion" ADD CONSTRAINT "Adhesion_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Adhesion" ADD CONSTRAINT "Adhesion_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Compte"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntree" ADD CONSTRAINT "JournalEntree_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntree" ADD CONSTRAINT "JournalEntree_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategorieMembre" ADD CONSTRAINT "CategorieMembre_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membre" ADD CONSTRAINT "Membre_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membre" ADD CONSTRAINT "Membre_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membre" ADD CONSTRAINT "Membre_categorieId_fkey" FOREIGN KEY ("categorieId") REFERENCES "CategorieMembre"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetenceMembre" ADD CONSTRAINT "CompetenceMembre_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "Membre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bareme" ADD CONSTRAINT "Bareme_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bareme" ADD CONSTRAINT "Bareme_categorieId_fkey" FOREIGN KEY ("categorieId") REFERENCES "CategorieMembre"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppelCotisation" ADD CONSTRAINT "AppelCotisation_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppelCotisation" ADD CONSTRAINT "AppelCotisation_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "Membre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppelCotisation" ADD CONSTRAINT "AppelCotisation_baremeId_fkey" FOREIGN KEY ("baremeId") REFERENCES "Bareme"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Amende" ADD CONSTRAINT "Amende_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Amende" ADD CONSTRAINT "Amende_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "Membre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Amende" ADD CONSTRAINT "Amende_reunionId_fkey" FOREIGN KEY ("reunionId") REFERENCES "Reunion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Caisse" ADD CONSTRAINT "Caisse_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MouvementCaisse" ADD CONSTRAINT "MouvementCaisse_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MouvementCaisse" ADD CONSTRAINT "MouvementCaisse_caisseId_fkey" FOREIGN KEY ("caisseId") REFERENCES "Caisse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MouvementCaisse" ADD CONSTRAINT "MouvementCaisse_ecritureId_fkey" FOREIGN KEY ("ecritureId") REFERENCES "Ecriture"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reglement" ADD CONSTRAINT "Reglement_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reglement" ADD CONSTRAINT "Reglement_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "Membre"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reglement" ADD CONSTRAINT "Reglement_caisseId_fkey" FOREIGN KEY ("caisseId") REFERENCES "Caisse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reglement" ADD CONSTRAINT "Reglement_mouvementId_fkey" FOREIGN KEY ("mouvementId") REFERENCES "MouvementCaisse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reglement" ADD CONSTRAINT "Reglement_appelId_fkey" FOREIGN KEY ("appelId") REFERENCES "AppelCotisation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reglement" ADD CONSTRAINT "Reglement_amendeId_fkey" FOREIGN KEY ("amendeId") REFERENCES "Amende"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exercice" ADD CONSTRAINT "Exercice_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompteComptable" ADD CONSTRAINT "CompteComptable_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompteComptable" ADD CONSTRAINT "CompteComptable_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "CompteComptable"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ecriture" ADD CONSTRAINT "Ecriture_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ecriture" ADD CONSTRAINT "Ecriture_exerciceId_fkey" FOREIGN KEY ("exerciceId") REFERENCES "Exercice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneEcriture" ADD CONSTRAINT "LigneEcriture_ecritureId_fkey" FOREIGN KEY ("ecritureId") REFERENCES "Ecriture"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneEcriture" ADD CONSTRAINT "LigneEcriture_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "CompteComptable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Budget" ADD CONSTRAINT "Budget_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneBudget" ADD CONSTRAINT "LigneBudget_budgetId_fkey" FOREIGN KEY ("budgetId") REFERENCES "Budget"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reunion" ADD CONSTRAINT "Reunion_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Presence" ADD CONSTRAINT "Presence_reunionId_fkey" FOREIGN KEY ("reunionId") REFERENCES "Reunion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Presence" ADD CONSTRAINT "Presence_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "Membre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Presence" ADD CONSTRAINT "Presence_pouvoirAId_fkey" FOREIGN KEY ("pouvoirAId") REFERENCES "Membre"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Resolution" ADD CONSTRAINT "Resolution_reunionId_fkey" FOREIGN KEY ("reunionId") REFERENCES "Reunion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_resolutionId_fkey" FOREIGN KEY ("resolutionId") REFERENCES "Resolution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "Membre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mandat" ADD CONSTRAINT "Mandat_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mandat" ADD CONSTRAINT "Mandat_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "Membre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DossierDocument" ADD CONSTRAINT "DossierDocument_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DossierDocument" ADD CONSTRAINT "DossierDocument_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "DossierDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "DossierDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_reunionId_fkey" FOREIGN KEY ("reunionId") REFERENCES "Reunion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BaremeEntraide" ADD CONSTRAINT "BaremeEntraide_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvenementEntraide" ADD CONSTRAINT "EvenementEntraide_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvenementEntraide" ADD CONSTRAINT "EvenementEntraide_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "Membre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvenementEntraide" ADD CONSTRAINT "EvenementEntraide_baremeId_fkey" FOREIGN KEY ("baremeId") REFERENCES "BaremeEntraide"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributionEntraide" ADD CONSTRAINT "ContributionEntraide_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributionEntraide" ADD CONSTRAINT "ContributionEntraide_evenementId_fkey" FOREIGN KEY ("evenementId") REFERENCES "EvenementEntraide"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributionEntraide" ADD CONSTRAINT "ContributionEntraide_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "Membre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tontine" ADD CONSTRAINT "Tontine_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "Association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipantTontine" ADD CONSTRAINT "ParticipantTontine_membreId_fkey" FOREIGN KEY ("membreId") REFERENCES "Membre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipantTontine" ADD CONSTRAINT "ParticipantTontine_tontineId_fkey" FOREIGN KEY ("tontineId") REFERENCES "Tontine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TourTontine" ADD CONSTRAINT "TourTontine_tontineId_fkey" FOREIGN KEY ("tontineId") REFERENCES "Tontine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TourTontine" ADD CONSTRAINT "TourTontine_beneficiaireId_fkey" FOREIGN KEY ("beneficiaireId") REFERENCES "ParticipantTontine"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MiseTontine" ADD CONSTRAINT "MiseTontine_tourId_fkey" FOREIGN KEY ("tourId") REFERENCES "TourTontine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MiseTontine" ADD CONSTRAINT "MiseTontine_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "ParticipantTontine"("id") ON DELETE CASCADE ON UPDATE CASCADE;
