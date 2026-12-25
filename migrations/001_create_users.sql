-- Active: 1797901198038@@127.0.0.1@5433@agendamentos_test
CREATE TYPE role_type AS ENUM ('CLIENT', 'ADMIN', 'OWNER');

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(250) NOT NULL UNIQUE,
    password_hash VARCHAR(500) NOT NULL,
    role role_type NOT NULL DEFAULT 'CLIENT' 
);