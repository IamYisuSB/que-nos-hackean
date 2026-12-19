/**
 * Rutas de la cuenta (las de entrar y salir las pone Better Auth en /api/auth/*):
 *
 * - GET    /api/me                 la cuenta con la que se ha entrado (o null) y su progreso
 * - PUT    /api/me/progress        junta el progreso de este navegador con el de la cuenta
 * - DELETE /api/me                 borra la cuenta, su progreso y su nombre del ranking
 * - GET    /api/account/username   si un nombre de usuario está libre (antes de pedir el código)
 *
 * Solo conocen las interfaces de abajo: se prueban sin base de datos ni Better Auth.
 */
import { mergeProgress, type Me, type Progress, progressSchema, usernameSchema } from "@hle/shared";
import { Hono } from "hono";

export interface AccountUser {
  id: string;
  username: string;
  email: string;
  playerId: string | null;
}

export interface AccountStore {
  getProgress(userId: string): Promise<Progress>;
  saveProgress(userId: string, progress: Progress): Promise<void>;
  /** Borra la cuenta (y con ella sesiones y progreso) y quita su nombre de las partidas del ranking. */
  deleteAccount(user: AccountUser): Promise<void>;
  usernameTaken(name: string): Promise<boolean>;
}

export interface AccountDeps {
  /** La cuenta de la sesión (cookie), o null. */
  getUser: (headers: Headers) => Promise<AccountUser | null>;
  store: AccountStore;
}

export function accountRoutes({ getUser, store }: AccountDeps) {
  const app = new Hono();

  app.get("/me", async (c) => {
    const user = await getUser(c.req.raw.headers);
    const body: Me = { user: user && { username: user.username, email: user.email, playerId: user.playerId, progress: await store.getProgress(user.id) } };
    return c.json(body);
  });

  app.put("/me/progress", async (c) => {
    const user = await getUser(c.req.raw.headers);
    if (!user) return c.json({ error: "No has entrado en ninguna cuenta." }, 401);
    const parsed = progressSchema.safeParse(await c.req.json().catch(() => undefined));
    if (!parsed.success) return c.json({ error: "Progreso no válido." }, 400);
    const merged = mergeProgress(await store.getProgress(user.id), parsed.data);
    await store.saveProgress(user.id, merged);
    return c.json(merged);
  });

  app.delete("/me", async (c) => {
    const user = await getUser(c.req.raw.headers);
    if (!user) return c.json({ error: "No has entrado en ninguna cuenta." }, 401);
    await store.deleteAccount(user);
    return c.body(null, 204);
  });

  app.get("/account/username", async (c) => {
    const parsed = usernameSchema.safeParse(c.req.query("name") ?? "");
    if (!parsed.success) return c.json({ available: false, error: parsed.error.issues[0]?.message ?? "Nombre no válido." });
    if (await store.usernameTaken(parsed.data)) return c.json({ available: false, error: "Ese nombre de usuario ya está cogido. Prueba con otro." });
    return c.json({ available: true });
  });

  return app;
}
