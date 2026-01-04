import type { FastifySchema } from "fastify";
import { z } from "zod";
import { responseErrorsSchema } from "./responsesSchemas";

// --- Schemas de errores comunes ---
export const PeticionMalScheme = z.object({
	errorType: z.literal("REQUEST_VALIDATION_ERROR"),
	messageKey: z.literal("REQUEST_VALIDATION_ERROR"),
	message: z.string(),

	details: z.object({
		method: z.string(),
		url: z.string(),
		issues: z.array(z.unknown()).optional()
	}).optional(),
});

export const ErrorInternoScheme = z.object({
	errorType: z.literal("INTERNAL_SERVER_ERROR"),
	messageKey: z.string(),
	message: z.string(),
	details: z.any().optional()
});

// --- Tipos comunes de Scheme ---
type CommonSchemeType = {
	tags?: FastifySchema["tags"];
	security?: FastifySchema["security"];
	response?: Record<number, z.ZodType>;
};

// --- Definición de Scopes ---
type ScopesPosibles = "protected" | "public";
type TiposScope = [ScopesPosibles, ...ScopesPosibles[]];

export type RouteSchemeType = {
	routerScheme: CommonSchemeType;
	scopes: TiposScope;

	description: string;
	security?: FastifySchema["security"];

	body?: FastifySchema["body"];
	querystring?: FastifySchema["querystring"];
	params?: FastifySchema["params"];

	response: Record<number, z.ZodType>;
};

// --- Respuestas comunes ---
const RespuestasComunes = {
	400: PeticionMalScheme,
	500: ErrorInternoScheme,
};

// --- Función principal para construir Schemes unificados ---
export function obtenerScheme<RouteScheme extends RouteSchemeType>(
	RouteScheme: RouteScheme
): SchemeCombinado<RouteScheme> {

	// Combinar seguridad del router con la específica
	const seguridad = [...(RouteScheme.routerScheme.security ?? []), ...(RouteScheme.security ?? [])];

	if (seguridad.length === 0) {
		// Si no hay seguridad y no es público, agregar JWT
		if (RouteScheme.scopes[0] !== "public") {
			seguridad.push({
				JWT: RouteScheme.scopes
			});
		}
	} else {
		// Combinar scopes existentes con nuevos
		seguridad.forEach((sec) => {
			Object.keys(sec).forEach((key) => {
				const scopesPrevios = sec[key] ?? [];
				sec[key] = [...scopesPrevios, ...RouteScheme.scopes];
			});
		});
	}

	const esSeguro = seguridad.length > 0;
	const respuestasAutorizadas = esSeguro ? {
		401: responseErrorsSchema("UNAUTHORIZED", "AUTH_ERROR"),
		403: responseErrorsSchema("FORBIDDEN"),
	} : undefined;

	// Combinar todas las respuestas posibles
	const respuestas = combinarRespuestas(
		RespuestasComunes,
		respuestasAutorizadas,
		RouteScheme.routerScheme.response,
		RouteScheme.response
	);

	return {
		...RouteScheme.routerScheme,
		...RouteScheme,
		security: seguridad,
		response: respuestas,
	};
}

// --- Función auxiliar para combinar respuestas ---
function combinarRespuestas<Respuestas extends Array<Record<number, z.ZodType> | undefined>>(
	...respuestas: Respuestas
): TipoCombinacionRespuestas<[...Respuestas, typeof RespuestasComunes]> {
	const combinadas: Record<number, z.ZodType> = {};

	for (const respuesta of respuestas) {
		if (respuesta == null) continue;

		for (const [codigoStr, scheme] of Object.entries(respuesta)) {
			const codigo = parseInt(codigoStr, 10);

			if (combinadas[codigo] == null) {
				combinadas[codigo] = scheme;
			} else {
				const existente = combinadas[codigo];
				if (existente instanceof z.ZodUnion) {
					const opciones = existente.options as [z.ZodType, ...z.ZodType[]];
					combinadas[codigo] = z.union([scheme, ...opciones]);
				} else {
					combinadas[codigo] = z.union([existente, scheme]);
				}
			}
		}
	}

	return combinadas as TipoCombinacionRespuestas<[...Respuestas, typeof RespuestasComunes]>;
}

// --- Tipos auxiliares ---
type SchemeCombinado<RouteScheme extends RouteSchemeType> = {
	security: CommonSchemeType["security"];
	response: TipoCombinacionRespuestas<[
		RouteScheme["routerScheme"]["response"],
		RouteScheme["response"],
		typeof RespuestasComunes,
	]>;

	description: string;
} & RouteScheme;

type TodasLasKeys<T extends Array<Record<number, z.ZodType> | undefined>> =
	T extends [infer Primero, ...infer Resto]
	? keyof (Primero extends Record<number, z.ZodType> ? Primero : object) | TodasLasKeys<Resto extends Array<Record<number, z.ZodType> | undefined> ? Resto : []>
	: never;

type ObtenerSchemesPorStatus<T extends Array<Record<number, z.ZodType> | undefined>, K extends number> =
	T extends [infer Primero, ...infer Resto]
	? (Primero extends Record<number, z.ZodType>
		? (K extends keyof Primero ? Primero[K] : never)
		: never) | ObtenerSchemesPorStatus<Resto extends Array<Record<number, z.ZodType> | undefined> ? Resto : [], K>
	: never;

type TipoCombinacionRespuestas<Respuestas extends Array<Record<number, z.ZodType> | undefined>> = {
	[Codigo in TodasLasKeys<Respuestas> as Codigo extends number ? Codigo : never]:
	ObtenerSchemesPorStatus<Respuestas, Codigo> extends never ? never : ObtenerSchemesPorStatus<Respuestas, Codigo>
};
