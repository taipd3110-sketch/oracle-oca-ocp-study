## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

## Project workflow

- Read `docs/decisions.md` first. Agent roles live in `.claude/agents/`, project skills in `.claude/skills/` (oracle-lesson, oracle-lab, question-bank, site-dev, graphify, ponytail and its ponytail-* companions).
- Stack: Astro + Starlight static site on GitHub Pages (`.github/workflows/deploy.yml`), Supabase for login, question banks and progress (`supabase/schema.sql`). See the site-dev skill.
- Task board: `docs/board.md`. Each agent writes its result report to `docs/reports/<agent>.md` (files changed, open issues, handoff notes for the next agent) instead of pasting long text; other agents read those reports rather than re-exploring.
- Only write inside the paths your task assigns. Do not commit; the coordinator reviews and commits.
- Never put question-bank content (`public/dump/`, `raw/`) into public pages, docs, git or `dist/`; banks live only in the Supabase `question_banks` table.
