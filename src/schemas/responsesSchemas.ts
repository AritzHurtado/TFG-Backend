import { z } from "zod";

export function responseErrorsSchema(...errorCodes: string[]) {
  if (errorCodes.length === 0) {
    throw new Error("Debes proporcionar al menos un código de error");
  }

  return z.object({
    messageKey: z.enum(errorCodes),
    message: z.string(),
  });
}

export function responseOKSchema(): z.ZodObject<{ status: z.ZodLiteral<"OK">; }> {
	return z.object({
		status: z.literal("OK"),
	});
}