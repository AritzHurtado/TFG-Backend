import { responseErrorsSchema } from "../schemas/responsesSchemas";
import { tablasZod } from "../schemas/valoresZod";
import { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { GoogleGenAI } from "@google/genai";
import z from "zod";
import { ideaPrompt, messagePrompt } from "../utils/prompts";
import { Prisma } from "@prisma/client";

export default (async (fastify) => {
  fastify.addHook('preHandler', fastify.auth([
    fastify.jwtValid,
  ]));

  const tags = ["User"]

  // POST /api/proyectos/
  fastify.route(
    {
      method: "POST",
      url: "/",
      schema: {
        tags,
        description: "Crea un nuevo proyecto",
        body: bodyProyectoSchema,
        response: {
          200: z.object({ "status": z.string() })
        }

      },
      handler: async (req, res) => {
        await fastify.db.proyecto.create({
          "data": {
            ...req.body,
            "idUsuario": req.caller.id,
            "lastEdit": new Date(),
            "mensajes": {
              "create": {
                "emisor": "IA",
                "texto": "¡Hola! ¿Porque no me cuentas a qué te dedicas y qué buscas hacer?"
              }
            }
          }
        })

        return res.code(200).send({ "status": "OK" });
      },
    }
  );

  // PUT /api/proyectos/:idProyecto
  fastify.route(
    {
      method: "PUT",
      url: "/:idProyecto",
      schema: {
        tags,
        description: "Edita un nuevo proyecto",
        body: bodyProyectoSchema,
        params: pathProyectoSchema,
        response: {
          200: z.object({ "status": z.string() }),
          404: responseErrorsSchema("NOT_FOUND")
        }

      },
      handler: async (req, res) => {
        await fastify.db.proyecto.update({
          "where": {
            "id": req.params.idProyecto,
            "idUsuario": req.caller.id
          },
          "data": {
            ...req.body,
            "lastEdit": new Date()
          }
        }).catch(err => {
          return res.code(404).send({
            "messageKey": "NOT_FOUND",
            "message": "No se encontró el proyecto"
          })
        });

        return res.code(200).send({ "status": "OK" });
      },
    }
  );

  // POST /api/proyectos/:idProyecto/sendMessage
  fastify.route(
    {
      method: "POST",
      url: "/:idProyecto/sendMessage",
      schema: {
        tags,
        description: "Envia un mensaje en un proyecto",
        body: sendMessageSchema,
        params: pathProyectoSchema,
        response: {
          200: z.object({ "status": z.string() }),
          400: responseErrorsSchema("NO_KEY"),
          401: responseErrorsSchema("GEMINI_ERROR"),
          404: responseErrorsSchema("NOT_FOUND")
        }

      },
      handler: async (req, res) => {
        const proyecto = await fastify.db.proyecto.findUnique({
          "where": {
            "id": req.params.idProyecto,
            "idUsuario": req.caller.id
          },
          "include": {
            "mensajes": true
          }
        });

        if (!proyecto) {
          return res.code(404).send({
            "messageKey": "NOT_FOUND",
            "message": "No se encontró el proyecto"
          })
        }

        const usuarioKey = await fastify.db.usuario.findUniqueOrThrow({
          "where": {
            "id": req.caller.id
          },
          "select": {
            "apiKey": true
          }
        });

        if (!usuarioKey || !usuarioKey.apiKey) {
          return res.code(400).send({
            "messageKey": "NO_KEY",
            "message": "No se ha introducido ninguna API Key de Gemini"
          })
        }

        const ai = new GoogleGenAI({
          apiKey: usuarioKey.apiKey
        });

        const formulario = req.body.respuestasForm;

        const response = await ai.models.generateContent({
          model: "gemini-2.0-flash",
          contents: [
            messagePrompt,
            `\nProyect name: ${proyecto.nombre}\n`,
            `\nUSER (Just now): ${req.body.texto}${formulario ? ` => ${formulario}` : ""}`
          ],
        }).catch((err) => {
          if (err.message) {
            return res.code(401).send({
              "messageKey": "GEMINI_ERROR",
              "message": err.message
            });
          } else {
            return res.code(401).send({
              "messageKey": "GEMINI_ERROR",
              "message": "Gemini produjo un error"
            });
          }
        });

        if (!response.text) {
          return res.code(401).send({
            "messageKey": "GEMINI_ERROR",
            "message": "Gemini no devolvió una respuesta"
          });
        }

        try {
          const parsedResponse = sendMessageGeminiResponseSchema.parse(
            JSON.parse(
              response.text
                .replaceAll(/```json|```/g, "")
                .trim()
            )
          );

          await fastify.db.proyecto.update(
            {
              "where": {
                "id": proyecto.id
              },
              "data": {
                "form": parsedResponse.form === null
                  ? Prisma.skip
                  : JSON.stringify(parsedResponse.form),
                "mensajes": {
                  "createMany": {
                    "data": [
                      {
                        "emisor": "USER",
                        "texto": req.body.texto,
                        "respuestasForm": req.body.respuestasForm ?? Prisma.skip
                      },
                      {
                        "emisor": "IA",
                        "texto": (parsedResponse.suggestEnd ? "!!!Generar idea!!!" : "") + parsedResponse.message
                      }
                    ]
                  }
                },
                "lastEdit": new Date()
              }
            }
          )

        } catch (err) {
          if (err instanceof Error) {
            return res.code(401).send({
              "messageKey": "GEMINI_ERROR",
              "message": err.message
            });
          } else {
            return res.code(401).send({
              "messageKey": "GEMINI_ERROR",
              "message": "Gemini produjo un error"
            });
          }
        }

        return res.code(200).send({ "status": "OK" });
      },
    }
  );

  // POST /api/proyectos/:idProyecto/generarIdea
  fastify.route({
    method: "POST",
    url: "/:idProyecto/generarIdea",
    schema: {
      tags,
      description: "Genera la idea final del proyecto con Gemini",
      params: pathProyectoSchema,
      response: {
        200: z.object({ "idea": z.string() }),
        400: responseErrorsSchema("NO_KEY"),
        401: responseErrorsSchema("GEMINI_ERROR"),
        404: responseErrorsSchema("NOT_FOUND")
      }
    },
    handler: async (req, res) => {
      console.log(req)
      const proyecto = await fastify.db.proyecto.findUnique({
        where: {
          id: req.params.idProyecto,
          idUsuario: req.caller.id
        },
        include: {
          mensajes: true
        }
      });

      if (!proyecto) {
        return res.code(404).send({
          messageKey: "NOT_FOUND",
          message: "No se encontró el proyecto"
        });
      }

      const usuarioKey = await fastify.db.usuario.findUniqueOrThrow({
        where: { id: req.caller.id },
        select: { apiKey: true }
      });

      if (!usuarioKey || !usuarioKey.apiKey) {
        return res.code(400).send({
          messageKey: "NO_KEY",
          message: "No se ha introducido ninguna API Key de Gemini"
        });
      }

      const ai = new GoogleGenAI({
        apiKey: usuarioKey.apiKey
      });

      const respuesta = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: [
          ideaPrompt,
          `\nProject name: ${proyecto.nombre}\n`,
          proyecto.mensajes
            .map(m => `${m.emisor}: ${m.texto}${m.respuestasForm ? ` => ${m.respuestasForm}` : ""}`)
            .join("\n")
        ]
      }).catch(err => {
        return res.code(401).send({
          messageKey: "GEMINI_ERROR",
          message: err.message ?? "Gemini produjo un error"
        });
      });

      if (!respuesta.text) {
        return res.code(401).send({
          messageKey: "GEMINI_ERROR",
          message: "Gemini no devolvió respuesta"
        });
      }

      const ideaFinal = respuesta.text
        .replaceAll(/```html|```/g, "")
        .trim();

      return res.code(200).send({ idea: ideaFinal });
    }
  });

  // DELETE /api/proyectos/:idProyecto
  fastify.route({
    method: "DELETE",
    url: "/:idProyecto",
    schema: {
      tags,
      description: "Elimina un proyecto del usuario",
      params: pathProyectoSchema,
      response: {
        200: z.object({ "status": z.string() }),
        404: responseErrorsSchema("NOT_FOUND")
      }
    },
    handler: async (req, res) => {
      try {
        const deleted = await fastify.db.proyecto.deleteMany({
          where: {
            id: req.params.idProyecto,
            idUsuario: req.caller.id
          }
        });

        if (deleted.count === 0) {
          return res.code(404).send({
            messageKey: "NOT_FOUND",
            message: "No se encontró el proyecto"
          });
        }

        return res.code(200).send({ "status": "OK" });
      } catch (err) {
        console.error(err);
        return res.code(404).send({
          messageKey: "NOT_FOUND",
          message: "Error al eliminar el proyecto"
        });
      }
    }
  });

}) satisfies FastifyPluginAsyncZod;


const bodyProyectoSchema = z.object({
  nombre: tablasZod.Proyecto.nombre,
  color: tablasZod.Proyecto.color,
  fontSize: tablasZod.Proyecto.fontSize,
  icon: tablasZod.Proyecto.icon,
  iconSize: tablasZod.Proyecto.iconSize,
  iconPosition: tablasZod.Proyecto.iconPosition
});

const pathProyectoSchema = z.object({ idProyecto: z.coerce.number() });

const sendMessageSchema = z.object({
  texto: tablasZod.Mensaje.texto,
  respuestasForm: tablasZod.Mensaje.respuestasForm
});

// ESQUEMAS DE VALIDACIÓN RESPUESTAS DE GEMINI

const FormTextInput = z.object({
  base: z.literal("input"),
  type: z.literal("text"),
  name: z.string(),
  placeholder: z.string(),
  maxLenght: z.number()
});

const FormNumberInput = z.object({
  base: z.literal("input"),
  type: z.literal("number"),
  name: z.string(),
  default: z.number(),
  max: z.number(),
  min: z.number(),
});

const FormTextArea = z.object({
  base: z.literal("textarea"),
  name: z.string(),
  placeholder: z.string(),
  maxLenght: z.number()
});

const FormSelect = z.object({
  base: z.literal("select"),
  name: z.string(),
  options: z.array(z.string())
});

const FormComponent = z.union([
  FormTextInput,
  FormNumberInput,
  FormTextArea,
  FormSelect,
]);

const sendMessageGeminiResponseSchema = z.object({
  message: z.string(),
  form: z
    .union([
      z.array(FormComponent),
      z.null()
    ]),
  suggestEnd: z.boolean()
});