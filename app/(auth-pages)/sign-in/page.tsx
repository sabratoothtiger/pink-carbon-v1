import { signInAction } from "@/app/actions"
import { SubmitButton } from "@/components/submit-button"
import { FormMessage, type Message } from "@/components/form-message"
import Link from "next/link"

export default async function SignIn({ searchParams }: { searchParams: Promise<Message> }) {
  const message = await searchParams
  
  return (
    <div className="space-y-4">
      <h2 className="sr-only">Sign in</h2>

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

        <div>
          <div className="flex justify-between items-center mb-2">
            <label htmlFor="password" className="block text-sm font-medium text-slate-100">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="auth-link text-sm font-medium"
            >
              Forgot password?
            </Link>
          </div>
          <input
            type="password"
            id="password"
            name="password"
            required
            autoComplete="current-password"
            className="auth-input"
            placeholder="••••••••"
          />
        </div>

        <SubmitButton
          formAction={signInAction}
          variant="brand" size="md" className="w-full"
          pendingText="Signing in..."
        >
          Sign In
        </SubmitButton>
      </form>

      <div className="text-center">
        <p className="text-slate-200">
          Don't have an account?{" "}
          <Link
            href="/sign-up"
            className="auth-link"
          >
            Get started →
          </Link>
        </p>
      </div>
    </div>
  )
}
