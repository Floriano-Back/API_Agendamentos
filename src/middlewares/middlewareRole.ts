import { NextFunction, Request, Response } from "express";
import { appError } from "../errors/appError.js";
import { UserRole } from "../repository/repositoryUsers.js";

export function authorizeRole(...allowedRoles: UserRole[]) {
    return (req: Request, _res: Response, next: NextFunction) => {
        if (!req.user) {
            throw new appError("Usuário não autenticado.", 401);
        }

        if (!allowedRoles.includes(req.user.role)) {
            throw new appError("Acesso negado.", 403);
        }

        return next();
    };
}
