import { UserRole } from "../repository/repositoryUsers.js";

export interface AuthPayload {
    id: number;
    role: UserRole;
}

declare global {
    namespace Express {
        interface Request {
            user?: AuthPayload;
        }
    }
}