import { useEffect, useState } from "react";
import { AccessNotGrantedError, loadCurrentUser, signIn, signOut } from "../services/opportunityRepository";
import type { CurrentUser } from "../types";

export function useAuth(onUserReady: (user: CurrentUser) => Promise<void>) {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Mensagem para a tela de login quando a sessão salva pertence a alguém sem perfil.
  const [startupError, setStartupError] = useState("");

  useEffect(() => {
    loadCurrentUser()
      .then(async (loadedUser) => {
        setCurrentUser(loadedUser);
        if (loadedUser) await onUserReady(loadedUser);
      })
      .catch((error: unknown) => {
        if (error instanceof AccessNotGrantedError) {
          setStartupError(error.message);
        } else {
          console.warn("Não foi possível restaurar a sessão.", error);
        }
      })
      .finally(() => setIsLoading(false));
    // Roda só na montagem: onUserReady é estável o suficiente para o carregamento inicial.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(email: string, password: string) {
    setStartupError("");
    await signIn(email, password);
    const loadedUser = await loadCurrentUser();
    setCurrentUser(loadedUser);
    if (loadedUser) await onUserReady(loadedUser);
  }

  function logout() {
    signOut();
    setCurrentUser(null);
  }

  return { currentUser, isLoading, startupError, login, logout };
}
