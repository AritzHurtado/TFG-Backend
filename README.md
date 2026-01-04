
# Fastify Prisma Boilerplate

A robust, type-safe, and developer-friendly boilerplate for building modern REST APIs. This project combines the speed of [Fastify](https://fastify.io/) with the power of [Prisma](https://www.prisma.io/) for database access and [Zod](https://zod.dev/) for validation, all written in [TypeScript](https://www.typescriptlang.org/).

It's designed to get you up and running quickly, with a focus on best practices and a streamlined development experience.

![Project Demo](https://i.imgur.com/a/J3qY4M4.gif)

## ✨ Features

- **🚀 Fast & Efficient:** Built on Fastify, one of the fastest Node.js web frameworks.
- **🔒 End-to-End Type Safety:** Leverages `fastify-type-provider-zod` to ensure your request handlers, validation schemas, and database models are fully type-safe.
- **🐘 Powerful ORM:** Uses Prisma for intuitive, safe, and powerful database access with PostgreSQL.
- **✅ Easy Validation:** Employs Zod for simple and expressive data validation schemas.
- **📝 Auto-Generated API Docs:** Integrated with `@fastify/swagger` to automatically generate and serve OpenAPI documentation.
- **⚙️ Simple CLI Tool:** Includes a script to quickly scaffold new route files.
- **♻️ Automatic Route Registration:** Routes are automatically loaded from the `src/routes` directory.
- **🌐 Environment Variable Management:** Uses `dotenv` for easy configuration.

---

## 🚀 Getting Started

Follow these steps to get your local development environment set up.

### 1. Prerequisites

- [Node.js](https://nodejs.org/en/)
- [npm](https://www.npmjs.com/)
- [PostgreSQL](https://www.postgresql.org/) running locally or on a server.

### 2. Clone & Install

First, clone the repository and install the required dependencies.

```bash
git clone <your-repo-url> <nickname>
cd <nickname>
npm install
```

### 3. Set Up Environment Variables

Create a `.env` file in the root of the project by copying the example:

```bash
cp .env.example .env
```

Now, open the `.env` file and set your `DATABASE_URL` to point to your PostgreSQL instance.

```env
# .env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
```

For example:
`DATABASE_URL="postgresql://postgres:password@localhost:5432/mydb"`

### 4. Run Database Migrations

Prisma uses a schema to manage your database structure. Run the following command to apply the initial migration and create the necessary tables.

```bash
npx prisma migrate dev
```

This will also generate the Prisma Client, which is the type-safe query builder you'll use to interact with the database.

### 5. Start the Development Server

You're all set! Start the server in development mode.

```bash
npm run dev
```

The server will start, and you can access it at:
- **API Base:** `http://localhost:8080`
- **API Docs:** `http://localhost:8080/docs`

---

## 🛠️ Usage

### Generating a New Route

To save time and maintain consistency, you can use the built-in CLI tool to create a new route file.

Run the following command, replacing `product` with the name of your desired route:

```bash
npm run route <user> <"crud" or any letter of the word>
```

This will create a new file at `src/routes/product.ts` with a basic route structure already set up for you, with the apis that matches your option.

### Automatic Route Registration

This boilerplate is configured to **automatically** discover and register any route file you create inside the `src/routes` directory.

- Each file in `src/routes` becomes a top-level API endpoint.
- The filename determines the URL prefix. For example, `src/routes/product.ts` will be served at `/api/product`.
- The server automatically imports and registers the Fastify plugin from each file.

### Interacting with the Database

The Prisma client is the heart of your database interaction. It's automatically generated and fully type-safe based on your `prisma/schema.prisma` file.

Here’s how you can use it within a route. The client is typically imported from a shared utility file.

```typescript
// src/routes/product.ts

import { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

const productRoutes: FastifyPluginAsyncZod = async (fastify) => {
  // GET all products
  fastify.get("/", async (request, reply) => {
    // 2. Use the client to query your database
    const products = await fastify.db.product.findMany();
    return products;
  });

  // POST a new product
  fastify.post(
    "/",
    {
      schema: {
        body: z.object({
          name: z.string(),
          price: z.number().positive(),
        }),
      },
    },
    async (request, reply) => {
      // 3. The request body is fully typed and validated!
      const { name, price } = request.body;

      const newProduct = await fastify.db.product.create({
        data: {
          name,
          price,
        },
      });

      return reply.status(201).send(newProduct);
    }
  );
};

export default productRoutes;
```

### Validation and Type Safety with Zod

This boilerplate uses `fastify-type-provider-zod` to bridge the gap between your runtime validation schemas and TypeScript's static types.

**What does this mean?**

When you define a Zod schema for a route's `body`, `querystring`, or `params`, Fastify automatically:
1.  **Validates** incoming requests against that schema. If validation fails, it sends a `400 Bad Request` response.
2.  **Infers** the TypeScript types from the schema and applies them to the `request` object within your handler.

This gives you complete confidence that if your handler code runs, the data it receives matches the shape you defined, with full autocompletion and type-checking in your editor.


## 📜 Available Scripts

- `npm run dev`: Starts the server in development mode with hot-reloading.
- `npm run build`: Compiles the TypeScript code to JavaScript.
- `npm run start`: Starts the server from the compiled code (for production).
- `npm run route <route_name> crud`: Scaffolds a new route file.

---

## 📂 Project Structure

```
.
├── prisma/
│   └── schema.prisma    # Your single source of truth for database models.
├── src/
│   ├── cli/             # Scripts for development assistance.
│   ├── plugins/         # Fastify plugins (e.g., Prisma integration).
│   ├── routes/          # All your API route files live here.
│   ├── types/           # Global TypeScript type definitions.
│   ├── utils/           # Shared utility functions (e.g., db client).
│   └── index.ts         # The main entry point for the Fastify server.
├── .env                 # Environment variables (ignored by Git).
├── package.json
└── tsconfig.json
```
