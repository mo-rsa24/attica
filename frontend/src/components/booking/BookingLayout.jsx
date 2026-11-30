import React from 'react';
import './bookingLayout.css';

export function BookingPage({ children, narrow = false }) {
  return <div className={`booking-page${narrow ? ' booking-page--narrow' : ''}`}>{children}</div>;
}

export function BookingNextSteps() {
  return <section className="booking-next">
    <h2>What happens next</h2>
    <ol>
      <li>The provider can accept, decline, or suggest different terms.</li>
      <li>Follow the response in My Work and on your request.</li>
      <li>For a draft event, acceptance does not reserve the time. Checkout creates a timed hold; publication finalizes the booking.</li>
      <li>For an existing event, open the booking returned with acceptance.</li>
    </ol>
  </section>;
}
