import bcrypt from "bcrypt";
import { repositoryUsers, User, UserRole } from "../repository/repositoryUsers.js";
import { appError } from "../errors/appError.js";

export type PublicUser = Omit<User, "passwordHash">;

export interface Actor {
    id: number;
    role: UserRole;
}

export interface CreateUserDTO {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
}

export interface UpdateUserDTO {
    name?: string;
    email?: string;
    password?: string;
    role?: UserRole;
}

function toPublicUser(user: User): PublicUser {
    const { passwordHash: _, ...publicUser } = user;
    return publicUser;
}

const SALT_ROUNDS = 10;

export const serviceUsers = {
    async createUser(data: CreateUserDTO): Promise<PublicUser> {
        const emailNormalized = data.email.trim().toLowerCase();

        const existingUser = await repositoryUsers.findUserByEmail(emailNormalized);
        if (existingUser) {
            throw new appError("E-mail já está em uso.", 409);
        }

        const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

        const user = await repositoryUsers.createUser({
            name: data.name.trim(),
            email: emailNormalized,
            passwordHash,
            role: data.role ?? "CLIENT",
        });

        return toPublicUser(user);
    },

    async getUserById(id: number): Promise<PublicUser> {
        const user = await repositoryUsers.findUserById(id);
        if (!user) {
            throw new appError("Usuário não encontrado.", 404);
        }

        return toPublicUser(user);
    },

    async getUserByEmail(email: string): Promise<PublicUser | null> {
        const user = await repositoryUsers.findUserByEmail(email.trim().toLowerCase());
        return user ? toPublicUser(user) : null;
    },

    async updateUser(
        id: number,
        data: UpdateUserDTO,
        actor: Actor
    ): Promise<PublicUser> {
        const existingUser = await repositoryUsers.findUserById(id);
        if (!existingUser) {
            throw new appError("Usuário não encontrado.", 404);
        }

        const isSelf = actor.id === existingUser.id;
        const isAdminOrOwner = actor.role === "ADMIN" || actor.role === "OWNER";

        // CLIENT só pode atualizar os próprios dados
        if (!isSelf && !isAdminOrOwner) {
            throw new appError("Você só pode atualizar os próprios dados.", 403);
        }

        // ADMIN não pode alterar os dados do OWNER
        if (existingUser.role === "OWNER" && actor.role !== "OWNER") {
            throw new appError("Apenas o OWNER pode alterar os próprios dados.", 403);
        }

        // Regras para alteração de role
        if (data.role !== undefined && data.role !== existingUser.role) {
            if (data.role === "OWNER") {
                throw new appError("Não é permitido atribuir o papel de OWNER.", 403);
            }

            if (!isAdminOrOwner) {
                throw new appError("Você não tem permissão para alterar o perfil.", 403);
            }

            if (existingUser.role === "OWNER") {
                throw new appError("O papel de OWNER não pode ser alterado.", 403);
            }

            if (
                existingUser.role === "ADMIN" &&
                data.role === "CLIENT" &&
                actor.role !== "OWNER"
            ) {
                throw new appError("Apenas o OWNER pode remover o papel de ADMIN.", 403);
            }
        }

        const emailToUse = data.email
            ? data.email.trim().toLowerCase()
            : existingUser.email;

        if (emailToUse !== existingUser.email) {
            const emailInUse = await repositoryUsers.findUserByEmail(emailToUse);
            if (emailInUse) {
                throw new appError("E-mail já está em uso.", 409);
            }
        }

        const passwordHash = data.password
            ? await bcrypt.hash(data.password, SALT_ROUNDS)
            : existingUser.passwordHash;

        const updatedUser = await repositoryUsers.updateUser(id, {
            name: data.name ? data.name.trim() : existingUser.name,
            email: emailToUse,
            passwordHash,
            role: data.role ?? existingUser.role,
        });

        if (!updatedUser) {
            throw new appError("Não foi possível atualizar o usuário.", 500);
        }

        return toPublicUser(updatedUser);
    },

    async deleteUser(id: number, actor: Actor): Promise<void> {
        const targetUser = await repositoryUsers.findUserById(id);
        if (!targetUser) {
            throw new appError("Usuário não encontrado.", 404);
        }

        if (actor.role !== "ADMIN" && actor.role !== "OWNER") {
            throw new appError("Acesso negado.", 403);
        }

        if (targetUser.role === "OWNER") {
            throw new appError("O usuário OWNER não pode ser deletado.", 403);
        }

        const deleted = await repositoryUsers.deleteUser(id);
        if (!deleted) {
            throw new appError("Usuário não encontrado.", 404);
        }
    },
};