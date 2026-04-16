"use client"

import type { ReactNode } from "react"
import {
  CircleAlert,
  CreditCard,
  Landmark,
  LogOut,
  Pencil,
  PiggyBank,
  Plus,
  RefreshCw,
  Tags,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { useFintrackSession } from "@/hooks/use-fintrack-session"
import {
  ApiError,
  createAccount,
  createBudget,
  createCategory,
  createTransaction,
  deleteAccount,
  deleteBudget,
  deleteCategory,
  deleteTransaction,
  updateAccount,
  updateBudget,
  updateCategory,
  updateTransaction,
} from "@/lib/api"
import { formatCurrency, formatDate } from "@/lib/format"
import type { Account, AccountType, Budget, BudgetPeriod, Category, Transaction, TransactionType } from "@/lib/types"

const ACCOUNT_TYPES: AccountType[] = ["CHECKING", "SAVINGS", "CREDIT", "CASH", "INVESTMENT"]
const TRANSACTION_TYPES: TransactionType[] = ["INCOME", "EXPENSE"]

const BUDGET_PERIODS: BudgetPeriod[] = ["MONTHLY", "YEARLY"]

type AccountFormState = {
  name: string
  type: AccountType
  balance: string
  currency: string
}

type CategoryFormState = {
  parentId: string
  name: string
  icon: string
  color: string
}

type TransactionFormState = {
  accountId: string
  categoryId: string
  type: TransactionType
  amount: string
  description: string
  date: string
}

const initialAccountForm: AccountFormState = {
  name: "",
  type: "CHECKING",
  balance: "0.00",
  currency: "BRL",
}

const initialCategoryForm: CategoryFormState = {
  parentId: "",
  name: "",
  icon: "",
  color: "#22C55E",
}

const initialTransactionForm: TransactionFormState = {
  accountId: "",
  categoryId: "",
  type: "EXPENSE",
  amount: "",
  description: "",
  date: new Date().toISOString().slice(0, 10),
}

type BudgetFormState = {
  categoryId: string
  amount: string
  period: BudgetPeriod
  startDate: string
  endDate: string
}

function toInputDate(value: Date) {
  return value.toISOString().slice(0, 10)
}

function getBudgetDateRange(period: BudgetPeriod, referenceDate = new Date()) {
  if (period === "YEARLY") {
    return {
      startDate: toInputDate(new Date(referenceDate.getFullYear(), 0, 1)),
      endDate: toInputDate(new Date(referenceDate.getFullYear(), 11, 31)),
    }
  }

  return {
    startDate: toInputDate(new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1)),
    endDate: toInputDate(new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 0)),
  }
}

const initialBudgetForm: BudgetFormState = {
  categoryId: "",
  amount: "",
  period: "MONTHLY",
  ...getBudgetDateRange("MONTHLY"),
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0)
}

function normalizeMutationError(error: unknown) {
  if (error instanceof ApiError) {
    return error.detail || error.message
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message)
  }

  return "Nao foi possivel concluir a operacao."
}

function CrudSection({
  title,
  eyebrow,
  icon,
  children,
}: {
  title: string
  eyebrow: string
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <section className="section-card">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl border border-border bg-background/80 p-3 text-primary">{icon}</div>
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h2 className="text-xl font-semibold">{title}</h2>
        </div>
      </div>
      {children}
    </section>
  )
}

export function DashboardPage() {
  const router = useRouter()
  const {
    session,
    dashboard,
    isBooting,
    isRefreshing,
    error,
    clearSession,
    refreshDashboard,
  } = useFintrackSession()

  const [mutationError, setMutationError] = useState<string | null>(null)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [accountForm, setAccountForm] = useState(initialAccountForm)
  const [categoryForm, setCategoryForm] = useState(initialCategoryForm)
  const [transactionForm, setTransactionForm] = useState(initialTransactionForm)
  const [budgetForm, setBudgetForm] = useState(initialBudgetForm)
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null)
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null)
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null)
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null)

  useEffect(() => {
    if (!session && !isBooting) {
      router.replace("/")
    }
  }, [isBooting, router, session])

  useEffect(() => {
    if (!dashboard?.accounts.length) return

    setTransactionForm((current) =>
      current.accountId ? current : { ...current, accountId: dashboard.accounts[0].id },
    )
  }, [dashboard?.accounts])

  const accountOptions = dashboard?.accounts ?? []
  const categoryOptions = dashboard?.categories ?? []
  const transactionPreview = dashboard?.transactions.content ?? []
  const reportPreview = dashboard?.report.slice(0, 4) ?? []
  const budgetPreview = dashboard?.budgets.content ?? []

  useEffect(() => {
    if (!categoryOptions.length || editingBudgetId || budgetForm.categoryId) return

    setBudgetForm((current) =>
      current.categoryId ? current : { ...current, categoryId: categoryOptions[0].id },
    )
  }, [budgetForm.categoryId, categoryOptions, editingBudgetId])

  const accountBalance = sum(accountOptions.map((account) => Number(account.balance)))
  const reportTotal = sum((dashboard?.report ?? []).map((item) => Number(item.totalAmount)))
  const budgetsAtRisk = budgetPreview.filter((budget) => Number(budget.remainingAmount) <= 0).length

  const transactionView = useMemo(
    () =>
      transactionPreview.map((transaction) => ({
        ...transaction,
        accountName: accountOptions.find((account) => account.id === transaction.accountId)?.name ?? "Conta removida",
        categoryName:
          categoryOptions.find((category) => category.id === transaction.categoryId)?.name ?? "Sem categoria",
      })),
    [accountOptions, categoryOptions, transactionPreview],
  )

  async function runMutation(actionKey: string, operation: () => Promise<void>) {
    setBusyAction(actionKey)
    setMutationError(null)

    try {
      await operation()
      await refreshDashboard()
    } catch (cause) {
      setMutationError(normalizeMutationError(cause))
    } finally {
      setBusyAction(null)
    }
  }

  async function handleAccountSubmit() {
    if (!session) return

    const payload = {
      name: accountForm.name.trim(),
      type: accountForm.type,
      balance: accountForm.balance.trim() || "0.00",
      currency: accountForm.currency.trim().toUpperCase(),
    }

    await runMutation(editingAccountId ? "account-update" : "account-create", async () => {
      if (editingAccountId) {
        await updateAccount(session.accessToken, editingAccountId, {
          name: payload.name,
          type: payload.type,
          currency: payload.currency,
        })
      } else {
        await createAccount(session.accessToken, payload)
      }

      setEditingAccountId(null)
      setAccountForm(initialAccountForm)
    })
  }

  async function handleCategorySubmit() {
    if (!session) return

    const payload = {
      parentId: categoryForm.parentId || null,
      name: categoryForm.name.trim(),
      icon: categoryForm.icon.trim() || null,
      color: categoryForm.color.trim() || null,
    }

    await runMutation(editingCategoryId ? "category-update" : "category-create", async () => {
      if (editingCategoryId) {
        await updateCategory(session.accessToken, editingCategoryId, payload)
      } else {
        await createCategory(session.accessToken, payload)
      }

      setEditingCategoryId(null)
      setCategoryForm(initialCategoryForm)
    })
  }

  async function handleTransactionSubmit() {
    if (!session) return

    const payload = {
      accountId: transactionForm.accountId,
      categoryId: transactionForm.categoryId || null,
      type: transactionForm.type,
      amount: transactionForm.amount.trim(),
      description: transactionForm.description.trim() || null,
      date: transactionForm.date,
    }

    await runMutation(editingTransactionId ? "transaction-update" : "transaction-create", async () => {
      if (editingTransactionId) {
        await updateTransaction(session.accessToken, editingTransactionId, payload)
      } else {
        await createTransaction(session.accessToken, payload)
      }

      setEditingTransactionId(null)
      setTransactionForm((current) => ({
        ...initialTransactionForm,
        accountId: current.accountId || accountOptions[0]?.id || "",
      }))
    })
  }

  function startAccountEdit(account: Account) {
    setEditingAccountId(account.id)
    setAccountForm({
      name: account.name,
      type: account.type,
      balance: account.balance,
      currency: account.currency,
    })
  }

  function startCategoryEdit(category: Category) {
    setEditingCategoryId(category.id)
    setCategoryForm({
      parentId: category.parentId ?? "",
      name: category.name,
      icon: category.icon ?? "",
      color: category.color ?? "#22C55E",
    })
  }

  function startTransactionEdit(transaction: Transaction) {
    setEditingTransactionId(transaction.id)
    setTransactionForm({
      accountId: transaction.accountId,
      categoryId: transaction.categoryId ?? "",
      type: transaction.type,
      amount: transaction.amount,
      description: transaction.description ?? "",
      date: transaction.date,
    })
  }

  async function handleBudgetSubmit() {
    if (!session) return

    const amount = budgetForm.amount.trim()

    if (!budgetForm.categoryId) {
      setMutationError("Selecione uma categoria para o orcamento.")
      return
    }

    if (!amount) {
      setMutationError("Informe o valor limite do orcamento.")
      return
    }

    if (budgetForm.endDate < budgetForm.startDate) {
      setMutationError("A data final do orcamento precisa ser maior ou igual a data inicial.")
      return
    }

    const payload = {
      categoryId: budgetForm.categoryId,
      amount,
      period: budgetForm.period,
      startDate: budgetForm.startDate,
      endDate: budgetForm.endDate,
    }

    await runMutation(editingBudgetId ? "budget-update" : "budget-create", async () => {
      if (editingBudgetId) {
        await updateBudget(session.accessToken, editingBudgetId, payload)
      } else {
        await createBudget(session.accessToken, payload)
      }

      setEditingBudgetId(null)
      setBudgetForm({
        ...initialBudgetForm,
        categoryId: categoryOptions[0]?.id ?? "",
      })
    })
  }

  function startBudgetEdit(budget: Budget) {
    setEditingBudgetId(budget.id)
    setBudgetForm({
      categoryId: budget.categoryId,
      amount: budget.amount,
      period: budget.period as BudgetPeriod,
      startDate: budget.startDate,
      endDate: budget.endDate,
    })
  }

  if (!session && isBooting) {
    return (
      <main className="app-shell">
        <section className="section-card">
          <p className="text-sm text-muted-foreground">Carregando sessão...</p>
        </section>
      </main>
    )
  }

  if (!session) {
    return null
  }

  return (
    <main className="app-shell">
      <section className="glass-panel grid gap-6 px-6 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <span className="eyebrow">Dashboard</span>
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              Operação diária centralizada no frontend, sem depender do Swagger para cadastrar dados.
            </h1>
            <p className="max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              O painel agora consome autenticação, leitura e mutações dos principais recursos com refresh automático de sessão.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled={isRefreshing} onClick={() => void refreshDashboard()}>
              <RefreshCw data-icon="inline-start" className={isRefreshing ? "animate-spin" : undefined} />
              Atualizar
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearSession()
                router.replace("/")
              }}
            >
              <LogOut data-icon="inline-start" />
              Sair
            </Button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <article className="metric-card">
            <span className="eyebrow">Saldo visível</span>
            <strong className="text-2xl font-semibold">{formatCurrency(accountBalance)}</strong>
            <span className="text-sm text-muted-foreground">Soma das contas retornadas pela API.</span>
          </article>
          <article className="metric-card">
            <span className="eyebrow">Despesas do mês</span>
            <strong className="text-2xl font-semibold">{formatCurrency(reportTotal)}</strong>
            <span className="text-sm text-muted-foreground">Resumo de categorias do período atual.</span>
          </article>
          <article className="metric-card">
            <span className="eyebrow">Orçamentos em risco</span>
            <strong className="text-2xl font-semibold">{budgetsAtRisk}</strong>
            <span className="text-sm text-muted-foreground">Budgets com saldo restante zerado ou negativo.</span>
          </article>
          <article className="metric-card">
            <span className="eyebrow">Token ativo</span>
            <strong className="line-clamp-3 break-all font-mono text-sm font-medium">{session.accessToken}</strong>
            <span className="text-sm text-muted-foreground">Renovado automaticamente quando a API retorna 401.</span>
          </article>
        </div>

        {error || mutationError ? (
          <div className="flex items-start gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <CircleAlert className="mt-0.5 size-4" />
            <span>{mutationError || error}</span>
          </div>
        ) : null}
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <CrudSection eyebrow="Contas" title="Criar e editar contas" icon={<Wallet className="size-5" />}>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              void handleAccountSubmit()
            }}
          >
            <label className="field">
              <span className="text-sm font-medium">Nome</span>
              <input
                className="field-input"
                value={accountForm.name}
                onChange={(event) => setAccountForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Conta principal"
              />
            </label>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="field">
                <span className="text-sm font-medium">Tipo</span>
                <select
                  className="field-input"
                  value={accountForm.type}
                  onChange={(event) =>
                    setAccountForm((current) => ({ ...current, type: event.target.value as AccountType }))
                  }
                >
                  {ACCOUNT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="text-sm font-medium">Saldo inicial</span>
                <input
                  className="field-input"
                  value={accountForm.balance}
                  onChange={(event) => setAccountForm((current) => ({ ...current, balance: event.target.value }))}
                  placeholder="0.00"
                />
              </label>
              <label className="field">
                <span className="text-sm font-medium">Moeda</span>
                <input
                  className="field-input"
                  value={accountForm.currency}
                  onChange={(event) => setAccountForm((current) => ({ ...current, currency: event.target.value }))}
                  placeholder="BRL"
                  maxLength={3}
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busyAction?.startsWith("account")}>
                {editingAccountId ? <Pencil data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
                {editingAccountId ? "Salvar conta" : "Criar conta"}
              </Button>
              {editingAccountId ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingAccountId(null)
                    setAccountForm(initialAccountForm)
                  }}
                >
                  Cancelar edição
                </Button>
              ) : null}
            </div>
          </form>

          <div className="grid gap-3">
            {accountOptions.map((account) => (
              <article key={account.id} className="rounded-2xl border border-border bg-background/80 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <strong>{account.name}</strong>
                    <p className="text-sm text-muted-foreground">{account.type} • {account.currency}</p>
                    <p className="text-sm font-medium">{formatCurrency(account.balance)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => startAccountEdit(account)}>
                      <Pencil data-icon="inline-start" />
                      Editar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busyAction === `account-delete-${account.id}`}
                      onClick={() =>
                        void runMutation(`account-delete-${account.id}`, async () => {
                          await deleteAccount(session.accessToken, account.id)
                        })
                      }
                    >
                      <Trash2 data-icon="inline-start" />
                      Excluir
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </CrudSection>

        <CrudSection eyebrow="Categorias" title="Organizar categorias" icon={<Tags className="size-5" />}>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              void handleCategorySubmit()
            }}
          >
            <label className="field">
              <span className="text-sm font-medium">Nome</span>
              <input
                className="field-input"
                value={categoryForm.name}
                onChange={(event) => setCategoryForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Moradia"
              />
            </label>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="field">
                <span className="text-sm font-medium">Categoria pai</span>
                <select
                  className="field-input"
                  value={categoryForm.parentId}
                  onChange={(event) => setCategoryForm((current) => ({ ...current, parentId: event.target.value }))}
                >
                  <option value="">Raiz</option>
                  {categoryOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="text-sm font-medium">Ícone</span>
                <input
                  className="field-input"
                  value={categoryForm.icon}
                  onChange={(event) => setCategoryForm((current) => ({ ...current, icon: event.target.value }))}
                  placeholder="home"
                />
              </label>
              <label className="field">
                <span className="text-sm font-medium">Cor</span>
                <input
                  className="field-input"
                  value={categoryForm.color}
                  onChange={(event) => setCategoryForm((current) => ({ ...current, color: event.target.value }))}
                  placeholder="#22C55E"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busyAction?.startsWith("category")}>
                {editingCategoryId ? <Pencil data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
                {editingCategoryId ? "Salvar categoria" : "Criar categoria"}
              </Button>
              {editingCategoryId ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingCategoryId(null)
                    setCategoryForm(initialCategoryForm)
                  }}
                >
                  Cancelar edição
                </Button>
              ) : null}
            </div>
          </form>

          <div className="grid gap-3">
            {categoryOptions.map((category) => (
              <article key={category.id} className="rounded-2xl border border-border bg-background/80 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <strong>{category.name}</strong>
                      {category.color ? (
                        <span className="size-3 rounded-full border border-border" style={{ backgroundColor: category.color }} />
                      ) : null}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {category.icon || "Sem ícone"} • {category.parentId ? "Subcategoria" : "Categoria raiz"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => startCategoryEdit(category)}>
                      <Pencil data-icon="inline-start" />
                      Editar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busyAction === `category-delete-${category.id}`}
                      onClick={() =>
                        void runMutation(`category-delete-${category.id}`, async () => {
                          await deleteCategory(session.accessToken, category.id)
                        })
                      }
                    >
                      <Trash2 data-icon="inline-start" />
                      Excluir
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </CrudSection>

        <CrudSection eyebrow="Transações" title="Lançar movimentações" icon={<Landmark className="size-5" />}>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              void handleTransactionSubmit()
            }}
          >
            <div className="grid gap-3 md:grid-cols-2">
              <label className="field">
                <span className="text-sm font-medium">Conta</span>
                <select
                  className="field-input"
                  value={transactionForm.accountId}
                  onChange={(event) =>
                    setTransactionForm((current) => ({ ...current, accountId: event.target.value }))
                  }
                >
                  <option value="">Selecione</option>
                  {accountOptions.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="text-sm font-medium">Categoria</span>
                <select
                  className="field-input"
                  value={transactionForm.categoryId}
                  onChange={(event) =>
                    setTransactionForm((current) => ({ ...current, categoryId: event.target.value }))
                  }
                >
                  <option value="">Sem categoria</option>
                  {categoryOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="field">
                <span className="text-sm font-medium">Tipo</span>
                <select
                  className="field-input"
                  value={transactionForm.type}
                  onChange={(event) =>
                    setTransactionForm((current) => ({
                      ...current,
                      type: event.target.value as TransactionType,
                    }))
                  }
                >
                  {TRANSACTION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="text-sm font-medium">Valor</span>
                <input
                  className="field-input"
                  value={transactionForm.amount}
                  onChange={(event) => setTransactionForm((current) => ({ ...current, amount: event.target.value }))}
                  placeholder="125.90"
                />
              </label>
              <label className="field">
                <span className="text-sm font-medium">Data</span>
                <input
                  className="field-input"
                  type="date"
                  value={transactionForm.date}
                  onChange={(event) => setTransactionForm((current) => ({ ...current, date: event.target.value }))}
                />
              </label>
            </div>
            <label className="field">
              <span className="text-sm font-medium">Descrição</span>
              <input
                className="field-input"
                value={transactionForm.description}
                onChange={(event) =>
                  setTransactionForm((current) => ({ ...current, description: event.target.value }))
                }
                placeholder="Mercado do mês"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busyAction?.startsWith("transaction") || !accountOptions.length}>
                {editingTransactionId ? <Pencil data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
                {editingTransactionId ? "Salvar transação" : "Criar transação"}
              </Button>
              {editingTransactionId ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingTransactionId(null)
                    setTransactionForm((current) => ({
                      ...initialTransactionForm,
                      accountId: current.accountId || accountOptions[0]?.id || "",
                    }))
                  }}
                >
                  Cancelar edição
                </Button>
              ) : null}
            </div>
          </form>

          <div className="grid gap-3">
            {transactionView.map((transaction) => (
              <article key={transaction.id} className="rounded-2xl border border-border bg-background/80 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {transaction.type === "INCOME" ? (
                        <TrendingUp className="size-4 text-primary" />
                      ) : (
                        <TrendingDown className="size-4 text-destructive" />
                      )}
                      <strong>{transaction.description || "Sem descrição"}</strong>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {transaction.accountName} • {transaction.categoryName}
                    </p>
                    <p className="text-sm text-muted-foreground">{formatDate(transaction.date)}</p>
                    <p className="text-sm font-medium">{formatCurrency(transaction.amount)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => startTransactionEdit(transaction)}>
                      <Pencil data-icon="inline-start" />
                      Editar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busyAction === `transaction-delete-${transaction.id}`}
                      onClick={() =>
                        void runMutation(`transaction-delete-${transaction.id}`, async () => {
                          await deleteTransaction(session.accessToken, transaction.id)
                        })
                      }
                    >
                      <Trash2 data-icon="inline-start" />
                      Excluir
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </CrudSection>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <section className="section-card">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-border bg-background/80 p-3 text-primary">
              <CreditCard className="size-5" />
            </div>
            <div>
              <span className="eyebrow">Relatório</span>
              <h2 className="text-xl font-semibold">Despesas por categoria</h2>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            {reportPreview.length ? (
              reportPreview.map((item) => (
                <article key={item.categoryName} className="rounded-2xl border border-border bg-background/80 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <strong>{item.categoryName}</strong>
                    <span className="text-sm text-muted-foreground">{item.percentage.toFixed(1)}%</span>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.min(Math.max(item.percentage, 4), 100)}%` }}
                    />
                  </div>
                  <span className="mt-3 block text-sm text-muted-foreground">
                    {formatCurrency(item.totalAmount)}
                  </span>
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-background/70 p-6 text-sm text-muted-foreground">
                O relatório mensal aparece aqui assim que houver despesas categorizadas.
              </div>
            )}
          </div>
        </section>

        <CrudSection eyebrow="Orçamentos" title="Criar e acompanhar budgets" icon={<PiggyBank className="size-5" />}>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              void handleBudgetSubmit()
            }}
          >
            <label className="field">
              <span className="text-sm font-medium">Categoria</span>
              <select
                className="field-input"
                value={budgetForm.categoryId}
                onChange={(event) => setBudgetForm((current) => ({ ...current, categoryId: event.target.value }))}
              >
                <option value="">Selecione uma categoria</option>
                {categoryOptions.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="field">
                <span className="text-sm font-medium">Valor limite</span>
                <input
                  className="field-input"
                  value={budgetForm.amount}
                  onChange={(event) => setBudgetForm((current) => ({ ...current, amount: event.target.value }))}
                  placeholder="500.00"
                />
              </label>
              <label className="field">
                <span className="text-sm font-medium">Período</span>
                <select
                  className="field-input"
                  value={budgetForm.period}
                  onChange={(event) => {
                    const period = event.target.value as BudgetPeriod
                    setBudgetForm((current) => ({
                      ...current,
                      period,
                      ...getBudgetDateRange(
                        period,
                        current.startDate ? new Date(`${current.startDate}T00:00:00`) : new Date(),
                      ),
                    }))
                  }}
                >
                  {BUDGET_PERIODS.map((period) => (
                    <option key={period} value={period}>
                      {period === "MONTHLY" ? "Mensal" : "Anual"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="field">
                <span className="text-sm font-medium">Data início</span>
                <input
                  type="date"
                  className="field-input"
                  value={budgetForm.startDate}
                  onChange={(event) => setBudgetForm((current) => ({ ...current, startDate: event.target.value }))}
                />
              </label>
              <label className="field">
                <span className="text-sm font-medium">Data fim</span>
                <input
                  type="date"
                  className="field-input"
                  value={budgetForm.endDate}
                  onChange={(event) => setBudgetForm((current) => ({ ...current, endDate: event.target.value }))}
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busyAction?.startsWith("budget")}>
                {editingBudgetId ? <Pencil data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
                {editingBudgetId ? "Salvar orçamento" : "Criar orçamento"}
              </Button>
              {editingBudgetId ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingBudgetId(null)
                    setBudgetForm({
                      ...initialBudgetForm,
                      categoryId: categoryOptions[0]?.id ?? "",
                    })
                  }}
                >
                  Cancelar edição
                </Button>
              ) : null}
            </div>
          </form>

          <div className="flex flex-col gap-3">
            {budgetPreview.length ? (
              budgetPreview.map((budget) => {
                const amount = Number(budget.amount)
                const spent = Number(budget.spentAmount)
                const progress = amount > 0 ? Math.min((spent / amount) * 100, 100) : 0
                const atRisk = Number(budget.remainingAmount) <= 0

                return (
                  <article key={budget.id} className="rounded-2xl border border-border bg-background/80 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <strong>{budget.categoryName}</strong>
                        <p className="text-sm text-muted-foreground">
                          {budget.period === "MONTHLY" ? "Mensal" : "Anual"} • limite {formatCurrency(budget.amount)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {formatDate(budget.startDate)} até {formatDate(budget.endDate)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => startBudgetEdit(budget)}>
                          <Pencil data-icon="inline-start" />
                          Editar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={busyAction === `budget-delete-${budget.id}`}
                          onClick={() =>
                            void runMutation(`budget-delete-${budget.id}`, async () => {
                              await deleteBudget(session.accessToken, budget.id)
                            })
                          }
                        >
                          <Trash2 data-icon="inline-start" />
                          Excluir
                        </Button>
                      </div>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${atRisk ? "bg-destructive" : "bg-primary"}`}
                        style={{ width: `${progress === 0 ? 0 : Math.max(progress, 4)}%` }}
                      />
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                      <span className="text-muted-foreground">{formatCurrency(budget.spentAmount)} gastos</span>
                      <strong className={atRisk ? "text-destructive" : undefined}>
                        {formatCurrency(budget.remainingAmount)} restantes
                      </strong>
                    </div>
                  </article>
                )
              })
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-background/70 p-6 text-sm text-muted-foreground">
                Nenhum orçamento criado ainda. Use o formulário acima para adicionar.
              </div>
            )}
          </div>
        </CrudSection>
      </section>
    </main>
  )
}
