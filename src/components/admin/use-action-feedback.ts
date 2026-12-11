"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import type { ActionState } from "@/lib/validation/auth";

/** Show a toast for every new action result; call onSuccess after a success. */
export function useActionFeedback(state: ActionState, onSuccess?: (state: NonNullable<ActionState>) => void) {
  const last = useRef<ActionState>(null);
  const callback = useRef(onSuccess);

  useEffect(() => {
    callback.current = onSuccess;
  });

  useEffect(() => {
    if (!state || state === last.current) return;
    last.current = state;
    if (state.ok) {
      if (state.message) toast.success(state.message);
      callback.current?.(state);
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state]);
}
