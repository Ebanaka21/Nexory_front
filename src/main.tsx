// src/main.tsx
import React from "react";
import ReactDOM from "react-dom/client";
import "boxicons/css/boxicons.min.css";
import "./index.css";
import App from "./App";
import { ErrorBoundary } from "./components/errors/ErrorBoundary";
import { registerServiceWorker } from "./utils/swRegistration";

// Регистрируем Service Worker (не блокируем загрузку при ошибке)
registerServiceWorker().catch((err) => {
  console.warn('Service Worker registration failed:', err);
});

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element not found");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
