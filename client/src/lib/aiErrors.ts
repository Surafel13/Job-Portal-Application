const SAFE_MESSAGES: Record<number, string> = {
  408: "The AI service took too long to respond. Please try again.",
  429: "The AI service is receiving too many requests. Please wait a moment and try again.",
  502: "The AI service is unavailable right now. Please try again.",
  503: "The AI service is temporarily unavailable. Please try again.",
  504: "The AI service took too long to respond. Please try again.",
};

function looksSensitive(message: string): boolean {
  return (
    /AIza[0-9A-Za-z\-_]{10,}/.test(message) ||
    /[?&#](?:key|api_key|apiKey|access_token|token)=/i.test(message)
  );
}

/** Prefer the server's safe message. Never surface keys or raw upstream text. */
export function aiFailureMessage(status: number, message?: string): string {
  const cleaned = message?.trim() ?? "";
  if (cleaned && !looksSensitive(cleaned)) return cleaned;
  return (
    SAFE_MESSAGES[status] ??
    "Something went wrong while generating the description. Please try again."
  );
}
