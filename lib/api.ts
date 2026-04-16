import type {
  Account,
  AccountType,
  ApiProblem,
  AuthResponse,
  Budget,
  Category,
  CategorySummary,
  DashboardData,
  PagedResponse,
  Transaction,
  TransactionType,
} from "@/lib/types"

const API_URL = process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:8080"
const SESSION_KEY = "fintrack.session"
export const SESSION_EVENT = "fintrack:session-changed"
const SESSION_COOKIE = "fintrack-auth"

export type StoredSession = {
  accessToken: string
  refreshToken: string
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE"
  body?: unknown
  token?: string
  retryOnAuthError?: boolean
}

export class ApiError extends Error {
  status: number
  detail?: string
  errors?: Record<string, string>

  constructor(status: number, problem?: ApiProblem) {
    super(problem?.detail || problem?.title || "Request failed")
    this.name = "ApiError"
    this.status = status
    this.detail = problem?.detail
    this.errors = problem?.errors
  }
}

function dispatchSessionEvent(session: StoredSession | null) {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent<StoredSession | null>(SESSION_EVENT, { detail: session }))
}

function syncSessionCookie(hasSession: boolean) {
  if (typeof document === "undefined") return

  if (hasSession) {
    document.cookie = `${SESSION_COOKIE}=1; Path=/; SameSite=Lax`
    return
  }

  document.cookie = `${SESSION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`
}

export function readStoredSession() {
  if (typeof window === "undefined") return null

  const raw = window.localStorage.getItem(SESSION_KEY)
  if (!raw) return null

  try {
    return JSON.parse(raw) as StoredSession
  } catch {
    window.localStorage.removeItem(SESSION_KEY)
    dispatchSessionEvent(null)
    return null
  }
}

export function persistStoredSession(auth: Pick<AuthResponse, "accessToken" | "refreshToken">) {
  if (typeof window === "undefined") {
    return {
      accessToken: auth.accessToken,
      refreshToken: auth.refreshToken,
    } satisfies StoredSession
  }

  const nextSession: StoredSession = {
    accessToken: auth.accessToken,
    refreshToken: auth.refreshToken,
  }

  window.localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession))
  syncSessionCookie(true)
  dispatchSessionEvent(nextSession)
  return nextSession
}

export function clearStoredSession() {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(SESSION_KEY)
  }

  syncSessionCookie(false)
  dispatchSessionEvent(null)
}

let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken() {
  if (refreshPromise) {
    return refreshPromise
  }

  refreshPromise = (async () => {
    const session = readStoredSession()
    if (!session?.refreshToken) {
      clearStoredSession()
      return null
    }

    try {
      const auth = await request<AuthResponse>("/api/auth/refresh", {
        method: "POST",
        body: { refreshToken: session.refreshToken },
        retryOnAuthError: false,
      })
      const nextSession = persistStoredSession(auth)
      return nextSession.accessToken
    } catch {
      clearStoredSession()
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

async function request<T>(path: string, options: RequestOptions = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  })

  if (!response.ok) {
    if (
      response.status === 401 &&
      options.token &&
      options.retryOnAuthError !== false &&
      path !== "/api/auth/refresh"
    ) {
      const refreshedToken = await refreshAccessToken()
      if (refreshedToken) {
        return request<T>(path, {
          ...options,
          token: refreshedToken,
          retryOnAuthError: false,
        })
      }
    }

    let payload: ApiProblem | undefined
    try {
      payload = (await response.json()) as ApiProblem
    } catch {
      payload = undefined
    }
    throw new ApiError(response.status, payload)
  }

  if (response.status === 204) {
    return undefined as T
  }

  const contentLength = response.headers.get("content-length")
  if (contentLength === "0") {
    return undefined as T
  }

  return (await response.json()) as T
}

export function register(payload: {
  name: string
  email: string
  password: string
}) {
  return request<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: payload,
  })
}

export function login(payload: { email: string; password: string }) {
  return request<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: payload,
  })
}

export function refreshSession(refreshToken: string) {
  return request<AuthResponse>("/api/auth/refresh", {
    method: "POST",
    body: { refreshToken },
    retryOnAuthError: false,
  })
}

export function createAccount(
  token: string,
  payload: {
    name: string
    type: AccountType
    balance: string
    currency: string
  },
) {
  return request<Account>("/api/accounts", {
    method: "POST",
    token,
    body: payload,
  })
}

export function updateAccount(
  token: string,
  accountId: string,
  payload: {
    name: string
    type: AccountType
    currency: string
  },
) {
  return request<Account>(`/api/accounts/${accountId}`, {
    method: "PUT",
    token,
    body: payload,
  })
}

export function deleteAccount(token: string, accountId: string) {
  return request<void>(`/api/accounts/${accountId}`, {
    method: "DELETE",
    token,
  })
}

export function createCategory(
  token: string,
  payload: {
    parentId: string | null
    name: string
    icon: string | null
    color: string | null
  },
) {
  return request<Category>("/api/categories", {
    method: "POST",
    token,
    body: payload,
  })
}

export function updateCategory(
  token: string,
  categoryId: string,
  payload: {
    parentId: string | null
    name: string
    icon: string | null
    color: string | null
  },
) {
  return request<Category>(`/api/categories/${categoryId}`, {
    method: "PUT",
    token,
    body: payload,
  })
}

export function deleteCategory(token: string, categoryId: string) {
  return request<void>(`/api/categories/${categoryId}`, {
    method: "DELETE",
    token,
  })
}

export function createTransaction(
  token: string,
  payload: {
    accountId: string
    categoryId: string | null
    type: TransactionType
    amount: string
    description: string | null
    date: string
  },
) {
  return request<Transaction>("/api/transactions", {
    method: "POST",
    token,
    body: payload,
  })
}

export function updateTransaction(
  token: string,
  transactionId: string,
  payload: {
    accountId: string
    categoryId: string | null
    type: TransactionType
    amount: string
    description: string | null
    date: string
  },
) {
  return request<Transaction>(`/api/transactions/${transactionId}`, {
    method: "PUT",
    token,
    body: payload,
  })
}

export function deleteTransaction(token: string, transactionId: string) {
  return request<void>(`/api/transactions/${transactionId}`, {
    method: "DELETE",
    token,
  })
}

export function createBudget(
  token: string,
  payload: {
    categoryId: string
    amount: string
    period: "MONTHLY" | "YEARLY"
    startDate: string
    endDate: string
  },
) {
  return request<Budget>("/api/budgets", {
    method: "POST",
    token,
    body: payload,
  })
}

export function updateBudget(
  token: string,
  budgetId: string,
  payload: {
    categoryId: string
    amount: string
    period: "MONTHLY" | "YEARLY"
    startDate: string
    endDate: string
  },
) {
  return request<Budget>(`/api/budgets/${budgetId}`, {
    method: "PUT",
    token,
    body: payload,
  })
}

export function deleteBudget(token: string, budgetId: string) {
  return request<void>(`/api/budgets/${budgetId}`, {
    method: "DELETE",
    token,
  })
}

export async function getDashboardData(token: string): Promise<DashboardData> {
  const today = new Date()
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  const start = monthStart.toISOString().slice(0, 10)
  const end = today.toISOString().slice(0, 10)

  const [accounts, categories, transactions, budgets, report] = await Promise.all([
    request<Account[]>("/api/accounts", { token }),
    request<Category[]>("/api/categories", { token }),
    request<PagedResponse<Transaction>>("/api/transactions?size=6", { token }),
    request<PagedResponse<Budget>>("/api/budgets?size=20", { token }),
    request<CategorySummary[]>(
      `/api/reports/expenses-by-category?start=${start}&end=${end}`,
      { token },
    ),
  ])

  return {
    accounts,
    categories,
    transactions,
    budgets,
    report,
  }
}
