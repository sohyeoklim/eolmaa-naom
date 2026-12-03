-- V14 may already be applied. Retain its checksum and only remove transient authentication data.
DROP TABLE IF EXISTS email_challenge;
DROP TABLE IF EXISTS email_challenge_gate;
