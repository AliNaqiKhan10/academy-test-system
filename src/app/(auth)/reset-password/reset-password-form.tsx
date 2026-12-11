"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { updatePassword } from "../actions";

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, null);
  return (
    <form action={action} className="mt-6 space-y-4" noValidate>
      {state?.message && <Alert tone="error">{state.message}</Alert>}
      <Field
        label="New password"
        hint="At least 8 characters, with a letter and a number."
        error={state?.fieldErrors?.password}
        required
      >
        {(props) => <Input {...props} name="password" type="password" autoComplete="new-password" autoFocus required />}
      </Field>
      <Field label="Confirm new password" error={state?.fieldErrors?.confirmPassword} required>
        {(props) => <Input {...props} name="confirmPassword" type="password" autoComplete="new-password" required />}
      </Field>
      <Button type="submit" className="w-full" size="lg" loading={pending}>
        Save password
      </Button>
    </form>
  );
}
