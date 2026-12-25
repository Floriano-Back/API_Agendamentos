import express from 'express';
import { routerAuth } from "./router/routerAuth.js";
import { routerUsers } from './router/routerUsers.js';
import { errorHandler } from './middlewares/errorHandler.js';

const app = express();
app.use(express.json());
app.use(routerAuth);

app.use("/users", routerUsers);
app.use(errorHandler);

const PORT = process.env.SERVER_PORT;
app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});