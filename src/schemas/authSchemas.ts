import z from "zod";
import { authZod, tablasZod } from "./valoresZod";

export const authSchema = z.object(authZod);
export const authResponseSchema = z.object({
    access_token: z.string(),
    refresh_token: z.string()
})

export const refreshSchema = z.object({
    refresh_token: z.string()
})
export const refreshResponseSchema = z.object({
    access_token: z.string()
})

export const authTokenSchema = z.object({
    userID: tablasZod.Usuario.id,
    tokenType: z.enum(["Access", "Refresh"])
})

export type authTokenType = z.infer<typeof authTokenSchema>;
export interface authAccessTokenType extends authTokenType {
    refresh_token: "Access"
}