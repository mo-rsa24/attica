import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";           // ← make sure this line exists!
import "./styles/tokens.css";
import "./styles/shell.css";
import "./styles/full-width.css";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./AuthProvider.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
     <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
