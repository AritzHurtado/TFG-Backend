import fp from "fastify-plugin";
import { db } from "../utils/db";

export default fp(async (fastify) => {

    fastify.decorate("db", db);

    fastify.addHook("onClose", async () => {
        await db.$disconnect();
    });
});