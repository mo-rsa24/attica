import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import { useAuth } from './AuthContext';
import { Button, Card, Field } from './components/ui';
import { focusRing } from './components/ui/classes';
import { FailureNotice } from './components/ui/StateContent';
import useAxios from './utils/useAxios';

const STEPS = {
    ARTIST: ['Basics', 'Bio & Genres', 'Availability', 'Done'],
    SERVICE_PROVIDER: ['Basics', 'Your Service', 'Pricing', 'Done'],
    VENUE_MANAGER: ['Basics', 'Venue Details', 'Capacity', 'Done'],
    EVENT_ORGANIZER: ['Basics', 'Done'],
    DEFAULT: ['Basics', 'Done'],
};

function ProgressBar({ current, total }) {
    return (
        <div
            role="progressbar"
            aria-label="Onboarding progress"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={current + 1}
            className="mb-section h-1.5 w-full rounded-pill bg-surface-muted"
        >
            <div
                className="h-1.5 rounded-pill bg-action-primary transition-[width] duration-transition ease-standard"
                style={{ width: `${((current + 1) / total) * 100}%` }}
            />
        </div>
    );
}

function StepHeading({ title, summary }) {
    return (
        <div>
            <h1 className="text-section-title text-content-primary">{title}</h1>
            {summary && <p className="mt-label text-body text-content-muted">{summary}</p>}
        </div>
    );
}

function BasicsStep({ form, setForm }) {
    return (
        <div className="space-y-field">
            <StepHeading
                title="Welcome! Let's set up your profile"
                summary="A complete profile helps others find and connect with you."
            />
            <Field
                label="First name"
                type="text"
                autoComplete="given-name"
                value={form.first_name}
                onChange={e => setForm(p => ({ ...p, first_name: e.target.value }))}
                placeholder="Your first name"
            />
            <Field
                label="Last name"
                type="text"
                autoComplete="family-name"
                value={form.last_name}
                onChange={e => setForm(p => ({ ...p, last_name: e.target.value }))}
                placeholder="Your last name"
            />
            <Field
                label="Profile photo"
                type="file"
                accept="image/*"
                onChange={e => setForm(p => ({ ...p, profile_picture: e.target.files?.[0] || null }))}
            />
        </div>
    );
}

function ArtistBioStep({ form, setForm }) {
    return (
        <div className="space-y-field">
            <StepHeading title="Tell us about your artistry" />
            <Field
                as="textarea"
                label="Bio"
                rows={4}
                value={form.bio}
                onChange={e => setForm(p => ({ ...p, bio: e.target.value }))}
                placeholder="Describe your style, influences, and what you offer…"
            />
            <Field
                label="Genres (comma-separated)"
                type="text"
                value={form.genres}
                onChange={e => setForm(p => ({ ...p, genres: e.target.value }))}
                placeholder="Afrobeats, Jazz, House…"
            />
        </div>
    );
}

function ServiceBioStep({ form, setForm }) {
    return (
        <div className="space-y-field">
            <StepHeading title="Describe your service" />
            <Field
                as="textarea"
                label="Service description"
                rows={4}
                value={form.bio}
                onChange={e => setForm(p => ({ ...p, bio: e.target.value }))}
                placeholder="What do you offer? What makes you stand out?"
            />
        </div>
    );
}

function VenueBioStep({ form, setForm }) {
    return (
        <div className="space-y-field">
            <StepHeading title="Tell us about your venue" />
            <Field
                as="textarea"
                label="Venue description"
                rows={4}
                value={form.bio}
                onChange={e => setForm(p => ({ ...p, bio: e.target.value }))}
                placeholder="Describe the space, amenities, and type of events you host…"
            />
        </div>
    );
}

// Out of the organizer's steps until a field exists to store the answer.
function OrganizerPreferencesStep({ form, setForm }) {
    const EVENT_TYPES = ['Music', 'Corporate', 'Wedding', 'Festival', 'Sports', 'Food & Drink', 'Art', 'Other'];
    const toggleType = (type) => {
        setForm(p => ({
            ...p,
            preferred_event_types: p.preferred_event_types.includes(type)
                ? p.preferred_event_types.filter(t => t !== type)
                : [...p.preferred_event_types, type],
        }));
    };
    return (
        <div className="space-y-field">
            <StepHeading title="What kinds of events do you organize?" summary="Select all that apply." />
            <div className="flex flex-wrap gap-inline">
                {EVENT_TYPES.map(type => {
                    const selected = form.preferred_event_types.includes(type);
                    return (
                        <Button
                            key={type}
                            variant={selected ? 'primary' : 'secondary'}
                            aria-pressed={selected}
                            onClick={() => toggleType(type)}
                        >
                            {type}
                        </Button>
                    );
                })}
            </div>
        </div>
    );
}

function DoneStep({ role }) {
    const roleDestinations = {
        ARTIST: { label: 'Go to your dashboard', path: '/provider-dashboard' },
        SERVICE_PROVIDER: { label: 'Go to your dashboard', path: '/provider-dashboard' },
        VENUE_MANAGER: { label: 'Go to your dashboard', path: '/provider-dashboard' },
        EVENT_ORGANIZER: { label: 'Create your first event', path: '/events/new' },
    };
    const dest = roleDestinations[role] || { label: 'Explore Attica', path: '/' };

    return (
        <div className="space-y-field text-center">
            <CircleCheck aria-hidden="true" className="mx-auto h-10 w-10 text-status-success-mark" />
            <StepHeading title="You're all set!" summary="Your profile is ready. Start exploring Attica." />
            <Link
                to={dest.path}
                className={`inline-flex min-h-control items-center justify-center rounded-pill bg-action-primary px-control-x py-control-y text-label text-content-inverse transition-colors duration-state ease-standard hover:bg-action-primary-hover ${focusRing}`}
            >
                {dest.label}
            </Link>
        </div>
    );
}

export default function OnboardingPage() {
    const { user, setUser, clearJustRegistered } = useAuth();
    const api = useAxios();
    const navigate = useNavigate();
    const activeRole = user?.roles?.[0] || 'DEFAULT';

    useEffect(() => {
        clearJustRegistered();
    }, [clearJustRegistered]);

    const steps = STEPS[activeRole] || STEPS.DEFAULT;
    const [step, setStep] = useState(0);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');

    const [form, setForm] = useState({
        first_name: user?.first_name || '',
        last_name: user?.last_name || '',
        profile_picture: null,
        bio: '',
        genres: '',
        preferred_event_types: [],
    });

    const isLastStep = step === steps.length - 1;

    const renderStep = () => {
        const stepLabel = steps[step];
        if (stepLabel === 'Done') return <DoneStep role={activeRole} />;
        if (stepLabel === 'Basics') return <BasicsStep form={form} setForm={setForm} />;
        if (stepLabel === 'Bio & Genres') return <ArtistBioStep form={form} setForm={setForm} />;
        if (stepLabel === 'Your Service') return <ServiceBioStep form={form} setForm={setForm} />;
        if (stepLabel === 'Venue Details') return <VenueBioStep form={form} setForm={setForm} />;
        if (stepLabel === 'Preferences') return <OrganizerPreferencesStep form={form} setForm={setForm} />;
        return null;
    };

    const handleNext = async () => {
        setError('');
        const nextStep = step + 1;

        // On the Basics step, save basic profile info
        if (steps[step] === 'Basics') {
            setIsSaving(true);
            try {
                const formData = new FormData();
                if (form.first_name) formData.append('first_name', form.first_name);
                if (form.last_name) formData.append('last_name', form.last_name);
                if (form.profile_picture) formData.append('profile_picture', form.profile_picture);
                const { data } = await api.patch('/api/accounts/profile/update/', formData);
                setUser(previous => ({ ...previous, ...data }));
            } catch {
                setError('Failed to save. Please try again.');
                setIsSaving(false);
                return;
            }
            setIsSaving(false);
        }

        if (['Bio & Genres', 'Your Service', 'Venue Details'].includes(steps[step])) {
            setIsSaving(true);
            try {
                const formData = new FormData();
                formData.append('bio', form.bio);
                await api.put('/api/accounts/profile/', formData);
            } catch {
                setError('Failed to save. Please try again.');
                setIsSaving(false);
                return;
            }
            setIsSaving(false);
        }

        if (nextStep < steps.length) {
            setStep(nextStep);
        }
    };

    const handleSkip = () => {
        navigate('/');
    };

    return (
        <main className="design-root flex min-h-screen items-center justify-center bg-surface-page px-page py-section min-[861px]:items-start page-pad">
            <Card className="w-full max-w-lg min-[861px]:max-w-none">
                <div className="mb-field flex items-center justify-between">
                    <p className="text-caption text-content-muted">
                        Step {step + 1} of {steps.length}
                    </p>
                    {!isLastStep && (
                        <Button variant="quiet" onClick={handleSkip}>
                            Skip for now
                        </Button>
                    )}
                </div>

                <ProgressBar current={step} total={steps.length} />

                <div className="min-[861px]:max-w-2xl">{renderStep()}</div>

                {error && <div className="mt-field"><FailureNotice message={error} /></div>}

                {!isLastStep && (
                    <div className="mt-section flex items-center justify-between">
                        {step > 0 ? (
                            <Button variant="secondary" onClick={() => setStep(s => s - 1)}>
                                Back
                            </Button>
                        ) : <span />}
                        <Button onClick={handleNext} state={isSaving ? 'loading' : 'idle'} loadingLabel="Saving">
                            {steps[step + 1] === 'Done' ? 'Finish' : 'Next'}
                        </Button>
                    </div>
                )}
            </Card>
        </main>
    );
}
