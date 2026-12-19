import { accountEmailSchema, usernameSchema } from "@hle/shared";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteAccount, loadAccount, signOut, useAccount } from "./account.ts";
import { ApiError, api } from "./api.ts";
import { authClient, authErrorMessage } from "./auth.ts";
import { callout, dangerBox, field, hint, label } from "./formStyles.ts";
import { UserIcon } from "./lobbyIcons.tsx";
import { Modal } from "./PlayerDialogs.tsx";
import { usePlayer } from "./player.ts";

export type AccountMode = "signup" | "signin";

const isCode = (code: string) => /^\d{6}$/.test(code);


/** Qué se guarda y para qué. Sale al crear la cuenta y dentro de «Mi cuenta». */
function PrivacyNote() {
  return (
    <p className={hint}>
      Guardamos tu correo, tu nombre de usuario y los niveles que superas. Solo sirven para que entres y para el ranking: no hay publicidad ni se
      comparten con nadie. Puedes borrar la cuenta cuando quieras.
    </p>
  );
}

/**
 * Crear cuenta o entrar, sin contraseña: se escribe el correo, llega un código de 6 cifras y se mete aquí.
 * Con la sesión abierta, enseña la cuenta, con «Cerrar sesión» y «Borrar mi cuenta».
 */
export function AccountDialog({ open, onClose, mode: initialMode }: { open: boolean; onClose: () => void; mode: AccountMode }) {
  const { status, user } = useAccount();
  const [mode, setMode] = useState<AccountMode>(initialMode);
  const [step, setStep] = useState<"form" | "code">("form");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setStep("form");
    setCode("");
    setError(null);
    setConfirmDelete(false);
    // Al crear la cuenta se propone el nombre que ya usaba en el ranking.
    if (!username) setUsername(usePlayer.getState().name);
  }, [open, initialMode]);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se ha podido completar.");
    } finally {
      setBusy(false);
    }
  };

  /** Paso 1: comprobar los datos y pedir el código. */
  const sendCode = (e: FormEvent) => {
    e.preventDefault();
    const mail = accountEmailSchema.safeParse(email.trim());
    if (!mail.success) return setError(mail.error.issues[0]?.message ?? "Correo no válido.");
    void run(async () => {
      if (mode === "signup") {
        const name = usernameSchema.safeParse(username);
        if (!name.success) throw new Error(name.error.issues[0]?.message ?? "Nombre no válido.");
        // Antes de gastar un código: ¿está libre el nombre?
        const check = await api.usernameCheck(name.data).catch((err: unknown) => {
          throw new Error(err instanceof ApiError ? err.message : "No hay conexión con el servidor.");
        });
        if (!check.available) throw new Error(check.error ?? "Ese nombre no se puede usar.");
      }
      const { error } = await authClient.emailOtp.sendVerificationOtp({ email: mail.data, type: "sign-in" });
      if (error) throw new Error(authErrorMessage(error));
      setEmail(mail.data);
      setStep("code");
    });
  };

  /** Paso 2: el código. Si el correo no tenía cuenta y hay nombre, se crea; si no, se entra. */
  const verify = (e: FormEvent) => {
    e.preventDefault();
    const otp = code.trim();
    if (!isCode(otp)) return setError("El código son 6 cifras.");
    void run(async () => {
      const extra = mode === "signup" ? { name: username.trim(), playerId: usePlayer.getState().id } : {};
      const { error } = await authClient.signIn.emailOtp({ email, otp, ...extra });
      if (error) throw new Error(authErrorMessage(error));
      await loadAccount();
    });
  };

  if (status === "user" && user) {
    return (
      <Modal open={open} onClose={onClose} title="Mi cuenta" subtitle={user.email} icon={<UserIcon className="size-5" />}>
        <div className="grid gap-3 text-sm">
          <div className="flex items-center gap-3 rounded-xl border border-border bg-background/40 p-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-xl font-black text-primary-foreground">{user.username.slice(0, 1).toUpperCase()}</span>
            <p className="min-w-0">
              <span className="block text-xs text-muted-foreground">Has entrado como</span>
              <strong className="block truncate text-lg">{user.username}</strong>
            </p>
          </div>
          <p className={callout}>✔ Tu progreso se guarda en tu cuenta: puedes seguir en cualquier dispositivo.</p>
          <PrivacyNote />
          {error && (
            <p role="alert" className={`${dangerBox} font-medium text-destructive`}>
              ✖ {error}
            </p>
          )}
          {confirmDelete ? (
            <div className={`grid gap-2 ${dangerBox}`} role="alert">
              <p className={label}>¿Seguro? Se borran tu cuenta, tu progreso guardado y tu nombre del ranking. No se puede deshacer.</p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setConfirmDelete(false)} disabled={busy}>
                  No, mejor no
                </Button>
                <Button type="button" variant="destructive" disabled={busy} onClick={() => void run(async () => deleteAccount().then(onClose))}>
                  Sí, borrar mi cuenta
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-between gap-2">
              <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)}>
                Borrar mi cuenta
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => void run(async () => signOut().then(onClose))}>
                Cerrar sesión
              </Button>
            </div>
          )}
        </div>
      </Modal>
    );
  }

  const signup = mode === "signup";
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={signup ? "Crear cuenta" : "Entrar en tu cuenta"}
      subtitle={step === "code" ? "Paso 2 de 2: el código" : "Paso 1 de 2: tu correo · sin contraseña"}
      icon={<UserIcon className="size-5" />}
    >
      {step === "form" ? (
        <form onSubmit={sendCode} className="grid gap-3 text-sm" noValidate>
          {signup && (
            <p className={callout}>
              <strong>Recomendado:</strong> tu progreso se guarda en tu cuenta y puedes seguir en cualquier dispositivo. Sin contraseña: te mandamos un
              código al correo.
            </p>
          )}
          <label htmlFor="account-email" className={label}>
            Tu correo
          </label>
          <input id="account-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoFocus maxLength={200} className={field} />
          {signup && (
            <>
              <label htmlFor="account-username" className={label}>
                Nombre de usuario
              </label>
              <input
                id="account-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="nickname"
                maxLength={20}
                aria-describedby="account-username-help"
                className={field}
              />
              <p id="account-username-help" className={`-mt-1.5 ${hint}`}>
                Es el que sale en el ranking: mejor un apodo que tu nombre completo.
              </p>
              <PrivacyNote />
            </>
          )}
          {error && (
            <p role="alert" className={`${dangerBox} font-medium text-destructive`}>
              ✖ {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="text-sm font-semibold text-primary underline-offset-4 hover:underline" onClick={() => (setMode(signup ? "signin" : "signup"), setError(null))}>
              {signup ? "Ya tengo cuenta" : "No tengo cuenta: crear una"}
            </button>
            <Button type="submit" className="font-bold" disabled={busy || email.trim() === ""}>
              {busy ? "Enviando…" : "Mandarme el código"}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={verify} className="grid gap-3 text-sm" noValidate>
          <p>
            Te hemos mandado un código de 6 cifras a <strong>{email}</strong>. Caduca en 10 minutos. Si no lo ves, mira en «Spam».
          </p>
          <label htmlFor="account-code" className={label}>
            Código
          </label>
          <input
            id="account-code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            className={`${field} text-center font-mono text-3xl font-black tracking-[0.5em]`}
          />
          <p className={hint}>🔒 Nunca le des este código a nadie: ni el juego ni nadie de soporte te lo va a pedir.</p>
          {error && (
            <p role="alert" className={`${dangerBox} font-medium text-destructive`}>
              ✖ {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="text-sm font-semibold text-primary underline-offset-4 hover:underline" onClick={() => (setStep("form"), setCode(""), setError(null))}>
              ‹ Cambiar el correo o pedir otro código
            </button>
            <Button type="submit" className="font-bold" disabled={busy || code.length !== 6}>
              {busy ? "Comprobando…" : signup ? "Crear cuenta" : "Entrar"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
