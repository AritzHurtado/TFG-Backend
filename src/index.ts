import fastify from "fastify";
import fastifySwaggerUi from "@fastify/swagger-ui";
import fastifySwagger from "@fastify/swagger";
import fs from "fs";
import path from "path";
import {
  ZodTypeProvider,
  validatorCompiler,
  serializerCompiler,
  jsonSchemaTransform,
  jsonSchemaTransformObject,
} from "fastify-type-provider-zod";
import { authMiddleware } from "./middleware/Auth";
import dbPlugin from "./plugins/prisma";
import fastifyCors from '@fastify/cors';

const server = fastify();

server.register(dbPlugin);

// Register CORS
server.register(fastifyCors, {
  origin: "*",
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
});

// Register Zod compiler & type provider
server.setValidatorCompiler(validatorCompiler);
server.setSerializerCompiler(serializerCompiler);
server.withTypeProvider<ZodTypeProvider>();
server.setErrorHandler((error, request, reply) => {
  if (error.validation) {
    return reply.status(400).send({
      statusCode: 400,
      error: "Bad Request",
      message: error.message,
      // issues: error.validation,
    });
  }

  // Let Fastify handle other errors
  return reply.send(error);
});

// Middleware
authMiddleware(server);

server.register(fastifySwagger, {
  openapi: {
    info: { title: "ProyectIA API", version: "1.0.0" },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      }
    },
    security: [
      {
        bearerAuth: []
      }
    ],
    servers: [],
  },
  transform: jsonSchemaTransform,
  transformObject: jsonSchemaTransformObject,
});

server.register(fastifySwaggerUi, {
  routePrefix: "/docs",
  uiConfig: { docExpansion: "full", deepLinking: false },
  staticCSP: true,
  transformSpecificationClone: true,
});

// Resolve absolute path to routes
const routesDir = path.resolve(__dirname, "routes");

// Dynamically import and register all routes
async function registerRoutes() {
  const files = fs.readdirSync(routesDir);

  for (const file of files) {
    const fileName = file.split(".ts")[0].split(".js")[0];
    console.log(fileName);

    if (
      (file.endsWith(".ts") || file.endsWith(".js")) &&
      !file.startsWith("_")
    ) {
      const fullPath = path.join(routesDir, file);

      try {
        const routeModule = await import(fullPath);
        server.register(routeModule.default || routeModule, {
          prefix: `/api/${fileName}`,
        });
      } catch (err) {
        console.error(`❌ Failed to import route ${file}:`, err);
      }
    }
  }
}

// Start the server after loading routes
registerRoutes().then(() => {
  server.addHook("onRoute", (routeOptions) => {
    const tags = routeOptions.schema?.tags;

    if (tags?.includes("User")) {
      const existingPreHandlers = Array.isArray(routeOptions.preHandler)
        ? routeOptions.preHandler
        : routeOptions.preHandler
          ? [routeOptions.preHandler]
          : [];

      // Asignamos nuevo array de preHandlers
      (routeOptions as any).preHandler = [
        ...existingPreHandlers,
        server.auth([server.jwtValid]),
      ];
    }
  });

  server.listen({ host: "0.0.0.0", port: 8080 }, (err, address) => {
    if (err) {
      console.error(err);
      process.exit(1);
    }
    console.log(
      `🚀 Server listening at ${address} \n📝 Docs: ${address}/docs`
    );
  });
});
