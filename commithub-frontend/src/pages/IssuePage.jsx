import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import DashboardLayout from "../components/dashboard/DashboardLayout";
import {
    UserIcon,
    CloseIcon,
    CheckIcon
} from "../components/ui/icons";
import { getIssueById, closeIssue, reopenIssue, updateIssue, deleteIssue } from "../api/issueApi";
import { getComments, createComment, deleteComment } from "../api/commentApi";
import { useAuth } from "../context/AuthContext";
import "../styles/issuePage.css";

const IssuePage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState({ title: "", description: "" });
    const [issue, setIssue] = useState(null);
    const [comments, setComments] = useState([]);
    const [comment, setComment] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [statusBusy, setStatusBusy] = useState(false);
    const activeRequestRef = useRef(0);

    const loadIssue = useCallback(async (issueId, isCurrent = () => true) => {
        setLoading(true);
        setError("");
        try {
            const data = await getIssueById(issueId);
            if (isCurrent()) setIssue(data);
        } catch (err) {
            if (isCurrent()) setError(err.response?.data?.message || "Failed to load issue.");
        } finally {
            if (isCurrent()) setLoading(false);
        }
    }, []);

    const loadComments = useCallback(async (issueId, isCurrent = () => true) => {
        try {
            const data = await getComments(issueId);
            if (isCurrent()) setComments(data || []);
        } catch {
            if (isCurrent()) setComments([]);
        }
    }, []);

    useEffect(() => {
        const requestId = ++activeRequestRef.current;
        const isCurrent = () => activeRequestRef.current === requestId;
        setIssue(null);
        setComments([]);
        setEditing(false);
        setSubmitting(false);
        setStatusBusy(false);
        setError("");
        loadIssue(id, isCurrent);
        loadComments(id, isCurrent);
        return () => {
            if (activeRequestRef.current === requestId) activeRequestRef.current += 1;
        };
    }, [id, loadIssue, loadComments]);

    const handleCommentSubmit = async () => {
        if (!comment.trim() || !issue) return;
        const issueId = issue._id;
        const requestId = activeRequestRef.current;
        const isCurrent = () => activeRequestRef.current === requestId;
        setSubmitting(true);
        setError("");
        try {
            await createComment(issueId, { content: comment });
            if (!isCurrent()) return;
            setComment("");
            await loadComments(issueId, isCurrent);
            const refreshed = await getIssueById(issueId);
            if (isCurrent()) setIssue(refreshed);
        } catch {
            if (isCurrent()) setError("Failed to post comment.");
        } finally {
            if (isCurrent()) setSubmitting(false);
        }
    };

    const handleStatusToggle = async () => {
        if (!issue) return;
        const issueId = issue._id;
        const requestId = activeRequestRef.current;
        const isCurrent = () => activeRequestRef.current === requestId;
        setStatusBusy(true);
        setError("");
        try {
            if (issue.status === "open") await closeIssue(issueId);
            else await reopenIssue(issueId);
            await loadIssue(issueId, isCurrent);
        } catch (err) {
            if (isCurrent()) setError(err.response?.data?.message || "Failed to update issue status.");
        } finally {
            if (isCurrent()) setStatusBusy(false);
        }
    };

    const startEdit = () => {
        setDraft({ title: issue.title, description: issue.description });
        setEditing(true);
    };

    const saveEdit = async () => {
        if (!issue) return;
        const issueId = issue._id;
        const requestId = activeRequestRef.current;
        const isCurrent = () => activeRequestRef.current === requestId;
        setError("");
        try {
            await updateIssue(issueId, draft);
            if (!isCurrent()) return;
            setEditing(false);
            await loadIssue(issueId, isCurrent);
        } catch (err) {
            if (isCurrent()) setError(err.response?.data?.message || "Failed to update issue.");
        }
    };

    const removeIssue = async () => {
        if (!window.confirm("Delete this issue and its comments?")) return;
        const issueId = issue?._id;
        const requestId = activeRequestRef.current;
        const isCurrent = () => activeRequestRef.current === requestId;
        try {
            await deleteIssue(issueId);
            if (isCurrent()) navigate("/issues");
        } catch (err) {
            if (isCurrent()) setError(err.response?.data?.message || "Failed to delete issue.");
        }
    };

    const removeComment = async (commentId) => {
        if (!window.confirm("Delete this comment?")) return;
        const issueId = issue?._id;
        const requestId = activeRequestRef.current;
        const isCurrent = () => activeRequestRef.current === requestId;
        try {
            await deleteComment(commentId);
            await loadComments(issueId, isCurrent);
        } catch (err) {
            if (isCurrent()) setError(err.response?.data?.message || "Failed to delete comment.");
        }
    };

    if (loading) {
        return (
            <DashboardLayout>
                <div className="shared-loading">
                    <p>Loading issue...</p>
                </div>
            </DashboardLayout>
        );
    }

    if (error && !issue) {
        return (
            <DashboardLayout>
                <div className="shared-error">
                    <p>{error}</p>
                    <button
                        type="button"
                        className="state-btn"
                        onClick={() => loadIssue(id)}
                    >
                        Retry
                    </button>
                </div>
            </DashboardLayout>
        );
    }

    if (!issue) {
        return (
            <DashboardLayout>
                <div className="shared-empty-state">
                    <p>Issue not found.</p>
                </div>
            </DashboardLayout>
        );
    }

    const isOpen = issue.status === "open";
    const isAuthor = user && String(issue.author?._id) === String(user._id);
    const isRepoOwner = user && String(issue.repositoryOwner) === String(user._id);
    const canManageIssue = Boolean(isAuthor || isRepoOwner);

    return (
        <DashboardLayout>
            <div className="gh-issue-page">
                <div className="gh-issue-header">
                    <div className="gh-issue-title-row">
                        {editing ? (
                            <input
                                className="gh-issue-title-input"
                                aria-label="Issue title"
                                value={draft.title}
                                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                            />
                        ) : (
                            <h1 className="gh-issue-title">{issue.title}</h1>
                        )}
                        <div className="gh-issue-header-actions">
                            {canManageIssue && !editing && (
                                <>
                                    <button className="gh-issue-status-btn" onClick={startEdit}>Edit</button>
                                    <button className="gh-issue-status-btn" onClick={removeIssue}>Delete</button>
                                </>
                            )}
                            <button
                                className={`gh-issue-status-btn ${isOpen ? "open" : "closed"}`}
                                onClick={handleStatusToggle}
                                disabled={statusBusy}
                            >
                                {isOpen
                                    ? <><CloseIcon size={14} /> Close</>
                                    : <><CheckIcon size={14} /> Reopen</>}
                            </button>
                        </div>
                    </div>
                    <div className="gh-issue-meta">
                        <span className="gh-issue-meta-item">
                            <UserIcon size={14} />
                            <Link to={`/profile/${issue.author?._id}`} className="repo-link">
                                {issue.author?.userName || "Unknown"}
                            </Link>
                            {" "}opened this issue
                        </span>
                        <span className="gh-issue-meta-item">
                            {new Date(issue.createdAt).toLocaleDateString()}
                        </span>
                    </div>
                </div>

                {error && <p role="alert" style={{ color: "var(--danger)" }}>{error}</p>}

                <div className="gh-issue-main">
                    <div className="gh-issue-conversation">
                        <div className="gh-comment-list">
                            <div className="gh-comment">
                                <div className="gh-comment-header">
                                    <div className="gh-comment-user">
                                        <div className="gh-comment-avatar">
                                            {issue.author?.userName?.[0]?.toUpperCase() || "?"}
                                        </div>
                                        <span className="gh-comment-username">
                                            {issue.author?.userName || "Unknown"}
                                        </span>
                                        <span className="gh-comment-date">
                                            {new Date(issue.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                                <div className="gh-comment-body">
                                    {editing ? (
                                        <>
                                            <textarea
                                                className="gh-comment-textarea"
                                                aria-label="Issue description"
                                                value={draft.description}
                                                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                                            />
                                            <div className="gh-comment-box-footer">
                                                <button className="gh-issue-status-btn" onClick={() => setEditing(false)}>Cancel</button>
                                                <button className="gh-comment-submit" onClick={saveEdit} disabled={!draft.title.trim() || !draft.description.trim()}>Save</button>
                                            </div>
                                        </>
                                    ) : (
                                        <p>{issue.description}</p>
                                    )}
                                </div>
                            </div>

                            {comments.length === 0 ? (
                                <div className="shared-empty-state">
                                    <p>No comments yet.</p>
                                </div>
                            ) : (
                                comments.map((c) => (
                                    <div className="gh-comment" key={c._id}>
                                        <div className="gh-comment-header">
                                            <div className="gh-comment-user">
                                                <div className="gh-comment-avatar">
                                                    {c.author?.userName?.[0]?.toUpperCase() || "?"}
                                                </div>
                                                <span className="gh-comment-username">
                                                    {c.author?.userName || "Unknown"}
                                                </span>
<span className="gh-comment-date">
                                            {new Date(c.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                    {user && (String(c.author?._id) === String(user._id) || isRepoOwner) && (
                                        <button className="gh-issue-status-btn" onClick={() => removeComment(c._id)}>Delete</button>
                                    )}
                                </div>
                                        <div className="gh-comment-body">
                                            <p>{c.content}</p>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="gh-comment-box">
                            <div className="gh-comment-box-tabs">
                                <button className="gh-comment-tab active">Write</button>
                                <button className="gh-comment-tab">Preview</button>
                            </div>
                            <textarea
                                className="gh-comment-textarea"
                                placeholder="Leave a comment"
                                value={comment}
                                onChange={(e) => setComment(e.target.value)}
                            />
                            <div className="gh-comment-box-footer">
                                <button
                                    className="gh-comment-submit"
                                    onClick={handleCommentSubmit}
                                    disabled={submitting || !comment.trim()}
                                >
                                    {submitting ? "Posting..." : "Comment"}
                                </button>
                            </div>
                        </div>
                    </div>

                    <aside className="gh-issue-sidebar">
                        <div className="gh-sidebar-section">
                            <span className="gh-sidebar-label">Assignee</span>
                            <div className="gh-sidebar-content">
                                {issue.assignee?.userName ? (
                                    <span className="gh-sidebar-user">
                                        {issue.assignee.userName}
                                    </span>
                                ) : (
                                    <span className="gh-sidebar-empty">None</span>
                                )}
                            </div>
                        </div>
                        <div className="gh-sidebar-section">
                            <span className="gh-sidebar-label">Labels</span>
                            <div className="gh-sidebar-content">
                                {issue.label ? (
                                    <span className="gh-issue-label">{issue.label}</span>
                                ) : (
                                    <span className="gh-sidebar-empty">None</span>
                                )}
                            </div>
                        </div>
                        <div className="gh-sidebar-section">
                            <span className="gh-sidebar-label">Progress</span>
                            <div className="gh-sidebar-content">
                                <span className={`gh-issue-status ${issue.status}`}>
                                    {isOpen ? "Open" : "Closed"}
                                </span>
                            </div>
                        </div>
                    </aside>
                </div>
            </div>
        </DashboardLayout>
    );
};

export default IssuePage;