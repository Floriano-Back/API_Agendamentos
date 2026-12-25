import { describe, it, expect, beforeEach, afterAll } from "vitest";
import bcrypt from "bcrypt";
import { pool } from "../config/db.js";
import { serviceUsers } from "./serviceUsers.js";
import { repositoryUsers } from "../repository/repositoryUsers.js";

describe("serviceUsers (integração)", () => {

    beforeEach(async () => {
        await pool.query("TRUNCATE TABLE users RESTART IDENTITY CASCADE");
    });

    afterAll(async () => {
        await pool.end();
    });

    describe("createUser", () => {
        it("deve criar o usuário no banco com senha hasheada e sem retornar passwordHash", async () => {
            const result = await serviceUsers.createUser({
                name: "  Ana Silva  ",
                email: "  ANA@EMAIL.COM  ",
                password: "senhaSegura123",
            });

            expect(result).toEqual({
                id: 1,
                name: "Ana Silva",
                email: "ana@email.com",
                role: "CLIENT",
            });
            expect(result).not.toHaveProperty("passwordHash");

            const userInDb = await repositoryUsers.findUserById(result.id);
            expect(userInDb).not.toBeNull();
            expect(userInDb!.passwordHash).not.toBe("senhaSegura123");
            const passwordMatches = await bcrypt.compare(
                "senhaSegura123",
                userInDb!.passwordHash
            );
            expect(passwordMatches).toBe(true);
        });

        it("deve lançar erro 409 ao tentar cadastrar e-mail duplicado", async () => {
            await serviceUsers.createUser({
                name: "Ana Silva",
                email: "ana@email.com",
                password: "senhaSegura123",
            });

            await expect(
                serviceUsers.createUser({
                    name: "Outra Ana",
                    email: "ANA@email.com",
                    password: "outraSenha",
                })
            ).rejects.toMatchObject({
                message: "E-mail já está em uso.",
                statusCode: 409,
            });
        });
    });

    describe("getUserById e getUserByEmail", () => {
        it("deve buscar usuário por ID e por e-mail normalizado", async () => {
            const created = await serviceUsers.createUser({
                name: "Carlos",
                email: "carlos@email.com",
                password: "123456",
            });

            const byId = await serviceUsers.getUserById(created.id);
            expect(byId).toEqual(created);
            expect(byId).not.toHaveProperty("passwordHash");

            const byEmail = await serviceUsers.getUserByEmail("  CARLOS@EMAIL.COM ");
            expect(byEmail).toEqual(created);
            expect(byEmail).not.toHaveProperty("passwordHash");
        });

        it("deve lançar 404 para ID inexistente e retornar null para e-mail inexistente", async () => {
            await expect(serviceUsers.getUserById(999)).rejects.toMatchObject({
                message: "Usuário não encontrado.",
                statusCode: 404,
            });

            const byEmail = await serviceUsers.getUserByEmail("naoexiste@email.com");
            expect(byEmail).toBeNull();
        });
    });

    describe("updateUser", () => {
        it("deve atualizar parcialmente mantendo os dados não enviados", async () => {
            const created = await serviceUsers.createUser({
                name: "Ana",
                email: "ana@email.com",
                password: "senhaAntiga",
            });

            const updated = await serviceUsers.updateUser(
                created.id,
                { name: "  Ana Paula  " },
                { id: created.id, role: "CLIENT" }
            );

            expect(updated).toEqual({
                id: created.id,
                name: "Ana Paula",
                email: "ana@email.com",
                role: "CLIENT",
            });

            const userInDb = await repositoryUsers.findUserById(created.id);
            expect(await bcrypt.compare("senhaAntiga", userInDb!.passwordHash)).toBe(true);
        });

        it("deve gerar novo hash ao atualizar a senha", async () => {
            const created = await serviceUsers.createUser({
                name: "Ana",
                email: "ana@email.com",
                password: "senhaAntiga",
            });

            await serviceUsers.updateUser(
                created.id,
                { password: "senhaNova" },
                { id: created.id, role: "CLIENT" }
            );

            const userInDb = await repositoryUsers.findUserById(created.id);
            expect(await bcrypt.compare("senhaNova", userInDb!.passwordHash)).toBe(true);
            expect(await bcrypt.compare("senhaAntiga", userInDb!.passwordHash)).toBe(false);
        });

        it("deve lançar erro 409 ao tentar usar e-mail já pertencente a outro usuário", async () => {
            const user1 = await serviceUsers.createUser({
                name: "Ana",
                email: "ana@email.com",
                password: "123",
            });
            await serviceUsers.createUser({
                name: "João",
                email: "joao@email.com",
                password: "123",
            });

            await expect(
                serviceUsers.updateUser(
                    user1.id,
                    { email: "joao@email.com" },
                    { id: user1.id, role: "CLIENT" }
                )
            ).rejects.toMatchObject({
                message: "E-mail já está em uso.",
                statusCode: 409,
            });
        });

        it("deve lançar erro 404 ao tentar atualizar usuário inexistente", async () => {
            await expect(
                serviceUsers.updateUser(
                    999,
                    { name: "Novo Nome" },
                    { id: 1, role: "ADMIN" }
                )
            ).rejects.toMatchObject({
                message: "Usuário não encontrado.",
                statusCode: 404,
            });
        });
    });

    describe("deleteUser", () => {
        it("deve remover o usuário do banco", async () => {
            const created = await serviceUsers.createUser({
                name: "Ana",
                email: "ana@email.com",
                password: "123",
            });

            await serviceUsers.deleteUser(created.id, { id: 99, role: "ADMIN" });

            const userInDb = await repositoryUsers.findUserById(created.id);
            expect(userInDb).toBeNull();
        });

        it("deve lançar erro 404 ao tentar deletar usuário inexistente", async () => {
            await expect(
                serviceUsers.deleteUser(999, { id: 1, role: "ADMIN" })
            ).rejects.toMatchObject({
                message: "Usuário não encontrado.",
                statusCode: 404,
            });
        });
    });
});