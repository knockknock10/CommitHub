import { useState } from "react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Input from "../ui/Input";
import Textarea from "../ui/Textarea";

const FileEditorModal = ({ isOpen, onClose, onSave, file }) => {
    const isEdit = Boolean(file?.path);
    const [path, setPath] = useState(file?.path || file?.folder || "");
    const [content, setContent] = useState(file?.content || "");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    const submit = async (event) => {
        event.preventDefault();
        const cleanPath = path.trim().replace(/^\/+/, "");
        if (!cleanPath || cleanPath.endsWith("/")) {
            setError("Enter a file path such as src/index.js.");
            return;
        }
        setSaving(true);
        setError("");
        try {
            await onSave(cleanPath, content);
        } catch (err) {
            setError(err.response?.data?.message || err.message || "Could not save the file.");
            setSaving(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={isEdit ? `Edit ${file.path}` : "New file"}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button type="submit" form="file-editor-form" loading={saving}>
                        {isEdit ? "Save changes" : "Create file"}
                    </Button>
                </>
            }
        >
            <form id="file-editor-form" onSubmit={submit}>
                {!isEdit && (
                    <Input
                        id="file-path"
                        label="Path"
                        value={path}
                        onChange={(e) => setPath(e.target.value)}
                        placeholder="src/index.js"
                        autoFocus
                    />
                )}
                <Textarea
                    id="file-content"
                    label="Content"
                    rows={14}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    spellCheck={false}
                />
                {error && <p role="alert" style={{ color: "var(--danger)", marginTop: "var(--space-sm)" }}>{error}</p>}
            </form>
        </Modal>
    );
};

export default FileEditorModal;
