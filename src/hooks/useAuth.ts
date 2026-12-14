import { useEffect, useState } from "react";
import { loadCurrentUser, signIn, signOut } from "../services/opportunityRepository";
import type { CurrentUser } from "../types";

export function useAuth(onUserReady: (user: CurrentUser) => Promise<void>) {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadCurrentUser()
      .then(async (loadedUser) => {
        setCurrentUser(loadedUser);
        if (loadedUser) await onUserReady(loadedUser);
      })
      .finally(() => setIsLoading(false));
    // Roda só na montagem: onUserReady é estável o suficiente para o carregamento inicial.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(email: string, password: string) {
    await signIn(email, password);
    const loadedUser = await loadCurrentUser();
    setCurrentUser(loadedUser);
    if (loadedUser) await onUserReady(loadedUser);
  }

  function logout() {
    signOut();
    setCurrentUser(null);
  }

  return { currentUser, isLoading, login, logout };
}
