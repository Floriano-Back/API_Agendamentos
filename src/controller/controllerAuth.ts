import { Request, Response } from "express";
import { serviceAuth } from "../service/serviceAuth.js";
import { appError } from "../errors/appError.js";

export const controllerAuth = {
    async login(req: Request, res: Response) {
        const { email, password } = req.body ?? {};

        if (!email || !password) {
            throw new appError("E-mail e senha são obrigatórios.", 400);
        }

        const result = await serviceAuth.login({ email, password });

        return res.status(200).json(result);
    },
};