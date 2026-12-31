import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import AuthPage from "./pages/AuthPage";
import ProtectedRoute from "./routes/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import { useAuth } from "./context/AuthContext";
import GridOverlay from "./components/ui/GridOverlay";

const Home = lazy(() => import("./pages/Home"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Repositories = lazy(() => import("./pages/Repositories"));
const Issues = lazy(() => import("./pages/Issues"));
const PullRequests = lazy(() => import("./pages/PullRequests"));
const Activity = lazy(() => import("./pages/Activity"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Settings = lazy(() => import("./pages/Settings"));
const CreateRepoModal = lazy(() => import("./components/repo/CreateRepoModal"));
const RepositoryPage = lazy(() => import("./pages/RepositoryPage"));
const IssuePage = lazy(() => import("./pages/IssuePage"));
const SearchResults = lazy(() => import("./pages/SearchResults"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const OrganizationPage = lazy(() => import("./pages/OrganizationPage"));

const HomeGate = () => {
    const { user, loading } = useAuth();

    if (loading) {
        return null;
    }

    if (!user) {
        return <Landing />;
    }

    return <Home />;
};

const App = () => {
    return (
        <ErrorBoundary>
            <BrowserRouter basename={import.meta.env.BASE_URL === "/" ? undefined : import.meta.env.BASE_URL.replace(/\/$/, "")}>
                <Suspense
                    fallback={
                        <div className="shared-loading">
                            <p>Loading...</p>
                        </div>
                    }
                >
                {import.meta.env.DEV && <GridOverlay />}
                <Routes>
                    <Route path="/" element={<HomeGate />} />
                    <Route path="/login" element={<AuthPage />} />
                    <Route path="/signup" element={<AuthPage />} />

                    <Route
                        path="/dashboard"
                        element={
                            <ProtectedRoute>
                                <Dashboard />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/repositories"
                        element={
                            <ProtectedRoute>
                                <Repositories />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/workspaces"
                        element={
                            <ProtectedRoute>
                                <Repositories />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/issues"
                        element={
                            <ProtectedRoute>
                                <Issues />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/tickets"
                        element={
                            <ProtectedRoute>
                                <Issues />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/pull-requests"
                        element={
                            <ProtectedRoute>
                                <PullRequests />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/merge-requests"
                        element={
                            <ProtectedRoute>
                                <PullRequests />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/pulls"
                        element={
                            <ProtectedRoute>
                                <PullRequests />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/activity"
                        element={
                            <ProtectedRoute>
                                <Activity />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/notifications"
                        element={
                            <ProtectedRoute>
                                <Notifications />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/settings"
                        element={
                            <ProtectedRoute>
                                <Settings />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/new"
                        element={
                            <ProtectedRoute>
                                <CreateRepoModal />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/repository/:id"
                        element={
                            <ProtectedRoute>
                                <RepositoryPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/workspace/:id"
                        element={
                            <ProtectedRoute>
                                <RepositoryPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/repository/:id/pull-request/:number"
                        element={
                            <ProtectedRoute>
                                <RepositoryPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/repository/:id/pull-requests/:number"
                        element={
                            <ProtectedRoute>
                                <RepositoryPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/workspace/:id/merge-request/:number"
                        element={
                            <ProtectedRoute>
                                <RepositoryPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/workspace/:id/merge-requests/:number"
                        element={
                            <ProtectedRoute>
                                <RepositoryPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/workspace/:id/pull-request/:number"
                        element={
                            <ProtectedRoute>
                                <RepositoryPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/workspace/:id/pullrequest/:number"
                        element={
                            <ProtectedRoute>
                                <RepositoryPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/issues/:id"
                        element={
                            <ProtectedRoute>
                                <IssuePage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/tickets/:id"
                        element={
                            <ProtectedRoute>
                                <IssuePage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/profile/:id"
                        element={
                            <ProtectedRoute>
                                <ProfilePage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/organization/:slug"
                        element={
                            <ProtectedRoute>
                                <OrganizationPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/organizations/:slug"
                        element={
                            <ProtectedRoute>
                                <OrganizationPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/team/:slug"
                        element={
                            <ProtectedRoute>
                                <OrganizationPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/search-results"
                        element={
                            <ProtectedRoute>
                                <SearchResults />
                            </ProtectedRoute>
                        }
                    />
                </Routes>
                </Suspense>
            </BrowserRouter>
        </ErrorBoundary>
    );
};

export default App;