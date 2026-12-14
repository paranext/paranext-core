---
description: Kick off a bet - turn an approved PRD into the pod's scopes, "How you'd know it works" notes, decisions and questions for the APM, grilling the pod on what the PRD leaves open. Pass the PRD (a claude.ai page link or a saved copy). e.g. /investigate-prd https://claude.ai/artifact/Wa9R4TNZqMNvkcSxkNMmMC
---

# Investigate PRD: kick off a bet

Turn the approved PRD at **$ARGUMENTS** into what a pod needs to start building: **scopes**, the
**"How you'd know it works" notes**, the **decisions** the PRD leaves to engineering, and the
**questions only the APM can answer**. The heart of the run is a grilling: you grill yourself
first, then the pod, a round at a time, on whatever the facts don't decide.

## Who runs it, and when

The pod that owns the bet, at or just after kickoff, both developers together where they can; an
APM who codes runs it with their support engineer. The way of working this serves is the Shape Up
build cycle, as the Lead Engineer's
[Paratext 10 Build Cycles](https://claude.ai/artifact/SGEu3xtLb7HptatoawaD4x) page sets it out (a
team page). The facts this command leans on, as of December 2026: a pod owns its PRD (its scopes, cuts, status and testing); a scope is a vertical slice that
works end to end; the hard and unknown parts go first; only the APM removes a must-have or changes
what one means; engineering doesn't estimate.

**What comes before it, and is not redone here.** The PRD page is made with the
`paratext-bet-pitch` skill, which already researched Paratext 9 and Paratext 10 from source, and
the Tech Lead's technical review sized it and listed rabbit holes. Read their results; check only
what they leave open or what a scope depends on.

**One team.** A single team works on all the repos involved (paranext-core, paratext-10-studio,
paratext-bible-extensions, paratext-bible-internal-extensions, and PT9's Paratext). Place work in
whatever repo is architecturally right; cross-repo work is not a risk to flag.

## Repo access

The checks read sibling checkouts of this repo — `Paratext` (PT9) and the PT10 repos. **The repos
root, `{ROOT}`, is the parent directory of this checkout** (`git rev-parse --show-toplevel`, up one
level), overridable with `PT_REPOS_ROOT`. Step 1 probes each with a `Glob`: zero entries or an
error means unreachable. If any is unreachable, stop and say which, with the paths probed and the
fix (`claude --add-dir {ROOT}`, or set `PT_REPOS_ROOT`), and ask whether to continue with the gaps
flagged. Never pin paths into the user's settings.

## Step 1: Prepare

1. **The PRD.** If `$ARGUMENTS` is empty, ask for it and stop. A claude.ai page link is read with
   the artifacts tools (`read_artifact`). If that fails — a team-only page read from a personal
   login — ask for a saved copy of the page (its HTML or text) and stop until given. A local file
   is read directly.
2. **The pod's notes folder.** Ask where the pod keeps its notes for this bet (the folder with its
   glossary and spikes), unless the user named it; create nothing outside it except a decision-log
   entry (Step 5). Everything this command writes goes there: the kickoff file
   `<notes>/<YYYY-MM-DD>-kickoff.md`, the glossary `<notes>/GLOSSARY.md`, and the questionnaire
   for the APM. If an earlier kickoff file exists, read it: `/prd-to-jira` may have recorded ticket
   keys in it, and they carry over (Step 6).
3. **What else the pod has.** Ask once, in one message, for what exists and is not yet in the
   conversation: the Tech Lead's review notes (implementer notes, rabbit holes), the PRD's
   `research.md`, the pod's spikes. Read what is given; work without what is not, and say so in
   the kickoff file.
4. **Repo access** — the probe above.
5. **Standards freshness.** Report in one line the oldest `Verified against paranext-core` stamp
   date and any unstamped surface, as [`/verify-standards`](verify-standards.md) describes; suggest
   running it when the date is older than about 30 days or a surface is unstamped. Don't run it.

## Step 2: Read the PRD

Dispatch `prd-interpreter` (`subagent_type: "prd-interpreter"`, `PRD_PATH:` the file or saved
copy). You get the must-haves as `NN-n` and nice-to-haves as `NTH-n` (the IDs every later table
uses), the no-gos, the aspect breakdown, the PRD's claims about Paratext 9 (`PC-n`), the decisions
already made in its decision log (a later row overrides an earlier one), its open points and open
technical questions, and `CLARIFICATION` items for gaps.

Sort everything still open into three piles, and keep them: **facts** (a true answer exists in
some repo or in Jira), **engineering decisions** (the pod's to make), **product decisions** (what a
must-have means, cutting one, anything a user would notice that the PRD doesn't settle — the
APM's). The test: *could someone who doesn't read code answer this?* Then it's product.

## Step 3: Check the facts

Investigate only what the PRD's own research and the Tech Lead's notes leave open, and what a
scope will depend on.

- **`pt10-reuse-scout`** always runs (`subagent_type: "pt10-reuse-scout"`): pass the PRD summary,
  the `NN`/`NTH` tables and the aspect breakdown. It finds what Paratext 10 already has to build
  on, and the existing `PT` Jira tickets for this bet.
- **`feature-mapper` then `pt9-archaeologist`**, only for Paratext 9 behaviour a scope depends on
  that the PRD's research did not verify — above all on a Replicate bet, where Paratext 9 is the
  spec. Group by distinct Paratext 9 source and investigate each once; pass the archaeologist its
  `PT9_MAP` and the `PC-n` claims that touch it.
- **One completeness critic**: "Name related existing behaviour this investigation missed: other
  product modes, startup and shutdown tasks, extension contributions (menus, settings, toolbars),
  notifications, in-flight pull requests, recently merged work, existing `PT` tickets. Return
  specific misses with evidence, or 'clean'." At most one follow-up dispatch for what it finds.

Each prompt ends with "Follow the instructions in your agent definition exactly. Return output in
the specified format." Every fact found moves from the facts pile into the answers; a fact nobody
can verify is stated as unknown in the kickoff file, never asked as a question.

## Step 4: Grill — yourself first, then the pod

This is grilling's design-tree method (the `grilling` skill in the `mattpocock-skills` plugin, if
installed; the method is all here). Its vocabulary half comes from the plugin's `domain-modeling`
skill.

**The tree.** For each must-have: which slice delivers it end to end, what is hard or unknown in
it, what it must not break, and which engineering decisions it rests on. Plus the decisions
between slices: what blocks what, what refactoring makes the rest easier. Work it in rounds: the
frontier is every question whose prerequisites are settled.

**Rule only what facts decide.** Answer a question yourself only when checked facts decide it —
the code, the PRD's decision log, the Tech Lead's notes, a written standard, a convention you
confirmed across the code — and record those facts with the answer. Alternatives the PRD or the
Tech Lead left open are not decided by facts. Anything you are not sure of goes to the pod.

**Grill the pod.** Ask the engineering decisions in rounds with `AskUserQuestion`: up to four
self-contained questions per call, in plain words (no code identifiers standing in for an
explanation), each with your recommended answer as the first option. A question that depends on
an unanswered one waits for the next round. An answer that opens new questions grows the tree.
The pod's answers are recorded verbatim.

**Product decisions are never ruled here** — not by you, not by the pod. They go to the APM
(Step 6). If a product answer would change a scope, the scope says what it waits on.

**Words as they settle.** When the pod and the PRD use a term two ways, or a vague one, propose
one word and say what it replaces; once agreed, add it to `<notes>/GLOSSARY.md` right away: the
term in bold, one or two sentences on what it means, and `_Avoid_:` the words it replaces. No
implementation detail in the glossary; product terms follow the PRD.

**Your own rulings, for sign-off.** Ask the pod last, in one question with the list inside it: one
plain line per ruling with the facts it rests on (rulings on the same fact may share a line), sign
off all or change the ones named. Silence is not sign-off; a ruling not signed off is a question
again.

The exception is a run where no one can answer (headless or scripted): rule nothing new, carry
every open question into the kickoff file marked unanswered, and say so at the top.

## Step 5: Slice the scopes

Scopes follow the tracer-bullet rules of the plugin's `to-tickets` skill:

- **A scope is a narrow but complete path through every layer it needs** — data, backend, API, UI,
  tests — never one layer of several features. A finished scope works and can be shown or tested
  on its own.
- **The hard and unknown parts first**, and any refactoring that makes the rest easier before the
  scopes that need it. A spike the pod still needs is its own item, first.
- **Blocking edges**: each scope names the scopes that must finish before it can start, or "none".
- **Coverage is the contract**: every `NN` is delivered by at least one scope (a gap means the
  slicing is wrong or the APM must be asked — say which); every `NTH` is inside a scope or listed
  "cut first".
- **An existing ticket is not a new scope.** One the scout found that already owns a scope's work
  is named in that scope: `Existing ticket: PT-XXXX (duplicate|overlap)`.
- **A wide mechanical change** (a rename across the code) is the exception: expand, migrate in
  batches, then contract, each its own item.
- **No time estimates**, anywhere.

Show the pod the slicing as a numbered list (title, blocked by, what a user can do once it's done)
and ask: is the granularity right, are the blocking edges real, should any merge or split? Iterate
until they approve it.

**Decisions with reasons that will outlive the bet** — hard to reverse, surprising without
context, a real trade-off — go in this repo's
[Architecture-Decisions.md](../../.context/standards/Architecture-Decisions.md), as its own rules
say. Everything else stays in the kickoff file.

## Step 6: Write the kickoff file and the APM questionnaire

Write `<notes>/<YYYY-MM-DD>-kickoff.md` (use `None.` for empty sections). Carry over from an
earlier kickoff file every `Parent ticket:`, `Tickets created earlier:` and `Run stopped` line,
directly above the new scope table, putting scope keys on one `Tickets created earlier:` line
rather than on the new rows (the scopes may have changed); `/prd-to-jira`'s next run starts its
search from them.

```markdown
# {Bet name}: kickoff

PRD: {link}  Notes: {what the Tech Lead's review, research and spikes contributed, or what was missing}

## 1. What the bet must do
| ID | Must-have (PRD wording) |
| NN-1 | … |
| ID | Nice-to-have |
| NTH-1 | … |
No-gos: {…}

## 2. Scopes
| # | Scope | Covers | Blocked by | Ticket |
| S-1 | {what a user can do once it's done, in plain words} | NN-1, NTH-2 | — | — |

**S-1 — {title}.** What it delivers end to end; what is hard or unknown in it; where it likely
lives (repo, area; file and symbol, not line numbers); existing code it builds on; what it leaves to
other scopes. `Existing ticket: …` where the scout found one.

## 3. How you'd know it works
For each must-have, short notes the pod tests a scope against. **For the pod only:** testers write
their own acceptance criteria without seeing these, so never copy them into a ticket or a shared
page.

## 4. Coverage
| Requirement | Scope(s) | Notes |

## 5. Decisions
- **Implementation decisions** — the pod's answers (verbatim, dated) and your signed-off rulings with
  their facts: what gets built or changed, interfaces, data, contracts.
- **Testing decisions** — where each scope is tested (the highest seam that exists, as few new seams
  as possible), what prior tests to follow; per the
  [Testing Guide](../../.context/standards/Testing-Guide.md).

## 6. Questions for the APM
One line each, pointing to the questionnaire.

## 7. What already exists
Paratext 10 code to build on; Paratext 9 behaviour verified here; existing `PT` tickets (key,
status, what they cover) or "None found" with the phrases searched, or "Not searched — no
Atlassian tools".
```

**The questionnaire for the APM**, when there are product questions:
`<notes>/<YYYY-MM-DD>-questions-for-<apm>.md`, in the plugin's `to-questionnaire` form: a purpose
line (what rides on the answers), From / To / how the answers will be used, one paragraph of
context for someone who wasn't in the room, how to answer (partial answers welcome), then the
questions, most important first, one idea each, a short "why this matters" only where a question
could be misread, and an answer space under each. Product language only. It is the pod's to send
(the PRD page's comments or the bet's thread); never post it.

## Step 7: Checkpoint

Present a short summary inline: the scope table, coverage, the decisions taken, the questions for
the APM, and where the files are. Ask the pod to sign off the scopes; iterate on changes. Decide
nothing on their behalf.

## Step 8: Tickets (optional)

When the pod wants `PT` tickets for the scopes, run [`/prd-to-jira`](prd-to-jira.md) on the
kickoff file — now or in a later session. Who turns scopes into tickets, and how cycles show on the
Jira board, is not yet settled team-wide; the pod decides for its bet.

## Error handling

- **No PRD** → ask (Step 1). **A PRD that isn't approved yet** → say so and ask whether to go on;
  the kickoff then rests on a moving PRD.
- **A Paratext 10 repo or Paratext 9 not checked out** → the owning agent degrades and reports what
  is missing; the kickoff file says so.
- **The investigation contradicts the bundled Paratext 9 inventory**
  (`.context/research/paratext-9-features/`) → say so in the kickoff file and correct the inventory
  in the same change.

## Agent status protocol

`prd-interpreter` ends with `DONE` / `DONE_WITH_CONCERNS` / `BLOCKED`; the investigation agents
with `DONE` / `DONE_WITH_CONCERNS` / `NEEDS_CONTEXT`. A `CLARIFICATION` or `NEEDS_CONTEXT` is a
fact to look up or a question for the grilling (Step 4), never a silent assumption. Any `BLOCKED`
→ stop and ask.
