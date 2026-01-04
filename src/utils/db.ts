import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { env } from "../utils/env";

const createPrismaClient = () => {
  const dbUrl = new URL(env.DATABASE_URL);

  const adapter = new PrismaMariaDb({
    host: dbUrl.hostname,
    port: dbUrl.port ? Number(dbUrl.port) : 3306,
    user: dbUrl.username,
    password: dbUrl.password,
    database: dbUrl.pathname?.slice(1)
  });

  return new PrismaClient({
    log: ["query", "error", "warn"],
    adapter
  })
};

export const db = createPrismaClient();