import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { appError } from "../errors/appError.js";
import { UserRole } from "../repository/repositoryUsers.js";

interface TokenPayload {
    sub: string;
    role: UserRole;
}

export function middlewareAuth(
    req: Request,
    _res: Response,
    next: NextFunction
) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new appError("Token não fornecido.", 401);
    }

    const token = authHeader.split(" ")[1];
    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new appError("JWT_SECRET não configurado no servidor.", 500);
    }

    try {
        const decoded = jwt.verify(token, secret) as TokenPayload;

        req.user = {
            id: Number(decoded.sub),
            role: decoded.role,
        };

        return next();
    } catch {
        throw new appError("Token inválido ou expirado.", 401);
    }
}