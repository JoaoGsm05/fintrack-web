"use client"

import { ArrowRight, CircleAlert, RefreshCw } from "lucide-react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { useFintrackSession } from "@/hooks/use-fintrack-session"

export function AuthPage() {
  const router = useRouter()
  const {
    mode,
    setMode,
    form,
    setForm,
    session,
    isSubmitting,
    isRefreshing,
    error,
    fieldErrors,
    submit,
  } = useFintrackSession()

  useEffect(() => {
    if (session) {
      router.replace("/dashboard")
    }
  }, [router, session])

  return (
    <main className="app-shell">
      <section className="grid min-h-[calc(100svh-3rem)] gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="glass-panel flex flex-col justify-between gap-8 px-6 py-8 sm:px-8 sm:py-10">
          <div className="space-y-6">
            <span className="eyebrow">FinTrack</span>
            <div className="space-y-4">
              <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                Painel financeiro com autenticação real, sessão persistida e operações ligadas ao backend.
              </h1>
              <p className="max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                A aplicação agora separa entrada e dashboard, renova token automaticamente e mantém o estado do usuário enquanto a API estiver saudável.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <article className="metric-card">
              <span className="eyebrow">Sessão</span>
              <strong className="text-2xl font-semibold">Refresh automático</strong>
              <span className="text-sm text-muted-foreground">401 dispara renovação e repete a request original.</span>
            </article>
            <article className="metric-card">
              <span className="eyebrow">Roteamento</span>
              <strong className="text-2xl font-semibold">Login isolado</strong>
              <span className="text-sm text-muted-foreground">`/` para acesso e `/dashboard` para uso autenticado.</span>
            </article>
            <article className="metric-card">
              <span className="eyebrow">Operações</span>
              <strong className="text-2xl font-semibold">CRUD direto</strong>
              <span className="text-sm text-muted-foreground">Contas, categorias e transações disponíveis na interface.</span>
            </article>
          </div>
        </div>

        <div className="section-card mx-auto my-auto w-full max-w-md">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="eyebrow">Acesso</span>
              <h2 className="text-2xl font-semibold">
                {mode === "login" ? "Entrar no painel" : "Criar conta"}
              </h2>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMode(mode === "login" ? "register" : "login")}
            >
              {mode === "login" ? "Cadastrar" : "Fazer login"}
            </Button>
          </div>

          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              void submit()
            }}
          >
            {mode === "register" ? (
              <label className="field">
                <span className="text-sm font-medium">Nome</span>
                <input
                  className="field-input"
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Seu nome"
                />
                {fieldErrors?.name ? <span className="text-xs text-destructive">{fieldErrors.name}</span> : null}
              </label>
            ) : null}

            <label className="field">
              <span className="text-sm font-medium">Email</span>
              <input
                className="field-input"
                type="email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="voce@fintrack.com"
              />
              {fieldErrors?.email ? <span className="text-xs text-destructive">{fieldErrors.email}</span> : null}
            </label>

            <label className="field">
              <span className="text-sm font-medium">Senha</span>
              <input
                className="field-input"
                type="password"
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                placeholder="Minimo de 8 caracteres"
              />
              {fieldErrors?.password ? (
                <span className="text-xs text-destructive">{fieldErrors.password}</span>
              ) : null}
            </label>

            {error ? (
              <div className="flex items-start gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                <CircleAlert className="mt-0.5 size-4" />
                <span>{error}</span>
              </div>
            ) : null}

            <Button disabled={isSubmitting || isRefreshing} type="submit" size="lg">
              {isRefreshing ? <RefreshCw className="animate-spin" data-icon="inline-start" /> : <ArrowRight data-icon="inline-end" />}
              {isSubmitting ? "Enviando..." : mode === "login" ? "Entrar" : "Criar conta"}
            </Button>
          </form>
        </div>
      </section>
    </main>
  )
}
