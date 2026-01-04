import type { FastifyBaseLogger, FastifyInstance, FastifySchema as FastifySchemaI } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import type { Server, IncomingMessage, ServerResponse } from "http";
import type { z } from "zod";

declare global {
	type MyFastifyInstance = FastifyInstance<
		Server,
		IncomingMessage,
		ServerResponse,
		FastifyBaseLogger,
		ZodTypeProvider
	>;


	type FastifySchema = FastifySchemaI & {
		response?: Record<number, z.ZodType>;
	};
}