import { resetPasswordAction } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage, type Message } from "@/components/form-message";

const inputClass = "auth-input";

export default async function ResetPassword({ searchParams }: { searchParams: Promise<Message> }) {
  const message = await searchParams;

  return (
    <div className="space-y-4">
      <h2 className="sr-only">Reset password</h2>

      <FormMessage message={message} />

      <form className="space-y-4">
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-slate-100 mb-2">
            New password
          </label>
          <input
            type="password"
            id="password"
            name="password"
            required
            autoComplete="new-password"
            className={inputClass}
            placeholder="New password"
          />
        </div>

        <div>
          <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-100 mb-2">
            Confirm password
          </label>
          <input
            type="password"
            id="confirmPassword"
            name="confirmPassword"
            required
            autoComplete="new-password"
            className={inputClass}
            placeholder="Confirm password"
          />
        </div>

        <SubmitButton
          formAction={resetPasswordAction}
          variant="brand" size="md" className="w-full"
          pendingText="Resetting..."
        >
          Reset password
        </SubmitButton>
      </form>
    </div>
  );
}
