import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { LoginInput } from '../api/auth'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { loginSchema, validate, type FormErrors } from '../auth/validation'
import { AuthLayout } from '../components/AuthLayout'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/TextField'

export function LoginPage() {
  const { login, notice } = useAuth()
  const [values, setValues] = useState<LoginInput>({ email: '', password: '' })
  const [errors, setErrors] = useState<FormErrors<LoginInput>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const update = (field: keyof LoginInput) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const result = validate(loginSchema, values)
    if (result.errors) {
      setErrors(result.errors)
      return
    }

    setSubmitting(true)
    try {
      // On success the session changes and GuestOnly redirects away.
      await login(result.data)
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : 'Something went wrong.')
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Welcome back. Sign in to book your next event."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-500">
            Create an account
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {notice && !formError && <Alert tone="info">{notice}</Alert>}
        {formError && <Alert>{formError}</Alert>}

        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={(e) => update('email')(e.target.value)}
          error={errors.email}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          value={values.password}
          onChange={(e) => update('password')(e.target.value)}
          error={errors.password}
        />

        <Button type="submit" loading={submitting} loadingText="Signing in…" className="w-full">
          Sign in
        </Button>
      </form>
    </AuthLayout>
  )
}
