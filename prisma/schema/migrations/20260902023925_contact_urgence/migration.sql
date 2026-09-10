-- Personne à prévenir en cas d'urgence.
--
-- Trois colonnes facultatives : aucune fiche existante n'est touchée, et
-- l'ajout ne peut pas échouer sur des données déjà en place.
-- AlterTable
ALTER TABLE "Membre" ADD COLUMN     "contactUrgenceLien" TEXT,
ADD COLUMN     "contactUrgenceNom" TEXT,
ADD COLUMN     "contactUrgenceTelephone" TEXT;
