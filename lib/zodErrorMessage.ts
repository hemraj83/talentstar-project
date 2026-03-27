/** Zod v4 uses `issues`; v3 used `errors`. */
export function zodErrorMessage(err: { issues: readonly { message: string }[] }): string {
  return err.issues.map((i) => i.message).join("; ") || "Invalid body"
}
