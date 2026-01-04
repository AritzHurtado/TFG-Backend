import z from "zod";
import { authZod, tablasZod } from "./valoresZod";
import { proyectoSchema } from "./proyectoSchemas";

export const selfSchema = z.object({
    "id": tablasZod.Usuario.id,
    "nombre": tablasZod.Usuario.nombre,
    "proyectos": z.array(proyectoSchema)
});
export type selfType = z.infer<typeof selfSchema>;

export const cambiarNombreSchema = z.object({
    "nombre": authZod.nombre
});

export const cambiarPasswordSchema = z.object({
    "password": authZod.password,
    "oldPassword": authZod.password
});

export const apiKeySchema = z.object({
    "apiKey": tablasZod.Usuario.apiKey
});