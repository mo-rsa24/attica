import { BookingPage, BookingNextSteps } from './components/booking/BookingLayout';
import React, { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";

export default function RequestToBook() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [result, setResult] = useState({ id, status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setResult({ id, status: "loading" });
    async function loadService() {
      try {
        const response = await fetch(`/api/vendors/services/${id}/`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 404) {
          setResult({ id, status: "missing" });
          return;
        }
        if (!response.ok) throw new Error("Service request failed");
        const data = await response.json();
        // Empty or malformed success payloads are failures, not missing services.
        if (!data || Array.isArray(data) || String(data.id) !== id ||
            typeof data.name !== "string" || !data.name.trim()) {
          throw new Error("Invalid service response");
        }
        if (!controller.signal.aborted) setResult({ id, status: "ready", service: data });
      } catch {
        if (!controller.signal.aborted) setResult({ id, status: "error" });
      }
    }
    loadService();
    return () => controller.abort();
  }, [id, attempt]);

  const status = result.id === id ? result.status : "loading";
  const service = status === "ready" ? result.service : null;
  const vendorName = typeof service?.vendor?.name === "string" && service.vendor.name.trim()
    ? service.vendor.name : "the provider";

  if (!service) return (
    <BookingPage narrow>
      <button onClick={() => navigate(-1)} aria-label="Go back" className="p-2 rounded-full hover:bg-gray-100">←</button>
      <h1 className="text-2xl font-semibold">Request to book</h1>
      <div className="bg-white rounded-2xl shadow-md p-6 space-y-5 mt-8">
        {status === "loading" ? <p role="status">Loading service…</p> : (
          <>
            <p role={status === "error" ? "alert" : "status"}>
              {status === "missing" ? "Service not found. It may no longer be available." : "We couldn’t load this service. Please try again."}
            </p>
            <button onClick={() => setAttempt((value) => value + 1)} className="bg-black text-white py-2 px-6 rounded-lg hover:bg-gray-800">
              Try again
            </button>
          </>
        )}
      </div>
    </BookingPage>
  );

  return (
    <BookingPage>
    <div className="booking-grid">
      <div>
        <div className="flex items-center space-x-4 mb-6">
          <button onClick={() => navigate(-1)} aria-label="Go back" className="p-2 rounded-full hover:bg-gray-100">
            ←
          </button>
          <h1 className="text-2xl font-semibold">
            Request to book
          </h1>
        </div>
        <div role="status" className="booking-card space-y-4">
          <h2 className="text-lg font-bold text-amber-900">This page cannot send booking requests</h2>
          <p className="text-sm text-amber-800">
            Providers are booked inside an event, with a date and a time. Nothing has been sent to {vendorName}.
          </p>
          <Link
            to="/createEvent"
            className="inline-block bg-black text-white py-2 px-6 rounded-lg hover:bg-gray-800"
          >
            Book inside an event
          </Link>
          <ol className="space-y-3 list-decimal pl-5">
            <li>Create your event and choose its date and time.</li>
            <li>Select this service inside event creation.</li>
            <li>Follow the provider response in My Work.</li>
          </ol>
        </div>
      </div>
      <div>
        <div className="booking-card booking-aside space-y-5">
          {service.image && <img src={service.image} alt={service.name} className="w-full h-40 object-cover rounded-lg mb-4" />}
          <h2 className="text-lg font-semibold">{service.name}</h2>
          <div className="flex items-center text-sm text-gray-600">
            <span>
              {service.rating != null ? `Rating: ${service.rating}` : "Rating unavailable"}
              {Array.isArray(service.reviews) ? ` (${service.reviews.length} reviews)` : " · Reviews unavailable"}
            </span>
          </div>
          {service.price != null && (
            <div className="border-t border-gray-200 pt-4 flex justify-between text-sm">
              <span>Listed price</span>
              <span>{service.price} ZAR</span>
            </div>
          )}
          <BookingNextSteps />
        </div>
      </div>
    </div>
    </BookingPage>
  );
}
