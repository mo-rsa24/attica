/* eslint-disable react-refresh/only-export-components -- this file is a preview page's entry point */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import "../styles/tokens.css";
import { Button, Card, Field, Popover, PopoverPanel } from "../components/ui";

const PROVINCES = ["Gauteng", "Western Cape", "KwaZulu-Natal"];
const noop = () => {};

function Row({ name, normal, loading, error }) {
  return (
    <div data-component={name} className="grid gap-field border-t border-line-subtle py-section md:grid-cols-[7rem_repeat(3,minmax(0,1fr))]">
      <h2 className="text-section-title text-content-primary">{name}</h2>
      <div data-state="normal" className="min-w-0"><p className="mb-inline text-caption text-content-muted md:hidden">Normal</p>{normal}</div>
      <div data-state="loading" className="min-w-0"><p className="mb-inline text-caption text-content-muted md:hidden">Loading</p>{loading}</div>
      <div data-state="error" className="min-w-0"><p className="mb-inline text-caption text-content-muted md:hidden">Error</p>{error}</div>
    </div>
  );
}

function QuickForm() {
  return (
    <div className="space-y-field">
      <Field label="Event name" placeholder="e.g., Afrobeat Summer Fest" />
      <Button className="w-full">Save</Button>
    </div>
  );
}

function StatePage() {
  const [clicks, setClicks] = useState(0);
  return (
    <main className="design-root min-h-screen bg-surface-page p-page">
      <div className="mx-auto max-w-6xl">
        <header className="mb-section">
          <h1 className="text-page-title text-content-primary">Attica components</h1>
          <p className="text-body text-content-muted">Each component the first-event screens use, in its three states.</p>
        </header>
        <div className="mb-inline hidden grid-cols-[7rem_repeat(3,minmax(0,1fr))] gap-field text-label text-content-muted md:grid">
          <span /><span>Normal</span><span>Loading</span><span>Error</span>
        </div>

        <Row
          name="Button"
          normal={
            <div className="flex flex-wrap gap-inline">
              <Button data-testid="button-normal" onClick={() => setClicks((count) => count + 1)}>Save &amp; continue</Button>
              <Button variant="secondary">Back</Button>
              <Button variant="quiet">Questions?</Button>
            </div>
          }
          loading={<Button data-testid="button-loading" state="loading" onClick={() => setClicks((count) => count + 1)}>Save &amp; continue</Button>}
          error={<Button data-testid="button-error" state="error">Save &amp; continue</Button>}
        />

        <Row
          name="Field"
          normal={<Field data-testid="field-normal" label="Event name" hint="Up to 70 characters." placeholder="e.g., Afrobeat Summer Fest" />}
          loading={<Field data-testid="field-loading" label="Region" as="select" state="loading" loadingLabel="Loading provinces"><option>Select a province</option></Field>}
          error={<Field data-testid="field-error" label="Expected guests" type="number" defaultValue="-5" error="Enter 1 guest or more." />}
        />

        <Row
          name="Card"
          normal={<Card data-testid="card-normal" title="Saturday evening set"><p className="text-body">DJ booked for 18:00 to 20:00 at the main stage.</p></Card>}
          loading={<Card data-testid="card-loading" title="Saturday evening set" state="loading" />}
          error={<Card data-testid="card-error" title="Saturday evening set" state="error" errorMessage="The booking could not be loaded." onRetry={noop} />}
        />

        <Row
          name="Popover"
          normal={<PopoverPanel data-testid="popover-normal" title="New event" titleId="popover-normal-title"><QuickForm /></PopoverPanel>}
          loading={<PopoverPanel data-testid="popover-loading" title="New event" titleId="popover-loading-title" state="loading" />}
          error={<PopoverPanel data-testid="popover-error" title="New event" titleId="popover-error-title" state="error" errorMessage="This time slot could not be checked." onRetry={noop} />}
        />

        <div className="flex flex-wrap items-center gap-field border-t border-line-subtle py-section">
          <Popover
            title="New event"
            trigger={(triggerProps) => <Button data-testid="popover-trigger" variant="secondary" {...triggerProps}>Open a live popover</Button>}
          >
            <QuickForm />
          </Popover>
          <p data-testid="click-count" className="text-caption text-content-muted">Button clicks: {clicks}</p>
        </div>
      </div>
    </main>
  );
}

function RebuiltEventDetails() {
  return (
    <main className="design-root min-h-screen bg-surface-page p-page">
      <Card as="form" data-testid="rebuilt-form" className="mx-auto max-w-6xl" onSubmit={(event) => event.preventDefault()}>
        <h2 className="mb-section text-page-title text-content-primary">Event Details</h2>
        <div className="space-y-field">
          <Field label="Event Name" name="eventName" maxLength={70} hint="Up to 70 characters." placeholder="e.g., Afrobeat Summer Fest" />
          <Field label="Description" name="description" as="textarea" rows={4} placeholder="Describe your event in detail. What makes it special?" />
          <div className="grid gap-field md:grid-cols-2">
            <Field label="Genres" name="genres" placeholder="Add genres (e.g., Amapiano, R&B)" />
            <Field label="Tags / Keywords" name="tags" placeholder="Add tags (e.g., Outdoor, LGBTQ-friendly)" />
          </div>
          <div className="grid gap-field md:grid-cols-2 lg:grid-cols-4">
            <Field label="Region" name="region" as="select" defaultValue="">
              <option value="" disabled>Select a Province</option>
              {PROVINCES.map((province) => <option key={province}>{province}</option>)}
            </Field>
            <Field label="Theme / Style" name="theme" placeholder="e.g., Black Tie, Bohemian" />
            <Field label="Expected Capacity" name="capacity" type="number" placeholder="e.g., 500" />
            <Field label="Promo Video URL" name="videoUrl" placeholder="https://youtube.com/watch?v=..." />
          </div>
          <div className="grid gap-field md:grid-cols-2 lg:grid-cols-4">
            <Field label="Start date" name="startDate" type="date" />
            <Field label="Start time" name="startTime" type="time" />
            <Field label="End date" name="endDate" type="date" />
            <Field label="End time" name="endTime" type="time" />
          </div>
          <Field label="Additional Notes" name="additionalNotes" as="textarea" rows={3} placeholder="Any other details? (e.g., parking info, specific instructions)" />
          <div className="flex justify-end">
            <Button type="submit">Save &amp; Continue</Button>
          </div>
        </div>
      </Card>
    </main>
  );
}

const view = new URLSearchParams(window.location.search).get("view");
createRoot(document.getElementById("root")).render(view === "event-details" ? <RebuiltEventDetails /> : <StatePage />);
