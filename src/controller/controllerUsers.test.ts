import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import express from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js"; // ajuste o caminho se necessário
import { routerUsers } from "../router/routerUsers.js";
import { errorHandler } from "../middlewares/errorHandler.js";
import { repositoryUsers, UserRole } from "../repository/repositoryUsers.js";

process.env.JWT_SECRET = process.env.JWT_SECRET || "segredo-de-teste";

const app = express();
app.use(express.json());
app.use("/users", routerUsers);
app.use(errorHandler);

function generateToken(id: number, role: UserRole): string {
    return jwt.sign({ sub: String(id), role }, process.env.JWT_SECRET!, {
        expiresIn: "1h",
    });
}

describe("controllerUsers (integração)", () => {
    beforeEach(async () => {
        await pool.query("TRUNCATE TABLE users RESTART IDENTITY CASCADE");
    });

    afterAll(async () => {
        await pool.end();
    });

    describe("POST /users", () => {
        it("deve criar um usuário como CLIENT mesmo se enviarem role ADMIN ou OWNER", async () => {
            const response = await request(app).post("/users").send({
                name: "Ana Silva",
                email: "ana@email.com",
                password: "senhaSegura123",
                role: "ADMIN",
            });

            expect(response.status).toBe(201);
            expect(response.body).toEqual({
                id: 1,
                name: "Ana Silva",
                email: "ana@email.com",
                role: "CLIENT",
            });
            expect(response.body).not.toHaveProperty("passwordHash");
        });

        it("deve retornar 400 se faltar nome, e-mail ou senha", async () => {
            const response = await request(app)
                .post("/users")
                .send({ name: "Ana Silva" });

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: "Nome, e-mail e senha são obrigatórios.",
            });
        });

        it("deve retornar 409 se o e-mail já estiver cadastrado", async () => {
            await request(app).post("/users").send({
                name: "Ana",
                email: "ana@email.com",
                password: "123",
            });

            const response = await request(app).post("/users").send({
                name: "Outra Ana",
                email: "ana@email.com",
                password: "456",
            });

            expect(response.status).toBe(409);
            expect(response.body).toEqual({
                error: "E-mail já está em uso.",
            });
        });
    });

    describe("GET /users/:id", () => {
        it("deve retornar 401 se não enviar token", async () => {
            const response = await request(app).get("/users/1");

            expect(response.status).toBe(401);
        });

        it("deve retornar 200 com o usuário encontrado quando autenticado", async () => {
            const created = await request(app).post("/users").send({
                name: "Carlos",
                email: "carlos@email.com",
                password: "123",
            });
            const token = generateToken(created.body.id, "CLIENT");

            const response = await request(app)
                .get(`/users/${created.body.id}`)
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).toBe(200);
            expect(response.body).toEqual(created.body);
        });

        it("deve retornar 400 para ID inválido", async () => {
            const token = generateToken(1, "CLIENT");

            const response = await request(app)
                .get("/users/abc")
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).toBe(400);
            expect(response.body).toEqual({ error: "ID inválido." });
        });

        it("deve retornar 404 para usuário inexistente", async () => {
            const token = generateToken(1, "CLIENT");

            const response = await request(app)
                .get("/users/999")
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).toBe(404);
            expect(response.body).toEqual({ error: "Usuário não encontrado." });
        });
    });

    describe("PUT /users/:id", () => {
        it("deve retornar 401 se não enviar token", async () => {
            const response = await request(app)
                .put("/users/1")
                .send({ name: "Sem Token" });

            expect(response.status).toBe(401);
        });

        it("CLIENT deve conseguir atualizar os próprios dados", async () => {
            const client = await repositoryUsers.createUser({
                name: "Ana",
                email: "ana@email.com",
                passwordHash: "hash",
                role: "CLIENT",
            });
            const token = generateToken(client.id, "CLIENT");

            const response = await request(app)
                .put(`/users/${client.id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ name: "Ana Paula" });

            expect(response.status).toBe(200);
            expect(response.body.name).toBe("Ana Paula");
            expect(response.body.role).toBe("CLIENT");
        });

        it("CLIENT não deve conseguir atualizar dados de outro usuário", async () => {
            const client1 = await repositoryUsers.createUser({
                name: "Ana",
                email: "ana@email.com",
                passwordHash: "hash",
                role: "CLIENT",
            });
            const client2 = await repositoryUsers.createUser({
                name: "João",
                email: "joao@email.com",
                passwordHash: "hash",
                role: "CLIENT",
            });
            const token = generateToken(client1.id, "CLIENT");

            const response = await request(app)
                .put(`/users/${client2.id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ name: "Invadido" });

            expect(response.status).toBe(403);
            expect(response.body).toEqual({
                error: "Você só pode atualizar os próprios dados.",
            });
        });

        it("CLIENT não deve conseguir alterar o próprio role", async () => {
            const client = await repositoryUsers.createUser({
                name: "Ana",
                email: "ana@email.com",
                passwordHash: "hash",
                role: "CLIENT",
            });
            const token = generateToken(client.id, "CLIENT");

            const response = await request(app)
                .put(`/users/${client.id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ role: "ADMIN" });

            expect(response.status).toBe(403);
            expect(response.body).toEqual({
                error: "Você não tem permissão para alterar o perfil.",
            });
        });

        it("ADMIN deve conseguir promover um CLIENT para ADMIN", async () => {
            const admin = await repositoryUsers.createUser({
                name: "Admin",
                email: "admin@email.com",
                passwordHash: "hash",
                role: "ADMIN",
            });
            const client = await repositoryUsers.createUser({
                name: "Ana",
                email: "ana@email.com",
                passwordHash: "hash",
                role: "CLIENT",
            });
            const token = generateToken(admin.id, "ADMIN");

            const response = await request(app)
                .put(`/users/${client.id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ role: "ADMIN" });

            expect(response.status).toBe(200);
            expect(response.body.role).toBe("ADMIN");
        });

        it("ADMIN não deve conseguir rebaixar outro ADMIN para CLIENT", async () => {
            const admin1 = await repositoryUsers.createUser({
                name: "Admin 1",
                email: "admin1@email.com",
                passwordHash: "hash",
                role: "ADMIN",
            });
            const admin2 = await repositoryUsers.createUser({
                name: "Admin 2",
                email: "admin2@email.com",
                passwordHash: "hash",
                role: "ADMIN",
            });
            const token = generateToken(admin1.id, "ADMIN");

            const response = await request(app)
                .put(`/users/${admin2.id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ role: "CLIENT" });

            expect(response.status).toBe(403);
            expect(response.body).toEqual({
                error: "Apenas o OWNER pode remover o papel de ADMIN.",
            });
        });

        it("ADMIN não deve conseguir editar o OWNER nem promover alguém a OWNER", async () => {
            const owner = await repositoryUsers.createUser({
                name: "Owner",
                email: "owner@email.com",
                passwordHash: "hash",
                role: "OWNER",
            });
            const admin = await repositoryUsers.createUser({
                name: "Admin",
                email: "admin@email.com",
                passwordHash: "hash",
                role: "ADMIN",
            });
            const client = await repositoryUsers.createUser({
                name: "Ana",
                email: "ana@email.com",
                passwordHash: "hash",
                role: "CLIENT",
            });
            const adminToken = generateToken(admin.id, "ADMIN");

            const editOwnerRes = await request(app)
                .put(`/users/${owner.id}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ name: "Novo Nome" });
            expect(editOwnerRes.status).toBe(403);

            const promoteOwnerRes = await request(app)
                .put(`/users/${client.id}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ role: "OWNER" });
            expect(promoteOwnerRes.status).toBe(403);
        });

        it("OWNER deve conseguir rebaixar um ADMIN para CLIENT", async () => {
            const owner = await repositoryUsers.createUser({
                name: "Owner",
                email: "owner@email.com",
                passwordHash: "hash",
                role: "OWNER",
            });
            const admin = await repositoryUsers.createUser({
                name: "Admin",
                email: "admin@email.com",
                passwordHash: "hash",
                role: "ADMIN",
            });
            const token = generateToken(owner.id, "OWNER");

            const response = await request(app)
                .put(`/users/${admin.id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ role: "CLIENT" });

            expect(response.status).toBe(200);
            expect(response.body.role).toBe("CLIENT");
        });
    });

    describe("DELETE /users/:id", () => {
        it("deve retornar 401 se não enviar token", async () => {
            const response = await request(app).delete("/users/1");

            expect(response.status).toBe(401);
        });

        it("CLIENT não deve conseguir deletar usuários (403)", async () => {
            const client = await repositoryUsers.createUser({
                name: "Ana",
                email: "ana@email.com",
                passwordHash: "hash",
                role: "CLIENT",
            });
            const token = generateToken(client.id, "CLIENT");

            const response = await request(app)
                .delete(`/users/${client.id}`)
                .set("Authorization", `Bearer ${token}`);

            expect(response.status).toBe(403);
        });

        it("ADMIN deve conseguir deletar um CLIENT (204)", async () => {
            const admin = await repositoryUsers.createUser({
                name: "Admin",
                email: "admin@email.com",
                passwordHash: "hash",
                role: "ADMIN",
            });
            const client = await repositoryUsers.createUser({
                name: "Ana",
                email: "ana@email.com",
                passwordHash: "hash",
                role: "CLIENT",
            });
            const token = generateToken(admin.id, "ADMIN");

            const deleteResponse = await request(app)
                .delete(`/users/${client.id}`)
                .set("Authorization", `Bearer ${token}`);
            expect(deleteResponse.status).toBe(204);

            const userInDb = await repositoryUsers.findUserById(client.id);
            expect(userInDb).toBeNull();
        });

        it("ninguém deve conseguir deletar o OWNER (403)", async () => {
            const owner = await repositoryUsers.createUser({
                name: "Owner",
                email: "owner@email.com",
                passwordHash: "hash",
                role: "OWNER",
            });
            const admin = await repositoryUsers.createUser({
                name: "Admin",
                email: "admin@email.com",
                passwordHash: "hash",
                role: "ADMIN",
            });
            const adminToken = generateToken(admin.id, "ADMIN");
            const ownerToken = generateToken(owner.id, "OWNER");

            const byAdmin = await request(app)
                .delete(`/users/${owner.id}`)
                .set("Authorization", `Bearer ${adminToken}`);
            expect(byAdmin.status).toBe(403);

            const byOwner = await request(app)
                .delete(`/users/${owner.id}`)
                .set("Authorization", `Bearer ${ownerToken}`);
            expect(byOwner.status).toBe(403);
        });

        it("deve retornar 400 para ID inválido e 404 para usuário inexistente", async () => {
            const admin = await repositoryUsers.createUser({
                name: "Admin",
                email: "admin@email.com",
                passwordHash: "hash",
                role: "ADMIN",
            });
            const token = generateToken(admin.id, "ADMIN");

            const invalidId = await request(app)
                .delete("/users/-1")
                .set("Authorization", `Bearer ${token}`);
            expect(invalidId.status).toBe(400);

            const notFound = await request(app)
                .delete("/users/999")
                .set("Authorization", `Bearer ${token}`);
            expect(notFound.status).toBe(404);
        });
    });
});