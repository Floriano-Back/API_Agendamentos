export class appError extends Error {
    public readonly statusCode: number;

    constructor(message: string, statusCode = 400) {
        super(message);
        this.statusCode = statusCode;
        this.name = "AppError";

        Object.setPrototypeOf(this, new.target.prototype);
    }
    
}

export class NotFoundError extends appError {
    constructor(message = "Recurso não encontrado.") {
        super(message, 404);
    }
}

export class ConflictError extends appError {
    constructor(message = "Conflito de dados.") {
        super(message, 409);
    }
}

export class UnauthorizedError extends appError {
    constructor(message = "Não autorizado.") {
        super(message, 401);
    }
}