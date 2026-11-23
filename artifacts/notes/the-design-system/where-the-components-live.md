# Where Attica's shared components live

The shared components are in `frontend/src/components/ui/`, on branch `loop/design`. A component
belongs there when it knows nothing about events, bookings or any other feature. A page imports it
from `components/ui` and arranges it. `FloatingCreateEventButton.jsx`, `FloatingActionButton.jsx` and
`NewPostButton.jsx` stay where they are, because each is one screen's furniture.

## The four components

| Component | What it is for | Main props |
|---|---|---|
| `Button` | any action | `variant` (`primary`, `secondary`, `quiet`), `state` (`idle`, `loading`, `error`), `loadingLabel`, `errorLabel` |
| `Field` | a label, one control, and its hint or error | `label`, `as` (`input`, `textarea`, `select`), `hint`, `error`, `state`, `loadingLabel` |
| `Card` | a titled surface | `title`, `actions`, `state`, `errorMessage`, `onRetry`, `skeletonLines` |
| `Popover` | a small panel anchored to a trigger | `trigger`, `title`, `state`, `errorMessage`, `onRetry` |

The components take their status from the caller and define no booking state of their own, because
the booking states belong to the scheduling code.

## A card built from them

```jsx
import { Button, Card, Field } from "../components/ui";

export default function GuestCountCard({ guests, setGuests, saving, onSave }) {
  return (
    <Card title="Guests">
      <Field
        label="Expected guests"
        type="number"
        value={guests}
        onChange={(event) => setGuests(event.target.value)}
        error={guests < 1 ? "Enter 1 guest or more." : undefined}
      />
      <Button className="mt-field" state={saving ? "loading" : "idle"} onClick={onSave}>
        Save
      </Button>
    </Card>
  );
}
```

A first-event screen sits inside `<main className="design-root">`, which gives it Inter and the body
text colour.

## Two tokens the components added

`--size-control` (2.75rem, the smallest control height) and `--size-popover` (22rem, the quick popover's
width) joined `frontend/src/styles/tokens.css` while the components were built.
