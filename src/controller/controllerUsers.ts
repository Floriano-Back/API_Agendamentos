import { Request, Response } from "express";
import { serviceUsers } from "../service/serviceUsers.js";
import { appError } from "../errors/appError.js";

export const controllerUsers = {
    async createUser(req: Request, res: Response) {
        const { name, email, password } = req.body ?? {};

        if (!name || !email || !password) {
            throw new appError("Nome, e-mail e senha são obrigatórios.", 400);
        }

        const user = await serviceUsers.createUser({
            name,
            email,
            password,
            role: "CLIENT",
        });

        return res.status(201).json(user);
    },

    async getUserById(req: Request, res: Response) {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
        throw new appError("ID inválido.", 400);
    }

        const user = await serviceUsers.getUserById(id);

        return res.status(200).json(user);
    },

    async updateUser(req: Request, res: Response) {
        if (!req.user) {
            throw new appError("Usuário não autenticado.", 401);
        }

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
        throw new appError("ID inválido.", 400);
    }
        const { name, email, password, role } = req.body ?? {};

        const user = await serviceUsers.updateUser(
            id,
            { name, email, password, role },
            req.user
        );

        return res.status(200).json(user);
    },

    async deleteUser(req: Request, res: Response) {
        if (!req.user) {
            throw new appError("Usuário não autenticado.", 401);
        }

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
        throw new appError("ID inválido.", 400);
    }
        await serviceUsers.deleteUser(id, req.user);

        return res.status(204).send();
    },
};