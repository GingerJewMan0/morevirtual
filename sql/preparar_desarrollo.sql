\set ON_ERROR_STOP on
-- Run only as local DBA from the postgres maintenance database.
DO $$ BEGIN
  IF current_database() <> 'postgres' OR current_user <> 'postgres'
    OR EXISTS (SELECT FROM pg_database WHERE datname='db_rabino_virtual_dev')
    OR EXISTS (SELECT FROM pg_roles WHERE rolname='rabino_virtual_dev') THEN
    RAISE EXCEPTION 'Entorno incorrecto o nombres existentes. No se modifico nada.';
  END IF;
END $$;
CREATE ROLE rabino_virtual_dev LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
-- Interactive, encrypted password prompt; never add password to this file.
\password rabino_virtual_dev
CREATE DATABASE db_rabino_virtual_dev OWNER postgres;
REVOKE ALL ON DATABASE db_rabino_virtual_dev FROM PUBLIC;
GRANT CONNECT ON DATABASE db_rabino_virtual_dev TO rabino_virtual_dev;
\connect db_rabino_virtual_dev
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
\ir 001_auth.sql
