-- Fermeture de l'API REST de Supabase.
--
-- Supabase publie chaque table du schéma public par son API REST, que la clé
-- « anon » — publique par conception — suffit à interroger. GERMA ne s'en sert
-- pas : l'application et les migrations parlent directement à PostgreSQL, sous
-- le rôle propriétaire des tables. Sans cette migration, n'importe qui muni de
-- cette clé lirait et modifierait toute la base.
--
-- Deux verrous indépendants :
--
--   1. Les rôles de l'API (anon, authenticated) perdent tout privilège, sur les
--      tables existantes comme sur celles que créeront les migrations futures
--      (privilèges par défaut). Ces rôles n'existent que chez Supabase : le test
--      d'existence laisse passer la migration sur un PostgreSQL local.
--
--   2. La RLS est activée sur chaque table, sans aucune politique : tout rôle
--      autre que le propriétaire se voit refuser chaque ligne. Le propriétaire
--      n'y est pas soumis, faute de FORCE ROW LEVEL SECURITY.
--
-- Le verrou 1 couvre d'office les tables à venir. Le verrou 2 non : une
-- nouvelle table devra recevoir son ALTER TABLE … ENABLE ROW LEVEL SECURITY
-- dans sa propre migration, Prisma ne le générant pas.

DO $$
DECLARE
  role_api text;
BEGIN
  FOREACH role_api IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_api) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', role_api);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', role_api);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', role_api);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', role_api);
    END IF;
  END LOOP;
END $$;

DO $$
DECLARE
  nom_table text;
BEGIN
  FOR nom_table IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', nom_table);
  END LOOP;
END $$;
