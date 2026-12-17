import { aliasSchema } from "@hle/shared";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { authClient, authErrorMessage } from "./auth.ts";

/** Registro e inicio de sesión reales (no confundir con el PIN del PC, que es parte del juego). */
export function AccountScreen({ onBack }: { onBack: () => void }) {
  return (
    <main className="fixed inset-0 overflow-y-auto bg-background text-foreground">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-6 p-4 py-8">
        <header className="text-center">
          <h1 className="text-3xl font-black tracking-tight">Hackea la empresa</h1>
          <p className="mt-2 text-muted-foreground">Aprende a reconocer amenazas en un PC simulado. Nada de lo que pasa dentro es real.</p>
        </header>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Tu cuenta</CardTitle>
            <CardDescription>Es opcional. Sirve para salir en el ranking y seguir tus partidas en otro dispositivo.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="sign-in" className="gap-4">
              <TabsList className="w-full group-data-horizontal/tabs:h-10">
                <TabsTrigger value="sign-in">Iniciar sesión</TabsTrigger>
                <TabsTrigger value="sign-up">Crear cuenta</TabsTrigger>
              </TabsList>
              <TabsContent value="sign-in">
                <AccountForm mode="sign-in" />
              </TabsContent>
              <TabsContent value="sign-up">
                <AccountForm mode="sign-up" />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
        <Button variant="ghost" className="h-10" onClick={onBack}>
          ← Seguir sin cuenta
        </Button>
      </div>
    </main>
  );
}

function AccountForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const signUp = mode === "sign-up";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errorId = `${mode}-error`;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    let name = "";
    if (signUp) {
      const alias = aliasSchema.safeParse(form.get("alias"));
      if (!alias.success) return setError(alias.error.issues[0]?.message ?? "Alias no válido.");
      name = alias.data;
    }
    setBusy(true);
    setError(null);
    try {
      const result = signUp ? await authClient.signUp.email({ email, password, name }) : await authClient.signIn.email({ email, password });
      // Si va bien, useSession se entera y App cambia de pantalla.
      if (result.error) setError(authErrorMessage(result.error));
    } catch {
      setError("No hay conexión con el servidor.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} aria-describedby={error ? errorId : undefined} className="grid gap-4">
      {signUp && (
        <div className="grid gap-1.5">
          <Label htmlFor="alias">Alias</Label>
          <Input id="alias" name="alias" className="h-10" autoComplete="nickname" required minLength={3} maxLength={20} aria-describedby="alias-help" />
          <p id="alias-help" className="text-xs text-muted-foreground">
            Es lo único que se ve en el ranking. Mejor que no sea tu nombre real.
          </p>
        </div>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor={`${mode}-email`}>Email</Label>
        <Input id={`${mode}-email`} name="email" className="h-10" type="email" autoComplete="email" required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${mode}-password`}>Contraseña</Label>
        <Input
          id={`${mode}-password`}
          name="password"
          className="h-10"
          type="password"
          autoComplete={signUp ? "new-password" : "current-password"}
          required
          minLength={signUp ? 8 : undefined}
          maxLength={128}
          aria-describedby={signUp ? "password-help" : undefined}
        />
        {signUp && (
          <p id="password-help" className="text-xs text-muted-foreground">
            Al menos 8 caracteres, y que no la uses en otro sitio. Todavía no se puede recuperar: guárdala bien.
          </p>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="rounded-md border border-destructive/60 bg-destructive/15 px-3 py-2 text-sm">
          ✖ {error}
        </p>
      )}
      <Button type="submit" className="h-10" disabled={busy}>
        {busy ? "Un momento…" : signUp ? "Crear cuenta" : "Entrar"}
      </Button>
    </form>
  );
}
