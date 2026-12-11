"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { requestPasswordReset } from "../actions";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);

  if (state?.ok) {
    return (
      <Alert tone="success" className="mt-6">
        {state.message}
      </Alert>
    );
  }

  return (
    <form action={action} className="mt-6 space-y-4" noValidate>
      {state?.message && <Alert tone="error">{state.message}</Alert>}
      <Field label="Email" error={state?.fieldErrors?.email} required>
        {(props) => <Input {...props} name="email" type="email" autoComplete="email" autoFocus required />}
      </Field>
      <Button type="submit" className="w-full" size="lg" loading={pending}>
        Send reset link
      </Button>
    </form>
  );
}
