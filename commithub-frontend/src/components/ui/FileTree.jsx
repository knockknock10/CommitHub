import { useState } from "react";
import { ChevronRightIcon, FolderIcon, FileIcon } from "./icons";
import "./FileTree.css";

const STATUS = { added: "A", modified: "M" };

const Branch = ({ nodes, depth, role }) => (
    <ul role={role} className="ft-list">
        {nodes.map((node) => (
            <Node key={node.name} node={node} depth={depth} />
        ))}
    </ul>
);

const Node = ({ node, depth }) => {
    const isFolder = node.type === "folder";
    const [open, setOpen] = useState(Boolean(node.open));

    return (
        <li role="treeitem" aria-expanded={isFolder ? open : undefined}>
            <button
                type="button"
                className={`ft-row${node.active ? " ft-active" : ""}`}
                style={{ paddingLeft: 8 + depth * 16 }}
                onClick={() => isFolder && setOpen((value) => !value)}
            >
                <span className={`ft-caret${open ? " ft-caret-open" : ""}`}>
                    {isFolder && <ChevronRightIcon size={12} />}
                </span>
                {isFolder ? <FolderIcon size={15} /> : <FileIcon size={15} />}
                <span className="ft-name">{node.name}</span>
                {node.status && (
                    <span className={`ft-status ft-${node.status}`}>{STATUS[node.status]}</span>
                )}
            </button>
            {isFolder && open && <Branch nodes={node.children} depth={depth + 1} role="group" />}
        </li>
    );
};

const FileTree = ({ nodes, label }) => (
    <div className="ft" aria-label={label}>
        <Branch nodes={nodes} depth={0} role="tree" />
    </div>
);

export default FileTree;
