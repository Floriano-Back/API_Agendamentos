import { pool } from "../config/db.js";

export type UserRole = "CLIENT" | "ADMIN" | "OWNER";

export interface User {
    id: number;
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
}

export interface CreateUserInput {
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
}

interface UserRow {
    id: number;
    name: string;
    email: string;
    password_hash: string;
    role: UserRole;
}

function mapUser(row: UserRow): User {
    return {
        id: row.id,
        name: row.name,
        email: row.email,
        passwordHash: row.password_hash,
        role: row.role,
    };
}

export const repositoryUsers = {

    async createUser(input: CreateUserInput): Promise<User> {
        const result = await pool.query<UserRow>(
            `INSERT INTO users (name, email, password_hash, role)
            VALUES ($1, $2, $3, $4)
            RETURNING id, name, email, password_hash, role`,
            [input.name, input.email, input.passwordHash, input.role],
        );

        return mapUser(result.rows[0]);
    },

    async findUserByEmail(email: string): Promise<User | null> {
        const result = await pool.query<UserRow>(
            `SELECT * 
            FROM users
            WHERE email = $1`,
            [email],
        );

        const row = result.rows[0];
        return row ? mapUser(row) : null;
    },

    async findUserById(id: number): Promise<User | null> {
        const result = await pool.query<UserRow>(
            `SELECT *
            FROM users
            WHERE id = $1`,
            [id],
        );

        const row = result.rows[0];
        return row ? mapUser(row) : null;
    },

    async updateUser(
        id: number,
        input: CreateUserInput,
    ): Promise<User | null> {
        const result = await pool.query<UserRow>(
            `UPDATE users
        SET name = $1, email = $2, password_hash = $3, role = $4
        WHERE id = $5
        RETURNING id, name, email, password_hash, role`,
            [input.name, input.email, input.passwordHash, input.role, id],
        );

        const row = result.rows[0];
        return row ? mapUser(row) : null;
    },

    async deleteUser(id: number): Promise<boolean> {
        const result = await pool.query("DELETE FROM users WHERE id = $1", [id]);
        return (result.rowCount ?? 0) > 0;
    }
}