import { forgotPasswordAction } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage, type Message } from "@/components/form-message";
import Link from "next/link";

export default async function ForgotPassword({ searchParams }: { searchParams: Promise<Message> }) {
  const message = await searchParams;
  
  return (
    <div className="space-y-4">
      <h2 className="sr-only">Reset your password</h2>

      <FormMessage message={message} />

      <form className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-slate-100 mb-2">
            Email Address
          </label>
          <input
            type="email"
            id="email"
            name="email"
            required
            autoComplete="email"
            className="auth-input"
            placeholder="you@example.com"
          />
        </div>

        <SubmitButton
          formAction={forgotPasswordAction}
          variant="brand" size="md" className="w-full"
          pendingText="Sending reset email..."
        >
          Send Reset Email
        </SubmitButton>
      </form>

      <div className="text-center">
        <p className="text-slate-200">
          Remember your password?{" "}
          <Link
            href="/sign-in"
            className="auth-link"
          >
            Sign in instead
          </Link>
        </p>
      </div>
    </div>
  );
}
