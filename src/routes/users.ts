import { responseErrorsSchema } from "../schemas/responsesSchemas";
import { apiKeySchema, cambiarNombreSchema, cambiarPasswordSchema, selfSchema } from "../schemas/userSchemas";
import { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import bcrypt from "bcrypt";
import z from "zod";
import { isCorrectPassword } from "./auth";

export default (async (fastify) => {
  fastify.addHook('preHandler', fastify.auth([
    fastify.jwtValid,
  ]));

  const tags = ["User"]

  // GET /api/user/self
  fastify.route(
    {
      method: "GET",
      url: "/self",
      schema: {
        tags,
        description: "Obten los datos del caller",
        response: {
          200: selfSchema
        }

      },
      handler: async (req, res) => {
        return res.code(200).send(req.caller);
      },
    }
  );

  // GET /api/user/hasApiKey
  fastify.route(
    {
      method: "GET",
      url: "/hasApiKey",
      schema: {
        tags,
        description: "Obten si el caller tiene ApiKey",
        response: {
          200: z.boolean(),
          404: responseErrorsSchema("NOT_FOUND")
        }

      },
      handler: async (req, res) => {
        const userID = req.caller.id;

        const usuario = await fastify.db.usuario.findUnique({
          "where": {
            "id": userID
          },
          "select": {
            "apiKey": true
          }
        });

        if (!usuario) {
          return res.code(404).send({
            messageKey: "NOT_FOUND",
            message: "Usuario no encontrado"
          });
        }
        return res.code(200).send(Boolean(usuario.apiKey));
      },
    }
  );

  // PATCH /api/user/changeName
  fastify.route(
    {
      method: "PATCH",
      url: "/changeName",
      schema: {
        tags,
        description: "Cambia el nombre del caller",
        body: cambiarNombreSchema,
        response: {
          200: z.object({ "status": z.string() }),
          400: responseErrorsSchema("ALREADY_EXISTS")
        }
      },
      handler: async (req, res) => {
        const userID = req.caller.id;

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

        await fastify.db.usuario.update({
          "where": {
            "id": userID
          },
          "data": {
            "nombre": req.body.nombre
          }
        })

        return res.code(200).send({ "status": "OK" });
      },
    }
  );

  // PATCH /api/user/changePassword
  fastify.route(
    {
      method: "PATCH",
      url: "/changePassword",
      schema: {
        tags,
        description: "Cambia la contraseña del caller",
        body: cambiarPasswordSchema,
        response: {
          200: z.object({ "status": z.string() }),
          400: responseErrorsSchema("AUTH_ERROR")
        }
      },
      handler: async (req, res) => {
        const userID = req.caller.id;

        const user = await fastify.db.usuario.findUnique({
          "where": {
            "id": userID
          },
          "select": {
            "password": true
          }
        });

        if (user == null) {
          return res.code(400).send({
            messageKey: "AUTH_ERROR",
            message: "No se encontró el usuario",
          });
        }

        const correctPassword = await isCorrectPassword(req.body.password, user.password);
        if (!correctPassword) {
          return res.code(400).send({
            messageKey: "AUTH_ERROR",
            message: "Contraseña incorrecta",
          });
        }

        const hashedPassword = await bcrypt.hash(req.body.password, 10);

        await fastify.db.usuario.update({
          "where": {
            "id": userID
          },
          "data": {
            "password": hashedPassword
          }
        })

        return res.code(200).send({ "status": "OK" });
      },
    }
  );

  // PATCH /api/user/apiKey
  fastify.route({
    method: "PATCH",
    url: "/apiKey",
    schema: {
      tags,
      description: "Cambia la API key del caller",
      body: apiKeySchema,
      response: {
        200: z.object({ "status": z.string() }),
        404: responseErrorsSchema("NOT_FOUND")
      }
    },
    handler: async (req, res) => {
      const userID = req.caller.id;

      const usuario = await fastify.db.usuario.findUnique({
        where: {
          "id": userID
        },
        select: {
          "id": true
        }
      });

      if (!usuario) {
        return res.code(404).send({
          messageKey: "NOT_FOUND",
          message: "Usuario no encontrado"
        });
      }

      await fastify.db.usuario.update({
        "where": { id: userID },
        "data": {
          "apiKey": req.body.apiKey || null
        }
      });

      return res.code(200).send({ "status": "OK" });
    },
  });


}) satisfies FastifyPluginAsyncZod;