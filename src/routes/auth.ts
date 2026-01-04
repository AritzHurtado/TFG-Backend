import { authResponseSchema, authSchema, authTokenSchema, authTokenType, refreshResponseSchema, refreshSchema } from "../schemas/authSchemas";
import { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import { env } from "../utils/env";
import { responseErrorsSchema } from "../schemas/responsesSchemas";

export default (async (fastify) => {
    const tags = ["Auth"]

    // POST /api/auth/register
    fastify.route({
        method: "POST",
        url: "/register",
        schema: {
            tags,
            "description": "Registra una nueva cuenta.",
            "body": authSchema,
            "response": {
                200: authResponseSchema,
                400: responseErrorsSchema("ALREADY_EXISTS")
            }
        },
        handler: async (req, res) => {
            console.log(fastify.db)
            const hashedPassword = await bcrypt.hash(req.body.password, 10);
            const existsUser = await fastify.db.usuario.findUnique({
                "where": {
                    "nombre": req.body.nombre
                },
                "select": {
                    "nombre": true
                }
            });

            if (existsUser && existsUser.nombre === req.body.nombre) {
                return res.code(400).send({
                    "messageKey": "ALREADY_EXISTS",
                    "message": "Ya existe un usuario con ese nombre"
                })
            }

            const user = await fastify.db.usuario.create({
                data: {
                    "nombre": req.body.nombre,
                    "password": hashedPassword
                },
            });

            return res.code(200).send({
                "access_token": generateToken(user.id, "Access"),
                "refresh_token": generateToken(user.id, "Refresh")
            });
        },
    });

    // POST /api/auth/login
    fastify.route({
        method: "POST",
        url: "/login",
        schema: {
            tags,
            description: "Trata de iniciar sesión",
            body: authSchema,
            response: {
                200: authResponseSchema,
                400: responseErrorsSchema("AUTH_ERROR")
            }
        },
        handler: async (req, res) => {
            const user = await fastify.db.usuario.findUnique({
                "where": {
                    "nombre": req.body.nombre
                },
                "select": {
                    "id": true,
                    "password": true
                }
            });

            if (user == null) {
                return res.code(400).send({
                    messageKey: "AUTH_ERROR",
                    message: "Nombre o contraseña incorrectos",
                });
            }

            const correctPassword = await isCorrectPassword(req.body.password, user.password);
            if (!correctPassword) {
                return res.code(400).send({
                    messageKey: "AUTH_ERROR",
                    message: "Nombre o contraseña incorrectos",
                });
            }

            return res.code(200).send({
                "access_token": generateToken(user.id, "Access"),
                "refresh_token": generateToken(user.id, "Refresh")
            });
        },
    });

    // POST /api/auth/refresh
    fastify.route({
        method: "POST",
        url: "/refresh",
        schema: {
            tags,
            description: "Refresca el access token",
            body: refreshSchema,
            response: {
                200: refreshResponseSchema,
                400: responseErrorsSchema("AUTH_ERROR")
            }

        },
        handler: async (req, res) => {
            const tokenContent = readToken(req.body.refresh_token);
            if (tokenContent instanceof jwt.TokenExpiredError) {
                return res.code(400).send({
                    messageKey: "AUTH_ERROR",
                    message: "El refresh token ha expirado",
                });
            }
            if (tokenContent instanceof Error) {
                return res.code(400).send({
                    messageKey: "AUTH_ERROR",
                    message: "Refresh token inválido",
                });
            }

            const user = await fastify.db.usuario.findUnique({
                "where": {
                    "id": tokenContent.userID,
                },
                "select": {
                    "id": true
                }
            });

            if (user == null) {
                return res.code(400).send({
                    messageKey: "AUTH_ERROR",
                    message: "El token apunta a un usuario inexistente",
                });
            }

            return res.code(200).send({
                "access_token": generateToken(user.id, "Access")
            });
        },
    });


}) satisfies FastifyPluginAsyncZod;

function generateToken(userID: number, type: "Access" | "Refresh") {
    return jwt.sign({
        "userID": userID,
        "tokenType": type
    }, env.JWT_SECRET, { expiresIn: type === "Access" ? "10m" : "3d" });
}

export function readToken(token: string): authTokenType {
    const tokenContent = jwt.verify(token, env.JWT_SECRET);
    return authTokenSchema.parse(tokenContent);
}

export async function isCorrectPassword(password: string, hash: string) {
    return await bcrypt.compare(password, hash)
}