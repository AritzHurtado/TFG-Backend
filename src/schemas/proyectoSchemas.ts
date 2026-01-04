import z from "zod";
import { tablasZod } from "./valoresZod";

export const mensajeSchema = z.object(tablasZod.Mensaje)

export const proyectoSchema = z.object({
    ...tablasZod.Proyecto,
    mensajes: z.array(mensajeSchema)
});