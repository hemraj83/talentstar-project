import LoginPageClient from "./LoginPageClient"

/**
 * Login form is loaded client-only to avoid `useSearchParams` / env hydration mismatches.
 */
export default function LoginPage() {
  return <LoginPageClient />
}
