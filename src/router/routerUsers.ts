import { Router } from "express";
import { controllerUsers } from "../controller/controllerUsers.js";
import { middlewareAuth } from "../middlewares/middlewareAuth.js";
import { authorizeRole } from "../middlewares/middlewareRole.js";

export const routerUsers = Router();

routerUsers.post("/", controllerUsers.createUser);

routerUsers.get("/:id", middlewareAuth, controllerUsers.getUserById);
routerUsers.put("/:id", middlewareAuth, controllerUsers.updateUser);
routerUsers.delete("/:id", middlewareAuth, authorizeRole("ADMIN", "OWNER"), controllerUsers.deleteUser);