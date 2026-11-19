import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { randomBytes } from "node:crypto";
import { createRouter, publicQuery } from "../middleware";
import { authedProcedure } from "../authMiddleware";
import { hashPassword, verifyPassword } from "../auth/password";
import { verifyGoogleIdToken, verifyFacebookToken } from "../auth/social";
import {
  createSession,
  createUser,
  deleteSession,
  deleteUser,
  findUserByEmail,
} from "../queries/users";
import { toSafeUser } from "@contracts/types";

const credentials = z.object({
  email: z.string().trim().toLowerCase().email("email inválido"),
  password: z.string().min(6, "mínimo 6 caracteres").max(72),
});

export const authRouter = createRouter({
  /** Registro por correo electrónico. */
  register: publicQuery
    .input(credentials.extend({ name: z.string().trim().min(1).max(80) }))
    .mutation(async ({ input }) => {
      const existing = await findUserByEmail(input.email);
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "email ya registrado" });
      }
      const user = await createUser({
        email: input.email,
        passwordHash: hashPassword(input.password),
        name: input.name,
      });
      const { token } = await createSession(user.id);
      return { user: toSafeUser(user), token };
    }),

  /** Inicio de sesión por correo electrónico. */
  login: publicQuery.input(credentials).mutation(async ({ input }) => {
    const user = await findUserByEmail(input.email);
    if (!user || !verifyPassword(input.password, user.passwordHash)) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: "credenciales inválidas" });
    }
    const { token } = await createSession(user.id);
    return { user: toSafeUser(user), token };
  }),

  /**
   * Login social (Google / Facebook). El cliente envía el token que le dio
   * el proveedor; el servidor lo verifica contra la API oficial y hace
   * find-or-create del usuario por su email verificado. La contraseña de
   * estas cuentas es aleatoria e inaccesible: entran solo por el proveedor
   * (si luego quieren correo+contraseña, flujo de "restablecer" futuro).
   */
  social: publicQuery
    .input(
      z.object({
        provider: z.enum(["google", "facebook"]),
        token: z.string().min(10).max(8192),
      }),
    )
    .mutation(async ({ input }) => {
      const profile =
        input.provider === "google"
          ? await verifyGoogleIdToken(input.token)
          : await verifyFacebookToken(input.token);

      let user = await findUserByEmail(profile.email);
      if (!user) {
        user = await createUser({
          email: profile.email,
          passwordHash: hashPassword(randomBytes(32).toString("hex")),
          name: profile.name,
        });
      }
      const { token } = await createSession(user.id);
      return { user: toSafeUser(user), token };
    }),

  /** Perfil de la sesión actual. */
  me: authedProcedure.query(({ ctx }) => toSafeUser(ctx.user)),

  /** Cierra la sesión actual. */
  logout: authedProcedure.mutation(async ({ ctx }) => {
    await deleteSession(ctx.token);
    return { ok: true as const };
  }),

  /**
   * Elimina la cuenta y todos sus datos en la nube (requisito de Google Play
   * para apps con registro). Irreversible: el cliente debe confirmar dos veces
   * y limpiar su sesión local tras el ok.
   */
  deleteAccount: authedProcedure.mutation(async ({ ctx }) => {
    await deleteUser(ctx.user.id);
    return { ok: true as const };
  }),
});
