export type Message =
  | { success: string }
  | { error: string }
  | { message: string };

export function FormMessage({ message }: { message: Message }) {
  // Render nothing when there is no message so it doesn't add layout spacing.
  if (!("success" in message || "error" in message || "message" in message)) return null;

  return (
    <div className="flex flex-col gap-2 w-full text-sm">
      {"success" in message && (
        <div className="bg-green-500/10 border border-green-400/40 text-green-200 px-4 py-3 rounded-lg">
          {message.success}
        </div>
      )}
      {"error" in message && (
        <div className="bg-red-500/10 border border-red-400/40 text-red-200 px-4 py-3 rounded-lg">
          {message.error}
        </div>
      )}
      {"message" in message && (
        <div className="bg-sky-500/10 border border-sky-400/40 text-sky-200 px-4 py-3 rounded-lg">
          {message.message}
        </div>
      )}
    </div>
  );
}
