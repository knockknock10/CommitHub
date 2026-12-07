import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./index.css";
import "./styles/landing.css";
import "./styles/auth.css";
import "./components/ui/Button.css";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import {
    AuthProvider
} from "./context/AuthContext.jsx";
import {
    SocketProvider
} from "./context/SocketContext.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";

ReactDOM.createRoot(
    document.getElementById("root")
).render(
    <React.StrictMode>
        <ErrorBoundary>
            <ThemeProvider>
            <AuthProvider>
                <SocketProvider>
                    <App />
                </SocketProvider>
            </AuthProvider>
            </ThemeProvider>
        </ErrorBoundary>
    </React.StrictMode>
);
