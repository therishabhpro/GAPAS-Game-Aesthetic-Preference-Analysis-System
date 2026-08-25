/**
 * Landing Page — Session Creation
 *
 * The main entry point: creates a new capture/upload session.
 * Displays the session form with consent checkbox.
 */

import Nav from "@/components/Nav";
import SessionForm from "@/components/SessionForm";

export default function HomePage() {
  return (
    <div className="page">
      <Nav />

      <main className="page__content">
        <div className="container container--sm">
          <div className="animate-fade-in" style={{ textAlign: "center", marginBottom: "var(--space-2xl)" }}>
            <h1>Gameplay Aesthetic Preference Analysis System</h1>
            <p className="mt-sm">
              Capture gameplay screenshots and build structured aesthetic datasets for ML research.
            </p>
          </div>

          <div className="card animate-fade-in" style={{ animationDelay: "100ms" }}>
            <h2 className="card__title mb-lg">New Session</h2>
            <SessionForm />
          </div>
        </div>
      </main>
    </div>
  );
}
