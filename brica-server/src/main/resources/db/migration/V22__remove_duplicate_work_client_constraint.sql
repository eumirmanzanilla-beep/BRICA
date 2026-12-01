-- V12 already provides the same unique key. Do not cascade if an installation
-- has acquired a dependency on the redundant V16 constraint.
ALTER TABLE works DROP CONSTRAINT uq_works_client_identity;
