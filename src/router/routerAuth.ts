import { Router } from "express";
import { controllerAuth } from "../controller/controllerAuth.js";

export const routerAuth = Router();

routerAuth.post("/login", controllerAuth.login);