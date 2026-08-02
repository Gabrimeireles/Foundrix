// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 4: CHECKOUT (light surface)"
// Nota: a versão do mockup tinha uma aba "Sinal (30%)" — removida. O
// Studio segue o modelo padrão de e-commerce (FR-008/FR-009): cobrança
// sempre integral, em uma única transação, antes de qualquer produção.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Elements, CardElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { useStudioFlow } from "@/lib/studio-flow-context";
import { SiteHeader } from "@/components/SiteHeader";
import { StudioProgressBar } from "@/components/StudioProgressBar";

const stripePromise = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ? loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY) : null;

export default function Checkout() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { quoteId, orderId, setOrderId } = useStudioFlow();

  useEffect(() => {
    if (!quoteId) navigate("/studio", { replace: true });
    // Sem conta nenhuma (nem lead) — o e-mail deveria ter sido capturado
    // antes do preview 3D; se chegou aqui sem isso, algo pulou uma etapa.
    if (quoteId && !user) navigate("/studio/preview-3d", { replace: true });
  }, [quoteId, user, navigate]);

  if (user && !user.hasPassword) {
    // Mesma conta/lead já autenticada (e-mail capturado antes do preview
    // 3D) — só falta senha. Não pede e-mail de novo, não cria outro registro.
    return <CompleteRegistrationGate />;
  }

  if (!user) return null;

  return <PaymentStep quoteId={quoteId!} orderId={orderId} setOrderId={setOrderId} onPaid={(id) => navigate(`/pedidos/${id}`)} />;
}

function CompleteRegistrationGate() {
  const { updateUser } = useAuth();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch("/auth/complete-registration", { method: "POST", body: { password } });
      // completeRegistration não reemite token (já autenticado desde a
      // captura de e-mail) — só atualiza hasPassword no estado local.
      updateUser({ hasPassword: true });
    } catch {
      setError("Não foi possível concluir seu cadastro agora.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface-light">
      <SiteHeader />
      <StudioProgressBar />
      <main className="max-w-6xl mx-auto text-surface-text px-4 lg:px-8 py-6 lg:py-14">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          <div>
            <h2 className="font-display text-display-md lg:text-display-lg mb-3">Só falta uma senha</h2>
            <p className="text-body-lg text-surface-text-muted lg:max-w-md">
              Já temos seu e-mail — crie uma senha pra finalizar sua conta e confirmar o pagamento.
            </p>
          </div>
          <div className="bg-white border border-surface-border rounded-2xl p-5 lg:p-7 flex flex-col gap-3 lg:max-w-md lg:justify-self-end w-full">
            <Field label="Senha" type="password" value={password} onChange={setPassword} />
            {error && <p className="text-body-sm text-danger-500">{error}</p>}
            <button
              onClick={handleSubmit}
              disabled={submitting || password.length < 8}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-body-md py-3 rounded-md"
            >
              {submitting ? "Salvando..." : "Continuar para pagamento"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

function Field({ label, type, value, onChange }: { label: string; type: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <div className="text-label uppercase text-surface-text-muted mb-1.5">{label}</div>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-surface-border rounded-md px-3.5 py-3 text-body-md"
      />
    </label>
  );
}

function PaymentStep({
  quoteId,
  orderId,
  setOrderId,
  onPaid
}: {
  quoteId: string;
  orderId: string | null;
  setOrderId: (id: string) => void;
  onPaid: (orderId: string) => void;
}) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [priceBrl, setPriceBrl] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function setup() {
      try {
        let currentOrderId = orderId;
        if (!currentOrderId) {
          const order = await apiFetch<{ id: string }>("/orders", { method: "POST", body: { quoteId } });
          currentOrderId = order.id;
          setOrderId(order.id);
        }
        const quote = await apiFetch<{ priceBrl: string }>(`/quotes/${quoteId}`);
        setPriceBrl(Number(quote.priceBrl));
        const intent = await apiFetch<{ clientSecret: string }>("/payments/intent", { method: "POST", body: { orderId: currentOrderId } });
        setClientSecret(intent.clientSecret);
      } catch {
        setError("Não foi possível preparar o pagamento. Tente novamente.");
      }
    }
    setup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-surface-light">
      <SiteHeader />
      <StudioProgressBar />
      <main className="max-w-6xl mx-auto text-surface-text px-4 lg:px-8 py-6 lg:py-14">
        <div className="lg:grid lg:grid-cols-[1fr,1.2fr] lg:gap-10 lg:items-start">
          <div className="bg-graphite-800 rounded-2xl p-4.5 lg:p-6 text-white mb-4 lg:mb-0">
            <div className="font-bold text-label text-graphite-200 mb-2.5">Resumo do pedido</div>
            <div className="flex justify-between py-1.5 text-body-md">
              <span>Peça personalizada</span>
              <span>{priceBrl !== null ? priceBrl.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "..."}</span>
            </div>
            <div className="h-px bg-graphite-600 my-2" />
            <div className="flex justify-between py-1">
              <span className="font-bold text-body-md">Total a pagar agora</span>
              <span className="font-extrabold text-body-lg text-orange-400">
                {priceBrl !== null ? priceBrl.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "..."}
              </span>
            </div>
            <p className="text-body-sm text-graphite-200 mt-1.5">Pagamento único e integral — sem sinal, sem cobrança futura.</p>
          </div>

          <div className="bg-white border border-surface-border rounded-2xl p-4.5 lg:p-6">
            <h2 className="font-display text-display-sm mb-3.5">Pagamento</h2>
            {error && <p className="text-body-sm text-danger-500 mb-3">{error}</p>}
            {!stripePromise && <p className="text-body-sm text-surface-text-muted">Pagamento indisponível nesta configuração (chave pública do Stripe ausente).</p>}
            {stripePromise && clientSecret && (
              <Elements stripe={stripePromise} options={{ clientSecret }}>
                <CardPaymentForm orderId={orderId!} clientSecret={clientSecret} onPaid={onPaid} />
              </Elements>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function CardPaymentForm({ orderId, clientSecret, onPaid }: { orderId: string; clientSecret: string; onPaid: (orderId: string) => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePay() {
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);
    const cardElement = elements.getElement(CardElement);
    if (!cardElement) return;
    const { error: stripeError } = await stripe.confirmCardPayment(clientSecret, {
      payment_method: { card: cardElement }
    });
    if (stripeError) {
      setError(stripeError.message ?? "Não foi possível confirmar o pagamento.");
      setSubmitting(false);
      return;
    }
    // A confirmação definitiva do pedido acontece via webhook (FR-008) —
    // aqui só navegamos para o acompanhamento, que reflete o status assim
    // que o webhook processar.
    onPaid(orderId);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="border border-graphite-300 rounded-md px-3.5 py-3">
        <CardElement options={{ style: { base: { fontSize: "14px" } } }} />
      </div>
      {error && <p className="text-body-sm text-danger-500">{error}</p>}
      <button
        onClick={handlePay}
        disabled={submitting || !stripe}
        className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-body-lg py-3.5 rounded-lg"
      >
        {submitting ? "Processando..." : "Pagar agora"}
      </button>
    </div>
  );
}
