import React, { useEffect, useRef, useState } from 'react';
import { Stepper, Step, StepLabel, Button, Box, Typography, Paper } from '@mui/material';
import { useNavigate } from 'react-router-dom';

export default function CreateWizardStepper({
    layout,
    summary,
    title,
    steps,
    onSubmit,
    submitting,
    topContent,
    submitLabel = 'Publish',
    submittingLabel = 'Saving...',
}) {
    const [activeStep, setActiveStep] = useState(0);
    const navigate = useNavigate();
    const panel = useRef(null);
    const previousStep = useRef(activeStep);

    useEffect(() => {
        if ((layout === 'service' || layout === 'venue' || layout === 'artist') && previousStep.current !== activeStep) panel.current?.focus();
        previousStep.current = activeStep;
    }, [activeStep, layout]);

    useEffect(() => {
        if (activeStep > steps.length - 1) {
            setActiveStep(Math.max(steps.length - 1, 0));
        }
    }, [activeStep, steps.length]);

    const isLastStep = activeStep === steps.length - 1;

    const handleNext = () => {
        if (isLastStep) {
            onSubmit();
        } else {
            setActiveStep(prev => prev + 1);
        }
    };

    const handleBack = () => {
        if (activeStep === 0) {
            navigate(-1);
        } else {
            setActiveStep(prev => prev - 1);
        }
    };

    if (layout === 'service') return (
        <main className="service-create">
            <div className="service-create__container">
                <button className="service-create__back" onClick={() => navigate(-1)}>← Back</button>
                <header className="service-create__header">
                    <p className="service-create__eyebrow">Service listing</p>
                    <h1>{title}</h1>
                    <p>Add your details, then review your listing before publishing.</p>
                </header>
                {topContent}
                <nav aria-label="Listing progress" className="service-create__progress">
                    <ol>{steps.map((step, index) => (
                        <li key={step.label} aria-current={index === activeStep ? 'step' : undefined}>
                            <span className="service-create__number" aria-hidden="true">{index + 1}</span>
                            <span>{step.label}</span>
                        </li>
                    ))}</ol>
                </nav>
                <div className="service-create__layout">
                    <section className="service-create__panel" ref={panel} tabIndex={-1} aria-label={steps[activeStep].label}>
                        <p className="service-create__eyebrow">Step {activeStep + 1} of {steps.length}</p>
                        {steps[activeStep].content}
                        <nav className="service-create__actions" aria-label="Form navigation">
                            <Button variant="outlined" onClick={handleBack}>{activeStep === 0 ? 'Cancel' : 'Back'}</Button>
                            <Button variant="contained" onClick={handleNext} disabled={submitting}>
                                {submitting ? submittingLabel : isLastStep ? submitLabel : 'Next'}
                            </Button>
                        </nav>
                    </section>
                    {summary}
                </div>
            </div>
        </main>
    );

    if (layout === 'venue') return (
        <main className="venue-create">
            <div className="venue-create__container">
                <button className="venue-create__back" onClick={() => navigate(-1)}>← Back</button>
                <header className="venue-create__header">
                    <p className="venue-create__eyebrow">Venue listing</p>
                    <h1>{title}</h1>
                    <p>Tell organisers about your space, then review and publish your venue.</p>
                </header>
                {topContent}
                <nav aria-label="Listing progress" className="venue-create__progress">
                    <ol>{steps.map((step, index) => (
                        <li key={step.label} aria-current={index === activeStep ? 'step' : undefined}>
                            <span className="venue-create__number" aria-hidden="true">{index + 1}</span>
                            <span>{step.label}</span>
                        </li>
                    ))}</ol>
                </nav>
                <div className="venue-create__layout">
                    <section className="venue-create__panel" ref={panel} tabIndex={-1} aria-label={steps[activeStep].label}>
                        <p className="venue-create__eyebrow">Step {activeStep + 1} of {steps.length}</p>
                        {steps[activeStep].content}
                        <nav className="venue-create__actions" aria-label="Form navigation">
                            <Button variant="outlined" onClick={handleBack}>{activeStep === 0 ? 'Cancel' : 'Back'}</Button>
                            <Button variant="contained" onClick={handleNext} disabled={submitting}>
                                {submitting ? submittingLabel : isLastStep ? submitLabel : 'Next'}
                            </Button>
                        </nav>
                    </section>
                    {summary}
                </div>
            </div>
        </main>
    );

    if (layout === 'artist') return (
        <main className="artist-create">
            <div className="artist-create__container">
                <button className="artist-create__back" onClick={() => navigate(-1)}>← Back</button>
                <header className="artist-create__header">
                    <p className="artist-create__eyebrow">Artist profile</p>
                    <h1>{title}</h1>
                    <p>Set up your identity, booking terms, and availability. Review your details before saving.</p>
                </header>
                {topContent}
                <nav aria-label="Listing progress" className="artist-create__progress">
                    <ol>{steps.map((step, index) => (
                        <li key={step.label} aria-current={index === activeStep ? 'step' : undefined}>
                            <span className="artist-create__number" aria-hidden="true">{index + 1}</span>
                            <span>{step.label}</span>
                        </li>
                    ))}</ol>
                </nav>
                <div className="artist-create__layout">
                    <section className="artist-create__panel" ref={panel} tabIndex={-1} aria-label={steps[activeStep].label}>
                        <p className="artist-create__eyebrow">Step {activeStep + 1} of {steps.length}</p>
                        {steps[activeStep].content}
                        <nav className="artist-create__actions" aria-label="Form navigation">
                            <Button variant="outlined" onClick={handleBack}>{activeStep === 0 ? 'Cancel' : 'Back'}</Button>
                            <Button variant="contained" onClick={handleNext} disabled={submitting}>
                                {submitting ? submittingLabel : isLastStep ? submitLabel : 'Next'}
                            </Button>
                        </nav>
                    </section>
                    {summary}
                </div>
            </div>
        </main>
    );

    return (
        <div className="min-h-screen bg-gradient-to-br from-rose-50 via-white to-amber-50 py-8">
            <div className="max-w-3xl mx-auto px-4 sm:px-6">
                <button
                    onClick={() => navigate(-1)}
                    className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-6 transition-colors"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                    Back
                </button>

                <h1
                    className="text-2xl sm:text-3xl font-bold text-gray-900 mb-8"
                    style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                >
                    {title}
                </h1>

                {topContent ? <div className="mb-6">{topContent}</div> : null}

                <Stepper activeStep={activeStep} alternativeLabel sx={{ mb: 5 }}>
                    {steps.map((step) => (
                        <Step key={step.label}>
                            <StepLabel>{step.label}</StepLabel>
                        </Step>
                    ))}
                </Stepper>

                <Paper
                    elevation={0}
                    sx={{
                        p: { xs: 3, sm: 4 },
                        borderRadius: 3,
                        border: '1px solid #e5e7eb',
                        boxShadow: '0 12px 35px rgba(15,23,42,0.08)',
                        bgcolor: 'rgba(255,255,255,0.95)',
                    }}
                >
                    {steps[activeStep].content}
                </Paper>

                <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 4, mb: 8 }}>
                    <Button
                        onClick={handleBack}
                        variant="outlined"
                        sx={{
                            borderRadius: 2,
                            textTransform: 'none',
                            px: 4,
                            borderColor: '#d1d5db',
                            color: '#374151',
                            '&:hover': { borderColor: '#9ca3af', bgcolor: '#f9fafb' },
                        }}
                    >
                        {activeStep === 0 ? 'Cancel' : 'Back'}
                    </Button>
                    <Button
                        onClick={handleNext}
                        variant="contained"
                        disabled={submitting}
                        sx={{
                            borderRadius: 2,
                            textTransform: 'none',
                            px: 4,
                            bgcolor: '#ec4899',
                            '&:hover': { bgcolor: '#db2777' },
                        }}
                    >
                        {submitting ? submittingLabel : isLastStep ? submitLabel : 'Next'}
                    </Button>
                </Box>
            </div>
        </div>
    );
}
