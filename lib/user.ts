"use client";

import { useSyncExternalStore } from "react";

export type User = { name: string }; // name en mayúsculas, máx. 10 caracteres

const KEY = "av_user";

const listeners = new Set<() => void>();

// Caché del snapshot: useSyncExternalStore exige devolver la misma referencia
// mientras el valor guardado no cambie.
let cachedRaw: string | null = null;
let cachedUser: User | null = null;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function parse(raw: string | null): User | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      value &&
      typeof value === "object" &&
      typeof (value as { name?: unknown }).name === "string"
    ) {
      return { name: (value as { name: string }).name };
    }
  } catch {}
  return null;
}

function getSnapshot(): User | null {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedUser = parse(raw);
  }
  return cachedUser;
}

function getServerSnapshot(): User | null {
  return null;
}

function notify() {
  listeners.forEach((listener) => listener());
}

function onStorage(event: StorageEvent) {
  if (event.key === null || event.key === KEY) notify();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function useUser(): User | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function signIn(user: User): void {
  const name = user.name.trim().toUpperCase().slice(0, 10);
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ name }));
  } catch {}
  notify();
}

export function signOut(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {}
  notify();
}
