import { NextFunction, Request, Response } from "express";
import { appError } from "../errors/appError.js";

export function errorHandler(
    err: Error,
    _req: Request,
    res: Response,
    _next: NextFunction
) {
    if (err instanceof appError) {
        return res.status(err.statusCode).json({
            error: err.message,
        });
    }
    
    console.error("Erro interno não tratado:", err);

    return res.status(500).json({
        error: "Erro interno do servidor.",
    });
}