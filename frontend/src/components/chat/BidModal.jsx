import React, { useState } from 'react';

export default function BidModal({ room, open, onClose, tokens, onSubmit }) {
  const [amount, setAmount] = useState('');
  const [tier, setTier] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState(null);

  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch(`/api/chat/rooms/${room.id}/bids/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(tokens?.access ? { Authorization: `Bearer ${tokens.access}` } : {}),
        },
        body: JSON.stringify({
          amount,
          tier,
          notes,
          currency: 'USD',
          idempotency_key: `bid-${Date.now()}`,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Failed to submit bid');
      }
      const data = await res.json();
      onSubmit?.(data);
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="design-root mx-4 w-full max-w-md rounded-overlay bg-surface-card p-card shadow-overlay text-left">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Place Bid / Request Booking</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="inline-flex h-control w-control items-center justify-center rounded-pill text-content-muted hover:bg-surface-muted">
            ✕
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Amount</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="w-full border border-line-control rounded-control px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Tier</label>
            <input
              type="text"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
              className="w-full border border-line-control rounded-control px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows="3"
              className="w-full border border-line-control rounded-control px-3 py-2"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="min-h-control rounded-pill border border-line-control px-4 text-label hover:bg-surface-muted">
              Cancel
            </button>
            <button type="submit" className="min-h-control rounded-pill bg-action-primary px-4 text-label text-content-inverse hover:bg-action-primary-hover">
              Submit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}