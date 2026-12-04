"use client";
import { useEffect } from "react";
import { toast } from "sonner";
import type { FormState } from "@/lib/validation/form-state";
import { Alert } from "@/components/ui/alert";

/** Mostra erro inline e confirmação em toast após cada envio. */
export function FormFeedback({ state }: { state: FormState }) {
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);
  return state.error ? <Alert type="error">{state.error}</Alert> : null;
}
