import { useState } from 'react'
import { Building2, CalendarDays, Check, Palette, Ticket, Wrench } from 'lucide-react';
import { useAuth } from './AuthContext';
import AuthShell from './components/auth/AuthShell';
import { Button, Field } from './components/ui';
import { focusRing } from './components/ui/classes';
import { FailureNotice } from './components/ui/StateContent';

const roleOptions = [
  { value: 'EVENT_ORGANIZER', label: 'Event Organizer', Icon: CalendarDays, description: 'Plan and manage events' },
  { value: 'ARTIST', label: 'Artist', Icon: Palette, description: 'Showcase your talent' },
  { value: 'SERVICE_PROVIDER', label: 'Service Provider', Icon: Wrench, description: 'Offer your services' },
  { value: 'VENUE_MANAGER', label: 'Venue Manager', Icon: Building2, description: 'List your venues' },
  { value: 'TICKET_BUYER', label: 'Ticket Buyer', Icon: Ticket, description: 'Discover events' },
];

const FIELD_NAMES = ['username', 'email', 'password', 'roles'];

// The API sends a field's errors as a list, or as a map of list positions for `roles`.
const firstMessage = (value) => {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return firstMessage(value[0]);
  if (value && typeof value === 'object') return firstMessage(Object.values(value)[0]);
  return '';
};

export default function Register() {
  const { register } = useAuth()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [roles, setRoles] = useState([])
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  const clearFieldError = (name) => setFieldErrors(previous => ({ ...previous, [name]: '' }))

  const toggleRole = (value) => {
    clearFieldError('roles')
    setRoles(previous => (
      previous.includes(value) ? previous.filter(role => role !== value) : [...previous, value]
    ))
  }

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    if (roles.length === 0) {
      setFieldErrors({ roles: 'Choose at least one way to use Attica.' })
      return
    }
    setFieldErrors({})
    setSubmitting(true)
    // On success the guest-only route in App.jsx sends the new account to onboarding.
    const result = await register(username, email, password, roles)
    setSubmitting(false)
    if (result.ok) return

    const messages = {}
    FIELD_NAMES.forEach(name => {
      const message = firstMessage(result.errors[name])
      if (message) messages[name] = message
    })
    setFieldErrors(messages)
    if (Object.keys(messages).length === 0) {
      setError(firstMessage(result.errors.form) || 'Registration failed. Please try again.')
    }
  }

  return (
    <AuthShell
      image="https://images.pexels.com/photos/2774556/pexels-photo-2774556.jpeg?auto=compress&cs=tinysrgb&w=1200"
      imageAlt="Event celebration"
      headline={<>Where every event<br />finds its perfect team.</>}
      summary="Join a marketplace of organizers, artists, vendors, and venues, all connected through Attica."
      title="Create your account"
      switchPrompt="Already have an account?"
      switchLabel="Log in"
      switchTo="/login"
      footer="By creating an account, you agree to Attica's Terms of Service and Privacy Policy."
    >
      {error && <div className="mb-field"><FailureNotice message={error} /></div>}

      <form onSubmit={handleSubmit} className="space-y-field">
        <Field
          id="username"
          label="Username"
          type="text"
          autoComplete="username"
          placeholder="Choose a username"
          value={username}
          error={fieldErrors.username || undefined}
          onChange={e => { setUsername(e.target.value); clearFieldError('username') }}
        />
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          error={fieldErrors.email || undefined}
          onChange={e => { setEmail(e.target.value); clearFieldError('email') }}
        />
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          value={password}
          error={fieldErrors.password || undefined}
          onChange={e => { setPassword(e.target.value); clearFieldError('password') }}
        />

        <fieldset aria-describedby={fieldErrors.roles ? 'roles-error' : undefined}>
          <legend className="mb-label text-label text-content-primary">I want to use Attica as a...</legend>
          <div className="grid grid-cols-1 gap-inline sm:grid-cols-2">
            {roleOptions.map((role) => {
              const { value, label, Icon, description } = role;
              const isSelected = roles.includes(value);
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggleRole(value)}
                  className={`flex min-h-control items-center gap-inline rounded-control border px-control-x py-control-y text-left transition-colors duration-state ease-standard ${focusRing} ${
                    isSelected
                      ? 'border-action-primary bg-action-primary-subtle'
                      : 'border-line-control bg-surface-card hover:bg-surface-muted'
                  }`}
                >
                  <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-content-primary" />
                  <span className="min-w-0">
                    <span className="block text-label text-content-primary">{label}</span>
                    <span className="block text-caption text-content-muted">{description}</span>
                  </span>
                  {isSelected && <Check aria-hidden="true" className="ml-auto h-5 w-5 shrink-0 text-action-primary" />}
                </button>
              );
            })}
          </div>
          {fieldErrors.roles && (
            <p id="roles-error" role="alert" className="mt-label text-caption text-status-danger-content">
              {fieldErrors.roles}
            </p>
          )}
        </fieldset>

        <Button type="submit" className="w-full" state={submitting ? 'loading' : 'idle'} loadingLabel="Creating account">
          Create account
        </Button>
      </form>
    </AuthShell>
  )
}
