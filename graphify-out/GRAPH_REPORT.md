# Graph Report - oracle-oca-ocp-study  (2026-12-05)

## Corpus Check
- 58 files · ~14,556 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .ponytail 1)

## Summary
- 254 nodes · 378 edges · 39 communities (16 shown, 23 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d30cf0a0`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Quiz.tsx
- package.json
- quiz-logic.ts
- steps
- merge.py
- deploy.yml
- AdminImport.tsx
- Ponytail Help
- tsconfig.json
- Viết bài học Oracle (OCA/OCP 19c)
- ponytail-audit/SKILL.md
- Ponytail Gain
- ponytail-review/SKILL.md
- Ponytail
- Viết lab thực hành
- ponytail-debt/SKILL.md
- env.d.ts
- CLAUDE.md
- .claude/CLAUDE.md
- site-dev/SKILL.md
- decisions.md
- README.md
- docs/index.mdx

## God Nodes (most connected - your core abstractions)
1. `Quiz()` - 23 edges
2. `ExamSim()` - 11 edges
3. `loadProgress()` - 11 edges
4. `isCorrect()` - 10 edges
5. `score()` - 9 edges
6. `saveProgress()` - 9 edges
7. `syncProgress()` - 9 edges
8. `pushProgress()` - 9 edges
9. `react` - 8 edges
10. `Ponytail Help` - 8 edges

## Surprising Connections (you probably didn't know these)
- `Ngân hàng câu hỏi` --references--> `topic()`  [INFERRED]
  .claude/skills/question-bank/SKILL.md → scripts/parse-dumps/merge.py
- `pick()` --indirect_call--> `q()`  [INFERRED]
  src/components/ExamSim.tsx → src/components/quiz-logic.test.ts
- `PracticePage()` --calls--> `Quiz()`  [EXTRACTED]
  src/components/PracticePage.tsx → src/components/Quiz.tsx
- `Quiz()` --calls--> `loadBank()`  [EXTRACTED]
  src/components/Quiz.tsx → src/components/banks.ts
- `Quiz()` --calls--> `emptyProgress()`  [EXTRACTED]
  src/components/Quiz.tsx → src/components/quiz-logic.ts

## Import Cycles
- None detected.

## Communities (39 total, 23 thin omitted)

### Community 0 - "Quiz.tsx"
Cohesion: 0.13
Nodes (28): ExamSim(), need(), pick(), fmt(), Props, DOUBT, FLAG_LABEL, fmt() (+20 more)

### Community 1 - "package.json"
Cohesion: 0.08
Nodes (29): dependencies, astro@^7.4.14, @astrojs/markdown-remark@^7.3.10, @astrojs/react@^7.1.9, @astrojs/starlight@^0.43.2, react@^19.3.1, react-dom@^19.3.1, @supabase/supabase-js@^2.120.0 (+21 more)

### Community 2 - "quiz-logic.ts"
Cohesion: 0.18
Nodes (16): loadBank(), emptyProgress(), loadProgress(), Option, Progress, saveProgress(), RoadmapTracker(), toggle() (+8 more)

### Community 3 - "steps"
Cohesion: 0.09
Nodes (23): steps, environment, if, needs, runs-on, steps, BASE_PATH, PUBLIC_SUPABASE_ANON_KEY (+15 more)

### Community 4 - "merge.py"
Cohesion: 0.17
Nodes (9): Ngân hàng câu hỏi, main(), norm(), sig(), topic(), clean_lines(), finalize(), norm() (+1 more)

### Community 5 - "deploy.yml"
Cohesion: 0.12
Nodes (16): runs-on, concurrency, cancel-in-progress, group, jobs, build, name, on (+8 more)

### Community 6 - "AdminImport.tsx"
Cohesion: 0.21
Nodes (9): react, @supabase/supabase-js, AdminImport(), Importer(), AuthGate(), PracticePage(), KEY, supabase (+1 more)

### Community 7 - "Ponytail Help"
Cohesion: 0.22
Nodes (8): Band (Claude Code), Configure Default Mode, Deactivate, Levels, More, Ponytail Help, Skills, Update

### Community 8 - "tsconfig.json"
Cohesion: 0.25
Nodes (7): astro/tsconfigs/strict, compilerOptions, jsx, jsxImportSource, exclude, extends, include

### Community 9 - "Viết bài học Oracle (OCA/OCP 19c)"
Cohesion: 0.29
Nodes (6): Cấu trúc bài học (lessons), Frontmatter, Quy tắc chung, Trang mô hình (architectures) và tuning, Trang sổ tay lệnh (commands), Viết bài học Oracle (OCA/OCP 19c)

### Community 10 - "ponytail-audit/SKILL.md"
Cohesion: 0.40
Nodes (4): 1. Map first, 2. Look for, 3. Check before you report, 4. Output

### Community 11 - "Ponytail Gain"
Cohesion: 0.40
Nodes (4): Boundaries, Honesty boundary, Ponytail Gain, Scoreboard

### Community 12 - "ponytail-review/SKILL.md"
Cohesion: 0.40
Nodes (4): 1. Understand first, 2. Look for, 3. Check before you report, 4. Output

### Community 13 - "Ponytail"
Cohesion: 0.40
Nodes (4): Before you write, Levels, Ponytail, The smallest complete change

### Community 14 - "Viết lab thực hành"
Cohesion: 0.50
Nodes (3): Frontmatter và khung, Quy tắc, Viết lab thực hành

### Community 15 - "ponytail-debt/SKILL.md"
Cohesion: 0.50
Nodes (3): Boundaries, Output, Scan

## Knowledge Gaps
- **1 isolated node(s):** `astro/tsconfigs/strict`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 130 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `AdminImport.tsx` to `Quiz.tsx`, `package.json`, `quiz-logic.ts`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **What connects `astro/tsconfigs/strict` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Quiz.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13015873015873017 - nodes in this community are weakly interconnected._
- **Why does `Quiz()` connect `Quiz.tsx` to `quiz-logic.ts`, `AdminImport.tsx`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.0784313725490196 - nodes in this community are weakly interconnected._
- **Should `steps` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Should `deploy.yml` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._