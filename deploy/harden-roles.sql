-- Re-apply least-privilege grants after every prisma migrate deploy.
BEGIN;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO hyphen_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO hyphen_app;

REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "AuditLog" FROM hyphen_app;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "ApprovalHistory" FROM hyphen_app;
REVOKE DELETE, TRUNCATE ON TABLE "User" FROM hyphen_app;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '_prisma_migrations') THEN
    REVOKE ALL ON TABLE "_prisma_migrations" FROM hyphen_app;
    GRANT SELECT ON TABLE "_prisma_migrations" TO hyphen_backup;
  END IF;
END;
$$;

GRANT SELECT ON ALL TABLES IN SCHEMA public TO hyphen_backup;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO hyphen_backup;
COMMIT;
