"use client";
import { useState } from "react";
import type { FormState } from "@/lib/validation/form-state";

/**
 * Conta os retornos do servidor. Use como `key` do <form>: depois de cada envio o React limpa o formulário,
 * e os <select> não voltam sozinhos ao valor digitado. Remontando, todos os campos voltam com `state.values`.
 */
export function useFormRound(state: FormState, onResult?: (s: FormState) => void) {
  const [seen, setSeen] = useState(state);
  const [round, setRound] = useState(0);
  if (state !== seen) {
    setSeen(state);
    setRound((r) => r + 1);
    onResult?.(state);
  }
  return round;
}
