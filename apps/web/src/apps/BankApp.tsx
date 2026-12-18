import { hasFraudInTransit } from "@hle/engine";
import type { CasePayment, PaymentStatus } from "@hle/shared";
import { useRef, useState } from "react";
import { useGame } from "../game/store.ts";

const STATUS: Record<PaymentStatus, { text: string; color: string }> = {
  pending: { text: "● Pendiente", color: "text-os-muted" },
  approved: { text: "✔ Enviado", color: "text-os-accent" },
  rejected: { text: "✖ Rechazado", color: "text-os-danger" },
  stopped: { text: "🛡 Parado por el banco", color: "text-os-accent" },
};

/** Banco simulado: los pagos son datos del caso. No dice cuáles son una estafa. */
export function BankApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  if (!caseData?.payments || !state) return <p className="p-4 text-sm text-os-muted">No hay pagos.</p>;

  // Algunos pagos aparecen a mitad de partida: solo se ven los que ya han llegado.
  const arrived = caseData.payments.filter((p) => state.paymentsArrived.includes(p.id));
  const pending = arrived.filter((p) => state.payments[p.id] === "pending").length;
  return (
    <div className="space-y-3 p-4">
      <header>
        <h3 className="text-lg font-bold">Banco Croquetero</h3>
        <p className="text-sm text-os-muted">Pagos por revisar: {pending}. Un pago enviado no se puede deshacer desde aquí.</p>
      </header>
      {hasFraudInTransit(caseData, state) && (
        <p role="alert" className="rounded-xl border border-os-danger/60 bg-os-danger/15 p-3 text-sm font-medium">
          ⚠ ¿Has pagado por error? Llama al banco cuanto antes desde «Teléfono».
        </p>
      )}
      <ul className="space-y-3">
        {arrived.map((p) => (
          <PaymentCard key={p.id} payment={p} status={state.payments[p.id]!} playing={state.status === "playing"} />
        ))}
      </ul>
    </div>
  );
}

function PaymentCard({ payment, status, playing }: { payment: CasePayment; status: PaymentStatus; playing: boolean }) {
  const dispatch = useGame((g) => g.dispatch);
  const [confirming, setConfirming] = useState(false);
  const card = useRef<HTMLLIElement>(null);
  const info = STATUS[status];
  const open = status === "pending" || status === "rejected";

  // El botón pulsado desaparece: el foco se queda en la tarjeta para quien usa teclado.
  const finish = (action?: "APPROVE_PAYMENT" | "REJECT_PAYMENT") => {
    setConfirming(false);
    card.current?.focus();
    if (action) dispatch(action, payment.id);
  };

  return (
    <li ref={card} tabIndex={-1} aria-label={payment.to} className="rounded-xl border border-os-border p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="font-semibold">{payment.to}</p>
        <p className="text-lg font-bold tabular-nums">{payment.amount}</p>
      </div>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
        <dt className="text-os-muted">Concepto</dt>
        <dd>{payment.concept}</dd>
        <dt className="text-os-muted">Cuenta</dt>
        <dd>
          acaba en <strong className="font-mono">{payment.account}</strong>
        </dd>
        <dt className="text-os-muted">Lo pide</dt>
        <dd>{payment.requestedBy}</dd>
      </dl>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className={`font-medium ${info.color}`}>{info.text}</p>
        {open &&
          (confirming ? (
            <div className="flex flex-wrap items-center gap-2">
              <p>¿Enviar {payment.amount}?</p>
              <button type="button" onClick={() => finish()} className={secondaryButton}>
                Cancelar
              </button>
              <button type="button" autoFocus onClick={() => finish("APPROVE_PAYMENT")} className={primaryButton}>
                Sí, enviar
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              {status === "pending" && (
                <button type="button" disabled={!playing} onClick={() => finish("REJECT_PAYMENT")} className={secondaryButton}>
                  Rechazar
                </button>
              )}
              <button type="button" disabled={!playing} onClick={() => setConfirming(true)} className={primaryButton}>
                Pagar
              </button>
            </div>
          ))}
      </div>
    </li>
  );
}

const primaryButton = "rounded-lg bg-os-accent px-4 py-1.5 font-semibold text-os-accent-fg hover:brightness-110 disabled:opacity-50";
const secondaryButton = "rounded-lg border border-os-border px-4 py-1.5 hover:bg-os-text/10 disabled:opacity-50";
