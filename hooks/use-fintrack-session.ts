"use client"

import { useEffect, useState } from "react"

import {
  clearStoredSession,
  getDashboardData,
  login,
  persistStoredSession,
  readStoredSession,
  register,
  SESSION_EVENT,
  type StoredSession,
} from "@/lib/api"
import type { ApiProblem, DashboardData } from "@/lib/types"

type AuthMode = "login" | "register"

type FormState = {
  name: string
  email: string
  password: string
}

const initialForm: FormState = {
  name: "",
  email: "",
  password: "",
}

function normalizeError(error: unknown) {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = String(error.message)
    const details = "errors" in error ? (error.errors as ApiProblem["errors"]) : undefined
    return { message, details }
  }

  return { message: "Nao foi possivel completar a operacao.", details: undefined }
}

export function useFintrackSession() {
  const [mode, setMode] = useState<AuthMode>("login")
  const [form, setForm] = useState<FormState>(initialForm)
  const [session, setSession] = useState<StoredSession | null>(null)
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [isBooting, setIsBooting] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string> | undefined>()

  useEffect(() => {
    const stored = readStoredSession()
    if (!stored) {
      setIsBooting(false)
      return
    }

    setSession(stored)
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return

    const handleSessionChange = (event: Event) => {
      const nextSession = (event as CustomEvent<StoredSession | null>).detail
      setSession((current) => {
        if (
          current?.accessToken === nextSession?.accessToken &&
          current?.refreshToken === nextSession?.refreshToken
        ) {
          return current
        }

        return nextSession
      })
    }

    window.addEventListener(SESSION_EVENT, handleSessionChange)
    return () => {
      window.removeEventListener(SESSION_EVENT, handleSessionChange)
    }
  }, [])

  useEffect(() => {
    if (!session) {
      setDashboard(null)
      setIsBooting(false)
      return
    }

    let active = true
    setIsRefreshing(true)
    setError(null)

    getDashboardData(session.accessToken)
      .then((data) => {
        if (!active) return
        setDashboard(data)
      })
      .catch((cause) => {
        if (!active) return
        const normalized = normalizeError(cause)
        setError(normalized.message)
      })
      .finally(() => {
        if (!active) return
        setIsRefreshing(false)
        setIsBooting(false)
      })

    return () => {
      active = false
    }
  }, [session])

  function clearSession() {
    clearStoredSession()
    setSession(null)
    setDashboard(null)
  }

  async function submit() {
    setIsSubmitting(true)
    setError(null)
    setFieldErrors(undefined)

    try {
      const auth =
        mode === "register"
          ? await register({
              name: form.name.trim(),
              email: form.email.trim(),
              password: form.password,
            })
          : await login({
              email: form.email.trim(),
              password: form.password,
            })

      persistStoredSession(auth)
      setForm(initialForm)
    } catch (cause) {
      const normalized = normalizeError(cause)
      setError(normalized.message)
      setFieldErrors(normalized.details)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function refreshDashboard() {
    if (!session) return
    setIsRefreshing(true)
    setError(null)

    try {
      const data = await getDashboardData(session.accessToken)
      setDashboard(data)
    } catch (cause) {
      const normalized = normalizeError(cause)
      setError(normalized.message)
    } finally {
      setIsRefreshing(false)
    }
  }

  return {
    mode,
    setMode,
    form,
    setForm,
    session,
    dashboard,
    isBooting,
    isSubmitting,
    isRefreshing,
    error,
    fieldErrors,
    submit,
    clearSession,
    refreshDashboard,
  }
}
