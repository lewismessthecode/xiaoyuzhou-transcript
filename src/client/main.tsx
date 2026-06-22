import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

function App() {
  return (
    <main className="app-shell">
      <section className="placeholder-panel" aria-label="Xiaoyuzhou transcript extractor">
        <p className="eyebrow">Local extraction</p>
        <h1>Xiaoyuzhou Transcript</h1>
        <p>Paste an episode link to extract the official timestamped transcript.</p>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
