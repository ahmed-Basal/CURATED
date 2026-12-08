export interface FormattedErrorBoundaryState {
  title: string;
  detail: string;
}

export function formatErrorBoundaryState(error: unknown): FormattedErrorBoundaryState {
  const title = "Something Interrupted the Atelier";

  if (error instanceof Error) {
    const msg = error.message.trim();
    return {
      title,
      detail: msg.length > 0 ? msg : "An unexpected runtime error occurred.",
    };
  }

  if (typeof error === "string") {
    const msg = error.trim();
    return {
      title,
      detail: msg.length > 0 ? msg : "An unexpected runtime error occurred.",
    };
  }

  return {
    title,
    detail: "An unexpected runtime error occurred.",
  };
}
