import type React from "react";
import { useState } from "react";
import { AccessNotGrantedError } from "../services/opportunityRepository";

interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  initialError?: string;
}

export function LoginScreen({ onLogin, initialError = "" }: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await onLogin(email, password);
    } catch (cause) {
      setError(
        cause instanceof AccessNotGrantedError ? cause.message : "Não foi possível entrar. Confira e-mail e senha.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-100 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-lg border border-stone-200 bg-white p-6 shadow-soft"
      >
        <div className="mb-6 border-b border-stone-100 pb-5">
          <img
            src="/atlantic-ocean-logo.png"
            alt="Atlantic Ocean"
            width={604}
            height={192}
            className="mb-5 h-14 w-auto"
          />
          <h1 className="text-2xl font-bold text-stone-900">Revenue Forecast CRM</h1>
          <p className="mt-2 text-sm text-stone-500">
            Gestores visualizam todo o funil. Vendedores acessam suas próprias oportunidades.
          </p>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-normal text-stone-500">E-mail</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11 w-full rounded-lg border border-stone-200 bg-stone-50 px-3 text-sm outline-none focus:border-teal-700 focus:bg-white"
            required
          />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-normal text-stone-500">Senha</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-11 w-full rounded-lg border border-stone-200 bg-stone-50 px-3 text-sm outline-none focus:border-teal-700 focus:bg-white"
            required
          />
        </label>
        {error ? (
          <p role="alert" className="mt-3 text-sm font-semibold text-red-600">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-lg bg-stone-900 px-4 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-60"
        >
          {isSubmitting ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </main>
  );
}
