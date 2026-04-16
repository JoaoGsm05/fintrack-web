export type AuthResponse = {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn?: number
}

export type AccountType = "CHECKING" | "SAVINGS" | "CREDIT" | "CASH" | "INVESTMENT"

export type TransactionType = "INCOME" | "EXPENSE"

export type BudgetPeriod = "MONTHLY" | "YEARLY"

export type ApiProblem = {
  title?: string
  detail?: string
  errors?: Record<string, string>
}

export type Account = {
  id: string
  userId: string
  name: string
  type: AccountType
  balance: string
  currency: string
  createdAt: string
  updatedAt: string
}

export type Category = {
  id: string
  userId: string
  parentId: string | null
  name: string
  icon: string | null
  color: string | null
  createdAt: string
  updatedAt: string
}

export type Transaction = {
  id: string
  userId: string
  accountId: string
  categoryId: string | null
  type: TransactionType
  amount: string
  description: string | null
  date: string
  createdAt: string
  updatedAt: string
}

export type Budget = {
  id: string
  userId: string
  categoryId: string
  categoryName: string
  amount: string
  period: BudgetPeriod
  startDate: string
  endDate: string
  spentAmount: string
  remainingAmount: string
}

export type CategorySummary = {
  categoryName: string
  totalAmount: string
  percentage: number
}

export type PagedResponse<T> = {
  content: T[]
  totalElements: number
  totalPages: number
  size: number
  number: number
  first: boolean
  last: boolean
  empty: boolean
}

export type DashboardData = {
  accounts: Account[]
  categories: Category[]
  transactions: PagedResponse<Transaction>
  budgets: PagedResponse<Budget>
  report: CategorySummary[]
}
