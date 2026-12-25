import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { repositoryUsers } from "../repository/repositoryUsers.js";
import { appError } from "../errors/appError.js";
import { PublicUser } from "./serviceUsers.js";

export interface LoginDTO {
    email: string;
    password: string;
}

export interface LoginResponse {
    token: string;
    user: PublicUser;
}

export const serviceAuth = {
    async login(data: LoginDTO): Promise<LoginResponse> {
        const emailNormalized = data.email.trim().toLowerCase();

        const user = await repositoryUsers.findUserByEmail(emailNormalized);
        if (!user) {
            throw new appError("E-mail ou senha inválidos.", 401);
        }

        const passwordMatches = await bcrypt.compare(
            data.password,
            user.passwordHash
        );
        if (!passwordMatches) {
            throw new appError("E-mail ou senha inválidos.", 401);
        }

        const secret = process.env.JWT_SECRET;
        if (!secret) {
            throw new appError("JWT_SECRET não configurado no servidor.", 500);
        }

        const token = jwt.sign(
            { sub: String(user.id), role: user.role },
            secret,
            { expiresIn: "1d" }
        );

        const { passwordHash: _, ...publicUser } = user;

        return {
            token,
            user: publicUser,
        };
    },
};