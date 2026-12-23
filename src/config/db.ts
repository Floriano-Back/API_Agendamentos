import dotenv from "dotenv";
import path from "path";
import { Pool } from "pg";

const envFile = process.env.NODE_ENV === "test" ? ".env.test" : ".env";

dotenv.config({
  path: path.resolve(process.cwd(), envFile),
});

const connectionString = process.env.DATABASE_URL;

if (!connectionString){
  throw new Error(`DATABASE_URL não definida no ambiente (${envFile})`);
}

export const pool = new Pool({
  connectionString,
});

pool.on("error", (err) => {
  console.error("Erro inesperado no pool do PostgreSQL:", err);
});