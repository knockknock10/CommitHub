import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
    CheckIcon,
    CloseIcon,
    GitMergeIcon
} from "../ui/icons";
import {
    fetchPullRequest,
    closePullRequest,
    reopenPullRequest,
    mergePullRequest,
    addPullRequestComment,
    fetchPullRequestReviews,
    submitPullRequestReview
} from "../../api/repositoryApi";
import "../../styles/pullRequestComponents.css";
import { useAuth } from "../../context/AuthContext";

const PullRequestDetails = ({ repository, isOwner }) => {
    const { number } = useParams();
    const { user } = useAuth();
    const [pr, setPr] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [comment, setComment] = useState("");
    const [busy, setBusy] = useState(false);
    const [posting, setPosting] = useState(false);
    const [actionError, setActionError] = useState("");
    const [reviews, setReviews] = useState([]);
    const [reviewLoading, setReviewLoading] = useState(true);
    const [reviewError, setReviewError] = useState("");
    const [reviewSubmitting, setReviewSubmitting] = useState(false);
    const reviewSubmittingRef = useRef(false);
    const [reviewState, setReviewState] = useState("approved");
    const [reviewText, setReviewText] = useState("");

    const loadReviews = useCallback(async (isCurrent = () => true) => {
        setReviewLoading(true);
        setReviewError("");
        try {
            const data = await fetchPullRequestReviews(repository._id, number);
            if (isCurrent()) {
                setReviews(Array.isArray(data) ? data : data.reviews || []);
            }
        } catch (err) {
            if (isCurrent()) {
                setReviewError(err.response?.data?.message || "Failed to load reviews.");
            }
        } finally {
            if (isCurrent()) setReviewLoading(false);
        }
    }, [repository._id, number]);

    const handleReview = async () => {
        if (reviewSubmittingRef.current) return;
        reviewSubmittingRef.current = true;
        setReviewSubmitting(true);
        setActionError("");
        try {
            await submitPullRequestReview(repository._id, number, { state: reviewState, comment: reviewText });
            setReviewText("");
            await loadReviews();
        } catch (err) {
            setActionError(err.response?.data?.message || "Failed to submit review.");
        } finally {
            reviewSubmittingRef.current = false;
            setReviewSubmitting(false);
        }
    };

    const loadPR = useCallback(async (isCurrent = () => true) => {
        setLoading(true);
        setError("");
        try {
            const data = await fetchPullRequest(repository._id, number);
            if (isCurrent()) setPr(data);
        } catch (err) {
            if (isCurrent()) setError(err.response?.data?.message || "Failed to load pull request.");
        } finally {
            if (isCurrent()) setLoading(false);
        }
    }, [repository._id, number]);

    useEffect(() => {
        let current = true;
        setPr(null);
        setReviews([]);
        setReviewError("");
        setActionError("");
        loadPR(() => current);
        loadReviews(() => current);
        return () => {
            current = false;
        };
    }, [loadPR, loadReviews]);

    const handleStatusToggle = async () => {
        setBusy(true);
        setActionError("");
        try {
            if (pr.status === "open") {
                await closePullRequest(repository._id, number);
            } else {
                await reopenPullRequest(repository._id, number);
            }
            await loadPR();
        } catch (err) {
            setActionError(err.response?.data?.message || "Failed to update pull request.");
        } finally {
            setBusy(false);
        }
    };

    const handleMerge = async () => {
        setBusy(true);
        setActionError("");
        try {
            await mergePullRequest(repository._id, number);
            await loadPR();
        } catch (err) {
            setActionError(err.response?.data?.message || "Failed to merge pull request.");
        } finally {
            setBusy(false);
        }
    };

    const handleCommentSubmit = async () => {
        if (!comment.trim()) return;
        setPosting(true);
        setActionError("");
        try {
            await addPullRequestComment(repository._id, number, {
                content: comment
            });
            setComment("");
            await loadPR();
        } catch (err) {
            setActionError(err.response?.data?.message || "Failed to post comment.");
        } finally {
            setPosting(false);
        }
    };

    if (loading) return <div className="shared-loading"><p>Loading pull request...</p></div>;
    if (error && !pr) return <div className="shared-error"><p>{error}</p><button className="state-btn" onClick={() => loadPR()}>Retry</button></div>;
    if (!pr) return <div className="shared-error"><p>Pull request not found.</p></div>;

    const author = pr.author?.userName || "Unknown";
    const isOpen = pr.status === "open";
    const isPrAuthor = Boolean(user && String(pr.author?._id) === String(user._id));

    return (
        <div className="gh-pr-details">
            <div className="gh-pr-header">
                <div className="gh-pr-header-title">
                    <h1 className="gh-pr-title">#{pr.number} {pr.title}</h1>
                    <div className="gh-pr-header-meta">
                        <span className="gh-pr-meta-item">
                            <Link to={`/profile/${pr.author?._id}`} className="repo-link">{author}</Link>
                            {" "}wants to merge <span className="mono">{pr.sourceBranch}</span> into{" "}
                            <span className="mono">{pr.targetBranch}</span>
                        </span>
                    </div>
                </div>
                <div className="gh-pr-header-actions">
                    <button className={`gh-pr-status-btn ${pr.status}`}>{pr.status}</button>
                    {isOwner && isOpen && (
                        <button className="gh-pr-merge-btn" onClick={handleMerge} disabled={busy}>
                            <GitMergeIcon size={14} /> Merge pull request
                        </button>
                    )}
                    {isOwner && (
                        <button className="gh-pr-close-btn" onClick={handleStatusToggle} disabled={busy}>
                            {isOpen
                                ? <><CloseIcon size={14} /> Close</>
                                : <><CheckIcon size={14} /> Reopen</>}
                        </button>
                    )}
                </div>
            </div>

            {actionError && <div className="shared-error"><p>{actionError}</p></div>}

            <div className="gh-pr-main">
                <div className="gh-pr-conversation">
                    <div className="gh-pr-timeline">
                        <div className="gh-pr-event main-event">
                            <div className="gh-pr-event-header">
                                <div className="gh-pr-event-user">
                                    <div className="gh-avatar">{author[0]?.toUpperCase()}</div>
                                    <span className="gh-user-name">{author}</span>
                                    <span className="gh-event-action">opened this pull request</span>
                                    <span className="gh-event-time">{new Date(pr.createdAt).toLocaleDateString()}</span>
                            </div>
                        </div>
                            <div className="gh-pr-event-body">
                                <p>{pr.description || "No description provided."}</p>
                            </div>
                        </div>

                        {(pr.comments || []).map((c) => (
                            <div className="gh-pr-comment" key={c._id}>
                                <div className="gh-pr-comment-header">
                                    <div className="gh-pr-comment-user">
                                        <div className="gh-avatar">{c.user?.userName?.[0]?.toUpperCase()}</div>
                                        <span className="gh-user-name">{c.user?.userName || c.author?.userName || "Unknown"}</span>
                                        <span className="gh-event-time">{new Date(c.createdAt).toLocaleDateString()}</span>
                                    </div>
                                </div>
                                <div className="gh-pr-comment-body">
                                    <p>{c.content}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="gh-pr-comment-box">
                        <div className="gh-comment-box-tabs">
                            <button className="gh-comment-tab active">Write</button>
                        </div>
                        <textarea
                            className="gh-comment-textarea"
                            placeholder="Leave a comment..."
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                        />
                        <div className="gh-comment-box-footer">
                            <button
                                className="gh-comment-submit"
                                onClick={handleCommentSubmit}
                                disabled={posting || !comment.trim()}
                            >
                                {posting ? "Posting..." : "Comment"}
                            </button>
                        </div>
                    </div>
                </div>

                <aside className="gh-pr-sidebar">
                    <div className="gh-pr-sidebar-section">
                        <span className="gh-sidebar-label">Reviewers</span>
                        <div className="gh-sidebar-content">
                            {reviewLoading && <span className="gh-sidebar-empty">Loading reviews…</span>}
                            {reviewError && <span className="gh-review-error" role="alert">{reviewError}</span>}
                            {!reviewLoading && !reviewError && reviews.length === 0 && <span className="gh-sidebar-empty">None</span>}
                            {reviews.map((r) => (
                                <div key={r._id || r.id}>
                                    {r.reviewer?.userName || r.author?.userName || "Reviewer"}: {String(r.state).replace("_", " ")}
                                    {r.stale && <span className="gh-review-stale">Stale</span>}
                                    {r.comment ? ` – ${r.comment}` : ""}
                                </div>
                            ))}
                        </div>
                        {isOpen && !isPrAuthor && (
                            <div className="gh-sidebar-content">
                                <select className="gh-comment-textarea" aria-label="Review type" value={reviewState} onChange={(e) => setReviewState(e.target.value)}>
                                    <option value="approved">Approve</option>
                                    <option value="changes_requested">Request changes</option>
                                    <option value="commented">Comment</option>
                                </select>
                                <textarea className="gh-comment-textarea" aria-label="Review comment" placeholder="Review comment (optional)" value={reviewText} onChange={(e) => setReviewText(e.target.value)} />
                                <button className="gh-comment-submit" onClick={handleReview} disabled={reviewSubmitting}>{reviewSubmitting ? "Submitting…" : "Submit review"}</button>
                            </div>
                        )}
                    </div>
                    <div className="gh-pr-sidebar-section">
                        <span className="gh-sidebar-label">Assignees</span>
                        <div className="gh-sidebar-content"><span className="gh-sidebar-empty">None</span></div>
                    </div>
                    <div className="gh-pr-sidebar-section">
                        <span className="gh-sidebar-label">Branches</span>
                        <div className="gh-sidebar-content">
                            <span className="mono">{pr.sourceBranch}</span> →{" "}
                            <span className="mono">{pr.targetBranch}</span>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
};

export default PullRequestDetails;