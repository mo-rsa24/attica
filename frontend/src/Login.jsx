import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { safeReturnPath } from './utils/safeReturnPath'
import { useAuth } from './AuthContext';
import AuthShell from './components/auth/AuthShell';
import { Button, Field } from './components/ui';
import { FailureNotice } from './components/ui/StateContent';

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    let ok = false
    try {
      ok = await login(username, password)
    } catch {
      setError('Could not reach Attica. Check your connection and try again.')
      setSubmitting(false)
      return
    }
    setSubmitting(false)
    if (ok) {
      navigate(safeReturnPath(location.state?.from), { replace: true })
    } else {
      setError('Invalid credentials')
    }
  }

  return (
    <AuthShell
      image="https://images.pexels.com/photos/29671943/pexels-photo-29671943.jpeg?auto=compress&cs=tinysrgb&w=1200"
      imageAlt="Event atmosphere"
      headline={<>Welcome back.<br />Your events await.</>}
      summary="Pick up right where you left off: manage your events, connect with vendors, and bring your vision to life."
      title="Log in to Attica"
      switchPrompt="Don't have an account?"
      switchLabel="Sign up"
      switchTo="/register"
      footer="By logging in, you agree to Attica's Terms of Service and Privacy Policy."
    >
      {error && <div className="mb-field"><FailureNotice message={error} /></div>}

      <form onSubmit={handleSubmit} className="space-y-field">
        <Field
          id="username"
          label="Username"
          type="text"
          autoComplete="username"
          placeholder="Enter your username"
          value={username}
          onChange={e => setUsername(e.target.value)}
        />
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
        <Button type="submit" className="w-full" state={submitting ? 'loading' : 'idle'} loadingLabel="Logging in">
          Log in
        </Button>
      </form>
    </AuthShell>
  )
}
