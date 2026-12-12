import type { Metadata } from "next";
import { Alert } from "@/components/ui/misc";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const notices: Record<string, { tone: "error" | "success" | "info"; text: string }> = {
  inactive: { tone: "error", text: "Your account is deactivated. Please contact the academy office." },
  signed_out: { tone: "success", text: "You have been signed out." },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const errorKey = first(params.error);
  const notice = errorKey ? notices[errorKey] : first(params.signed_out) ? notices.signed_out : undefined;

  return (
    <>
      <h1 className="text-3xl font-semibold text-slate-900">Welcome back</h1>
      <p className="mt-1 text-sm text-slate-500">Sign in with the email and password the academy gave you.</p>
      {notice && (
        <Alert tone={notice.tone} className="mt-6">
          {notice.text}
        </Alert>
      )}
      <LoginForm next={first(params.next) ?? ""} />
    </>
  );
}
