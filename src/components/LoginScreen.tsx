import { LogIn } from "lucide-react";
import type React from "react";
import { useState } from "react";

interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await onLogin(email, password);
    } catch {
      setError("Não foi possível entrar. Confira e-mail e senha.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen bg-tide-100">
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col overflow-hidden rounded-none bg-white shadow-soft sm:my-10 sm:flex-row sm:rounded-2xl">
        <div className="flex flex-col justify-between bg-ocean-950 px-8 py-10 text-white sm:w-[42%] sm:px-10 sm:py-12">
          <div>
            <p className="font-display text-sm font-semibold uppercase tracking-wide text-signal-300">
              Revenue Forecast CRM
            </p>
            <h1 className="mt-4 font-display text-3xl font-semibold leading-tight text-white">
              Previsibilidade comercial para operações marítimas e de frete.
            </h1>
          </div>
          <p className="mt-10 text-sm leading-relaxed text-ocean-200 sm:mt-0">
            Gestores visualizam todo o funil, por base operacional e moeda. Vendedores acompanham suas próprias
            oportunidades, do primeiro contato ao fechamento.
          </p>
        </div>
        <div className="flex flex-1 items-center px-8 py-10 sm:px-10 sm:py-12">
          <form onSubmit={handleSubmit} className="w-full">
            <h2 className="font-display text-xl font-semibold text-ocean-950">Acesse sua operação comercial</h2>
            <p className="mt-2 text-sm text-ocean-500">Use o e-mail e a senha cadastrados pela sua gestão.</p>
            <label className="mt-6 block">
              <span className="mb-1 block text-xs font-semibold text-ocean-500">E-mail</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-11 w-full rounded-lg border border-ocean-100 bg-tide-50 px-3 text-sm outline-none transition focus:border-signal-400 focus:bg-white focus:ring-2 focus:ring-signal-100"
                required
              />
            </label>
            <label className="mt-3 block">
              <span className="mb-1 block text-xs font-semibold text-ocean-500">Senha</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-11 w-full rounded-lg border border-ocean-100 bg-tide-50 px-3 text-sm outline-none transition focus:border-signal-400 focus:bg-white focus:ring-2 focus:ring-signal-100"
                required
              />
            </label>
            {error ? (
              <p role="alert" className="mt-3 text-sm font-semibold text-rust-500">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-ocean-950 px-4 text-sm font-semibold text-white transition hover:bg-ocean-800 disabled:opacity-60"
            >
              <LogIn size={17} />
              {isSubmitting ? "Entrando..." : "Entrar"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
