import type { FastifyRequest, FastifyReply } from "fastify";
import fastifyAuth, { FastifyAuthFunction } from "@fastify/auth";
import { selfSchema, selfType } from "../schemas/userSchemas";
import { readToken } from "../routes/auth";

export function authMiddleware(server: MyFastifyInstance) {
	server.decorate("jwtValid", async (req: FastifyRequest, _res: FastifyReply) => {
		try {
			const token = extractToken(req);
			const tokenContent = readToken(token);

			const user = await server.db.usuario.findUnique({
				"where": {
					"id": tokenContent.userID
				},
				"select": {
					"id": true,
					"nombre": true,
					"proyectos": {
						"include": {
							"mensajes": true
						}
					}
				}
			});

			if (!user) {
				return _res.code(403).send({
					messageKey: "FORBIDDEN",
					message: "Usuario no encontrado",
				});
			}

			const self = selfSchema.parse(user);

			req.caller = self;
		} catch (err) {
			return _res.code(400).send({
				messageKey: "AUTH_ERROR",
				message: "Token inválido o expirado",
			});
		}
	});
	function extractToken(req: FastifyRequest) {
		const auth = req.headers.authorization;
		if (!auth || !auth.startsWith("Bearer ")) {
			throw new Error("Token no proporcionado");
		}
		return auth.replace("Bearer ", "");
	}


	server.register(fastifyAuth);
}
declare module 'fastify' {
	interface FastifyInstance {
		jwtValid: FastifyAuthFunction;
	}
	interface FastifyRequest { caller: selfType; }
}