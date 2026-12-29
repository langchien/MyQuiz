-- Automatically create the dedicated test database alongside the main dev database
SELECT 'CREATE DATABASE gemini_quiz_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'gemini_quiz_test')\gexec
