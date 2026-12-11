"use client";

import { startTransition, type FormHTMLAttributes } from "react";

/**
 * A form that dispatches a useActionState action without React's automatic
 * form reset, so typed values survive a validation error.
 */
export function ActionForm({
  action,
  ...props
}: Omit<FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit"> & {
  action: (formData: FormData) => void;
}) {
  return (
    <form
      {...props}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => action(formData));
      }}
    />
  );
}
