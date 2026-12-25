import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../config/db.js";
import { repositoryUsers } from "./repositoryUsers.js";

const userInput = {
  name: "Usuário Teste",
  email: "teste@example.com",
  passwordHash: "hash-de-teste",
  role: "CLIENT" as const,
};

beforeAll(async () => {
  const result = await pool.query<{ database: string }>(
    "SELECT current_database() AS database",
  );

  if (result.rows[0]?.database !== "agendamentos_test") {
    throw new Error("Os testes devem rodar no banco agendamentos_test.");
  }
});

beforeEach(async () => {
  await pool.query("TRUNCATE TABLE users RESTART IDENTITY CASCADE");
});

afterAll(async () => {
  await pool.end();
});

describe("user repository", () => {
  it("cria e busca um usuário por e-mail e id", async () => {
    const created = await repositoryUsers.createUser(userInput);

    expect(created.id).toBeGreaterThan(0);
    expect(created.email).toBe(userInput.email);
    await expect(repositoryUsers.findUserByEmail(userInput.email)).resolves.toEqual(created);
    await expect(repositoryUsers.findUserById(created.id)).resolves.toEqual(created);
  });

  it("retorna null quando o usuário não existe", async () => {
    await expect(repositoryUsers.findUserByEmail("ninguem@example.com")).resolves.toBeNull();
    await expect(repositoryUsers.findUserById(999999)).resolves.toBeNull();
  });

  it("atualiza um usuário existente", async () => {
    const created = await repositoryUsers.createUser(userInput);

    const updated = await repositoryUsers.updateUser(created.id, {
      ...userInput,
      name: "Nome Atualizado",
      email: "atualizado@example.com",
      role: "OWNER",
    });

    expect(updated).toMatchObject({
      id: created.id,
      name: "Nome Atualizado",
      email: "atualizado@example.com",
      role: "OWNER",
    });
  });

  it("retorna null ao atualizar um usuário inexistente", async () => {
    await expect(repositoryUsers.updateUser(999999, userInput)).resolves.toBeNull();
  });

  it("exclui um usuário existente", async () => {
    const created = await repositoryUsers.createUser(userInput);

    await expect(repositoryUsers.deleteUser(created.id)).resolves.toBe(true);
    await expect(repositoryUsers.findUserById(created.id)).resolves.toBeNull();
  });

  it("retorna false ao excluir um usuário inexistente", async () => {
    await expect(repositoryUsers.deleteUser(999999)).resolves.toBe(false);
  });

  it("não permite dois usuários com o mesmo e-mail", async () => {
    await repositoryUsers.createUser(userInput);

    await expect(repositoryUsers.createUser(userInput)).rejects.toMatchObject({
      code: "23505",
    });
  });
});