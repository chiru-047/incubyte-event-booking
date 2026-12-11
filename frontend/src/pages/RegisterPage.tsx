import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { registerSchema, validate, type FormErrors } from '../auth/validation'
import { AuthLayout } from '../components/AuthLayout'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/TextField'

interface RegisterValues {
  name: string
  email: string
  password: string
  confirmPassword: string
}

const FIELDS: Array<keyof RegisterValues> = ['name', 'email', 'password', 'confirmPassword']

export function RegisterPage() {
  const { register } = useAuth()
  const [values, setValues] = useState<RegisterValues>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState<FormErrors<RegisterValues>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const update = (field: keyof RegisterValues) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const result = validate(registerSchema, values)
    const nextErrors: FormErrors<RegisterValues> = { ...result.errors }
    if (values.confirmPassword !== values.password) {
      nextErrors.confirmPassword = 'Passwords do not match'
    }
    if (!result.data || Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setSubmitting(true)
    try {
      // confirmPassword is not sent; the backend only needs the password.
      await register(result.data)
    } catch (error) {
      if (error instanceof ApiError) {
        const serverErrors = Object.fromEntries(
          Object.entries(error.fieldErrors).filter(([field]) =>
            FIELDS.includes(field as keyof RegisterValues),
          ),
        )
        if (Object.keys(serverErrors).length > 0) setErrors(serverErrors)
        else setFormError(error.message)
      } else {
        setFormError('Something went wrong.')
      }
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Book tickets to concerts, conferences, sports and theatre."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-500">
            Sign in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {formError && <Alert>{formError}</Alert>}

        <TextField
          label="Name"
          autoComplete="name"
          value={values.name}
          onChange={(e) => update('name')(e.target.value)}
          error={errors.name}
        />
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
          autoComplete="new-password"
          hint="At least 8 characters."
          value={values.password}
          onChange={(e) => update('password')(e.target.value)}
          error={errors.password}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={(e) => update('confirmPassword')(e.target.value)}
          error={errors.confirmPassword}
        />

        <Button
          type="submit"
          loading={submitting}
          loadingText="Creating account…"
          className="w-full"
        >
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
