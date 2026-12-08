import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import prisma from "../config/prisma.js";
import { ensureRepoStorageDir, getRepoRoot } from "../utils/repoStorage.js";
import { checkoutBranch, createBranch, createCommit, createMergeCommit, getBranchCommitId, getCommit, getWorkingTreeChanges, listBranches } from "../utils/repoVersion.js";

/*
 * Gives the demo repositories real files, commits and branches so the code
 * browser, commit history and the seeded pull requests work. Repository data
 * lives on local disk, so this runs on every start and skips any repository
 * that already has history.
 */

const readme = (name, summary) => `# ${name}\n\n${summary}\n\n## Getting started\n\n\`\`\`bash\nnpm install\nnpm start\n\`\`\`\n`;

const repos = {
  CommitHub: {
    owner: "sanjeevkumar",
    files: {
      "README.md": readme("CommitHub", "Git-style collaboration platform with repositories, issues, pull requests and reviews."),
      "package.json": JSON.stringify({ name: "commithub", private: true, scripts: { start: "node backend/server.js" } }, null, 2) + "\n",
      "backend/server.js": "import express from \"express\";\nimport repositories from \"./routes/repositories.js\";\n\nconst app = express();\napp.use(express.json());\napp.use(\"/api/repositories\", repositories);\n\napp.listen(process.env.PORT || 5001);\n",
      "backend/routes/repositories.js": "import { Router } from \"express\";\n\nconst router = Router();\n\nrouter.get(\"/\", (req, res) => res.json([]));\n\nexport default router;\n",
      "docs/ARCHITECTURE.md": "# Architecture\n\nReact frontend, Express API, PostgreSQL for records and a file store for repository content.\n"
    },
    branches: [
      { name: "development", message: "Add CI workflow", author: "sanjeevkumar", files: { ".github/workflows/ci.yml": "name: CI\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm test\n" } },
      { name: "feature/health", message: "Add PostgreSQL readiness checks", author: "sanjeevkumar", mergeToMain: "Merge pull request #1 from feature/health", files: { "backend/routes/health.js": "import { Router } from \"express\";\nimport prisma from \"../config/prisma.js\";\n\nconst router = Router();\n\nrouter.get(\"/ready\", async (req, res) => {\n  await prisma.$queryRaw`SELECT 1`;\n  res.json({ status: \"ready\" });\n});\n\nexport default router;\n" } },
      { name: "docs/deployment", message: "Document deployment configuration", author: "alexmorgan", files: { "docs/DEPLOYMENT.md": "# Deployment\n\nSet DATABASE_URL, JWT_SECRET and CORS_ORIGIN, then run the Prisma migrations before starting the API.\n" } }
    ]
  },
  "commithub-frontend": {
    owner: "sanjeevkumar",
    files: {
      "README.md": readme("commithub-frontend", "React and Vite frontend for the collaboration platform."),
      "package.json": JSON.stringify({ name: "commithub-frontend", private: true, scripts: { dev: "vite", build: "vite build" } }, null, 2) + "\n",
      "src/main.jsx": "import { createRoot } from \"react-dom/client\";\nimport App from \"./App.jsx\";\n\ncreateRoot(document.getElementById(\"root\")).render(<App />);\n",
      "src/App.jsx": "export default function App() {\n  return <main>Branchline</main>;\n}\n"
    },
    branches: [
      { name: "feature/ui-refresh", message: "Add design tokens", author: "sanjeevkumar", files: { "src/theme.css": ":root {\n  --accent: #2447f0;\n  --bg: #ffffff;\n}\n" } }
    ]
  },
  aevor: {
    owner: "sanjeevkumar",
    files: {
      "README.md": readme("aevor", "High-performance API gateway written in Go."),
      "go.mod": "module github.com/example/aevor\n\ngo 1.22\n",
      "main.go": "package main\n\nimport (\n\t\"log\"\n\t\"net/http\"\n)\n\nfunc main() {\n\tlog.Fatal(http.ListenAndServe(\":8080\", NewRouter()))\n}\n",
      "router.go": "package main\n\nimport \"net/http\"\n\nfunc NewRouter() http.Handler {\n\tmux := http.NewServeMux()\n\tmux.HandleFunc(\"/healthz\", func(w http.ResponseWriter, r *http.Request) {\n\t\tw.Write([]byte(\"ok\"))\n\t})\n\treturn mux\n}\n"
    },
    branches: []
  },
  "task-manager": {
    owner: "alexmorgan",
    files: {
      "README.md": readme("task-manager", "Task management API with projects and team collaboration."),
      "src/tasks.js": "export const listTasks = (tasks, { page = 1, limit = 20 } = {}) =>\n  tasks.slice((page - 1) * limit, page * limit);\n"
    },
    branches: [
      { name: "development", message: "Add changelog", author: "alexmorgan", files: { "CHANGELOG.md": "# Changelog\n\n## Unreleased\n\n- Project and team endpoints\n" } },
      { name: "feature/cursor-pagination", message: "Implement cursor pagination", author: "emmawilson", files: { "src/tasks.js": "export const listTasks = (tasks, { after, limit = 20 } = {}) => {\n  const start = after ? tasks.findIndex((task) => task.id === after) + 1 : 0;\n  const page = tasks.slice(start, start + limit);\n  return { items: page, nextCursor: page.length === limit ? page[page.length - 1].id : null };\n};\n" } }
    ]
  },
  "ml-playground": {
    owner: "priyasharma",
    files: {
      "README.md": readme("ml-playground", "Machine learning experiments and model evaluation."),
      "requirements.txt": "numpy\nscikit-learn\n",
      "train.py": "from sklearn.datasets import load_iris\nfrom sklearn.linear_model import LogisticRegression\n\nX, y = load_iris(return_X_y=True)\nmodel = LogisticRegression(max_iter=200).fit(X, y)\nprint(f\"accuracy: {model.score(X, y):.3f}\")\n"
    },
    branches: [
      { name: "experiments", message: "Add baseline experiment", author: "priyasharma", files: { "experiments/baseline.py": "print(\"baseline\")\n" } }
    ]
  },
  "chat-server": {
    owner: "danielchen",
    files: {
      "README.md": readme("chat-server", "Real-time chat server with rooms and presence."),
      "src/presence.js": "export const reconnect = (connect) => connect();\n",
      "src/server.js": "import { WebSocketServer } from \"ws\";\n\nnew WebSocketServer({ port: 8081 });\n"
    },
    branches: [
      { name: "feature/typing", message: "Add typing indicators", author: "danielchen", files: { "src/typing.js": "export const typing = new Set();\n" } },
      { name: "fix/reconnect", message: "Add bounded reconnect retries", author: "danielchen", files: { "src/presence.js": "export const reconnect = async (connect, retries = 5) => {\n  for (let attempt = 0; attempt < retries; attempt += 1) {\n    try {\n      return await connect();\n    } catch {\n      await new Promise((resolve) => setTimeout(resolve, 2 ** attempt * 100));\n    }\n  }\n  throw new Error(\"Unable to reconnect\");\n};\n" } }
    ]
  },
  "ecommerce-api": {
    owner: "emmawilson",
    files: {
      "README.md": readme("ecommerce-api", "E-commerce API for products, carts and orders."),
      "src/products.js": "export const products = [{ id: 1, name: \"Notebook\", price: 12 }];\n"
    },
    branches: [
      { name: "dev", message: "Add cart module", author: "emmawilson", files: { "src/cart.js": "export const addToCart = (cart, product) => [...cart, product];\n" } }
    ]
  }
};

const writeFiles = async (root, files) => {
  for (const [relative, content] of Object.entries(files)) {
    const target = path.join(root, ...relative.split("/"));
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content);
  }
};

const main = async () => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");

  const users = new Map(
    (await prisma.user.findMany({ select: { id: true, userName: true, email: true, name: true } }))
      .map((user) => [user.userName, user])
  );
  const authorOf = (userName) => ({ name: users.get(userName).userName, email: users.get(userName).email });

  let seeded = 0;
  for (const [name, spec] of Object.entries(repos)) {
    const owner = users.get(spec.owner);
    const repo = owner && await prisma.repository.findFirst({ where: { name, owner: owner.id } });
    if (!repo) continue;

    const root = getRepoRoot(repo.owner, repo.id);
    await ensureRepoStorageDir(repo.owner, repo.id);

    let branches = (await listBranches(root)).branches;
    let mainBranch = branches.find((branch) => branch.name === "main");
    await checkoutBranch(root, "main");

    if (!mainBranch?.commitId) {
      await writeFiles(root, spec.files);
      await createCommit(root, { message: "Initial commit", author: authorOf(spec.owner) });
    }

    for (const branch of spec.branches) {
      branches = (await listBranches(root)).branches;
      const mainHead = branches.find((item) => item.name === "main")?.commitId || null;
      let branchState = branches.find((item) => item.name === branch.name);

      if (!branchState) {
        await createBranch(root, branch.name);
        branchState = { name: branch.name, commitId: mainHead };
      }

      // A branch that still points at main was created before an interrupted
      // seed. Resume it; leave branches with their own commits untouched.
      const hasBranchCommit = Boolean(branchState.commitId && branchState.commitId !== mainHead);
      if (!hasBranchCommit) {
        await checkoutBranch(root, branch.name);
        await writeFiles(root, branch.files);
        const branchChanges = await getWorkingTreeChanges(root);
        if (branchChanges.length > 0) {
          await createCommit(root, { message: branch.message, author: authorOf(branch.author) });
        }
      }

      if (branch.mergeToMain) {
        await checkoutBranch(root, branch.name);
        const sourceCommitId = await getBranchCommitId(root, branch.name);
        const targetCommitId = await getBranchCommitId(root, "main");
        let mergeCommit = null;
        let current = targetCommitId;

        // Find an existing merge on main so a restarted seed does not create
        // another merge commit for the same demo pull request.
        while (current) {
          const commit = await getCommit(root, current);
          if (!commit) break;
          const parents = commit.parents || (commit.parent ? [commit.parent] : []);
          if (parents.includes(sourceCommitId)) {
            mergeCommit = commit;
            break;
          }
          current = parents[0] || null;
        }

        if (!mergeCommit) {
          mergeCommit = await createMergeCommit(root, {
            message: branch.mergeToMain,
            author: authorOf(branch.author),
            parents: [targetCommitId, sourceCommitId],
            targetBranch: "main"
          });
        }

        await prisma.pullRequest.updateMany({
          where: {
            repository: repo.id,
            number: 1,
            sourceBranch: branch.name,
            targetBranch: "main"
          },
          data: {
            mergeSourceCommitId: sourceCommitId,
            mergeCommitId: mergeCommit.id
          }
        });
      }

      await checkoutBranch(root, "main");
    }

    const finalBranches = (await listBranches(root)).branches.map((branch) => branch.name);
    await prisma.repository.update({
      where: { id: repo.id },
      data: { branches: finalBranches }
    });
    seeded += 1;
  }

  console.log(`DEMO_CONTENT_SEEDED=${seeded}`);
};

main()
  .catch((error) => {
    console.error("Demo content seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
