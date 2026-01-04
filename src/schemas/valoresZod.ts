import z from "zod";

export const enumsZod = {
    CardColor: z.enum([
        "Blanco",
        "Naranja",
        "Rojo",
        "Violeta",
        "Azul",
        "Verde",
        "Marrón",
        "Amarillo",
        "Rosa",
        "Magenta",
        "Cian",
        "Lima",
    ]),
    IconPosition: z.enum(["top", "bottom"]),
    Emisor: z.enum(["IA", "USER"])
}

export const tablasZod = {
    Usuario: {
        id: z.number().int(),
        nombre: z.string().min(4).max(40),
        password: z.string(),
        apiKey: z.string().nullable()
    },
    Proyecto: {
        id: z.number().int(),
        idUsuario: z.number().int(),
        nombre: z.string().min(1).max(40),
        lastEdit: z.date(),
        form: z.string().nullable(),
        color: enumsZod.CardColor,
        fontSize: z.number().int().nullable(),
        icon: z.string().nullable(),
        iconSize: z.number().int().nullable(),
        iconPosition: enumsZod.IconPosition.nullable()
    },
    Mensaje: {
        id: z.number().int(),
        idProyecto: z.number().int(),
        emisor: enumsZod.Emisor,
        texto: z.string().max(1000),
        respuestasForm: z.string().nullable()
    }
}

export const authZod = {
    nombre: tablasZod.Usuario.nombre,
    password: z.string().min(4).max(200),
}