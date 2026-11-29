"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { apiFetch, getToken, setToken } from "@/lib/api";
import { useRouter, usePathname } from "next/navigation";

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  occupation: string;
  currency: string;
}

interface AppContextValue {
  user: User | null;
  loading: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  unreadCount: number;
  refreshUnread: () => Promise<void>;
  refreshUser: () => Promise<void>;
  loginWithToken: (token: string, user: User) => void;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const savedTheme = localStorage.getItem("nfa_theme");
    const prefersDark =
      savedTheme === "dark" ||
      (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDarkMode(prefersDark);
    document.documentElement.classList.toggle("dark", prefersDark);
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      localStorage.setItem("nfa_theme", next ? "dark" : "light");
      document.documentElement.classList.toggle("dark", next);
      return next;
    });
  };

  const refreshUnread = useCallback(async () => {
    if (!getToken()) return;
    try {
      const res = await apiFetch<{ unread_count: number }>("/api/notifications");
      setUnreadCount(res.unread_count || 0);
    } catch {
      // ignore
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ user: User }>("/api/auth/me");
      setUser(res.user);
      refreshUnread();
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshUnread]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const publicPaths = ["/", "/welcome", "/login", "/register"];
    if (!loading && !user && !publicPaths.includes(pathname)) {
      router.replace("/login");
    }
  }, [loading, user, pathname, router]);

  const loginWithToken = (token: string, u: User) => {
    setToken(token);
    setUser(u);
    refreshUnread();
  };

  const logout = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setToken(null);
    setUser(null);
    router.push("/login");
  };

  return (
    <AppContext.Provider
      value={{
        user,
        loading,
        darkMode,
        toggleDarkMode,
        unreadCount,
        refreshUnread,
        refreshUser,
        loginWithToken,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
