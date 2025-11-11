const TOKEN_KEY = "auth_token"
const OAUTH_URL = "http://localhost:8080/oauth2/authorization/google"

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function isAuthenticated(): boolean {
  return Boolean(getToken())
}

export function redirectToGoogleLogin() {
  window.location.href = OAUTH_URL
}

export function setTokenFromUrl(): void {
  try {
    const url = new URL(window.location.href)
    const token = url.searchParams.get("token")
    const isSuccessRoute = url.pathname.includes("/auth/success") || token
    if (token) {
      localStorage.setItem(TOKEN_KEY, token)
    }
    if (isSuccessRoute) {
      url.searchParams.delete("token")
      // Redirect to root without token params
      window.history.replaceState({}, "", "/")
    }
  } catch {
    // noop
  }
}

export function logout(): void {
  localStorage.removeItem(TOKEN_KEY)
  // Optionally refresh state
  window.location.reload()
}



