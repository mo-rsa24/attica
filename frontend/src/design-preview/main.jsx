/* eslint-disable react-refresh/only-export-components -- this file is a preview page's entry point */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import "../styles/tokens.css";

const COLOUR_GROUPS = [
  ["Surfaces", [["page", "bg-surface-page"], ["card", "bg-surface-card"], ["muted", "bg-surface-muted"], ["inverse", "bg-surface-inverse"]]],
  ["Lines", [["subtle", "bg-line-subtle"], ["control", "bg-line-control"], ["focus", "bg-line-focus"]]],
  ["Text", [["primary", "bg-content-primary"], ["body", "bg-content-body"], ["muted", "bg-content-muted"], ["disabled", "bg-content-disabled"]]],
  ["Actions", [["primary", "bg-action-primary"], ["hover", "bg-action-primary-hover"], ["selected", "bg-action-primary-subtle"], ["danger", "bg-action-danger"]]],
];

const STATUSES = [
  ["Draft", "bg-status-neutral-surface text-status-neutral-content", "bg-status-neutral-mark"],
  ["Waiting for reply", "bg-status-waiting-surface text-status-waiting-content", "bg-status-waiting-mark"],
  ["Hold in progress", "bg-status-progress-surface text-status-progress-content", "bg-status-progress-mark"],
  ["Accepted", "bg-status-success-surface text-status-success-content", "bg-status-success-mark"],
  ["Declined", "bg-status-danger-surface text-status-danger-content", "bg-status-danger-mark"],
];

const TYPE_ROLES = [
  ["page-title", "text-page-title", "Plan your event"],
  ["section-title", "text-section-title", "Who is performing"],
  ["card-title", "text-card-title", "Saturday evening set"],
  ["body", "text-body", "Send a request and the artist can accept or decline it."],
  ["label", "text-label", "Number of guests"],
  ["caption", "text-caption", "Times are shown in your local time zone."],
  ["metric", "text-metric", "200 guests"],
];

const CORNERS = [["control", "rounded-control"], ["card", "rounded-card"], ["overlay", "rounded-overlay"], ["pill", "rounded-pill"]];
const LEVELS = [["raised", "shadow-raised"], ["floating", "shadow-floating"], ["overlay", "shadow-overlay"]];
const BANDS = [["state", "duration-state", "150 ms"], ["transition", "duration-transition", "250 ms"], ["entrance", "duration-entrance", "450 ms"]];

function Panel({ title, children }) {
  return (
    <section className="rounded-card bg-surface-card p-card shadow-raised">
      <h2 className="mb-field text-section-title text-content-primary">{title}</h2>
      {children}
    </section>
  );
}

function Motion() {
  const [moved, setMoved] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setMoved((value) => !value)}
        className="mb-field rounded-pill bg-action-primary px-control-x py-control-y text-label text-content-inverse transition-colors duration-state ease-standard hover:bg-action-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-focus"
      >
        Play the three speeds
      </button>
      <div className="space-y-inline">
        {BANDS.map(([name, duration, value]) => (
          <div key={name} className="flex items-center gap-inline">
            <span className="w-32 text-caption text-content-muted">{name}, {value}</span>
            <div className="h-3 flex-1 rounded-pill bg-surface-muted">
              <div className={`h-3 rounded-pill bg-action-primary transition-all ease-standard ${duration} ${moved ? "w-full" : "w-3"}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Preview() {
  return (
    <main className="design-root min-h-screen bg-surface-page p-page">
      <div className="mx-auto max-w-5xl space-y-section">
        <header>
          <h1 className="text-page-title text-content-primary">Attica design tokens</h1>
          <p className="text-body text-content-muted">Every value a first-event screen may use, by the job it does.</p>
        </header>

        <div className="grid gap-grid md:grid-cols-2">
          <Panel title="Colour">
            <div className="space-y-field">
              {COLOUR_GROUPS.map(([group, swatches]) => (
                <div key={group}>
                  <h3 className="mb-label text-label text-content-primary">{group}</h3>
                  <div className="flex flex-wrap gap-inline">
                    {swatches.map(([name, colour]) => (
                      <div key={colour} className="w-20">
                        <div className={`h-10 rounded-control border border-line-subtle ${colour}`} />
                        <p className="text-caption text-content-muted">{name}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Type">
            <div className="space-y-field">
              {TYPE_ROLES.map(([name, role, sample]) => (
                <div key={name}>
                  <p className="text-caption text-content-muted">{name}</p>
                  <p className={`${role} text-content-primary`}>{sample}</p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Status">
            <div className="flex flex-wrap gap-inline">
              {STATUSES.map(([label, chip, mark]) => (
                <span key={label} className={`inline-flex items-center gap-inline rounded-pill px-control-x py-label text-label ${chip}`}>
                  <span className={`h-2 w-2 rounded-pill ${mark}`} />
                  {label}
                </span>
              ))}
            </div>
          </Panel>

          <Panel title="Movement">
            <Motion />
          </Panel>

          <Panel title="Corners">
            <div className="flex flex-wrap gap-field">
              {CORNERS.map(([name, corner]) => (
                <div key={name} className="text-center">
                  <div className={`h-14 w-20 border-2 border-line-control bg-surface-muted ${corner}`} />
                  <p className="mt-label text-caption text-content-muted">{name}</p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Elevation">
            <div className="flex flex-wrap gap-section bg-surface-page p-field">
              {LEVELS.map(([name, level]) => (
                <div key={name} className={`flex h-16 w-24 items-center justify-center rounded-card bg-surface-card text-caption text-content-muted ${level}`}>
                  {name}
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<Preview />);
