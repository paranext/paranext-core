---
description: Create PT tickets for a pod's scopes from its /investigate-prd kickoff file, in the shape the pod picks each run. Pass the kickoff file. e.g. /prd-to-jira <notes folder>/2027-01-04-kickoff.md
---

# PRD to Jira

Turn the pod's kickoff file at **$ARGUMENTS** (written by `/investigate-prd`) into `PT` tickets,
one per scope, under a parent — unless a ticket for that scope already exists, which step 2
finds. The pod runs it, when it wants tickets for its scopes. As of December 2026, who does this
and how cycles show on the Jira board is not settled team-wide, so the pod picks the shape every
run (step 2). This needs the Atlassian MCP server (Jira tools) from the start, because the search
for existing tickets shapes the drafts: if Jira isn't connected, say so — "Jira isn't connected;
connect the Atlassian tools and rerun" — and stop.

## Preconditions

- If `$ARGUMENTS` is empty, ask for the kickoff file and stop until provided.
- The kickoff file lives in the pod's notes folder. Follow that folder's own rules, as
  `/investigate-prd` Step 1 describes: pull before reading where they say so — a failed pull
  stops the run, before any Jira call. Where they say to commit and push, commit and push only
  that file, **once when the run ends and once when it stops** (that commit carries the
  `Run stopped` line); never between a ticket's create and its fill. Where there are no rules,
  commit nothing.
- **A git failure never stops Jira work.** A failed commit or push, or a conflict with a
  teammate's change, is reported and left for the pod: never resolve it yourself. The keys are
  already in the local file; the report says they exist only in the local copy until it is pushed,
  which a teammate who continues the work needs first.
- Read it. Unless it is an older brief (next bullet), it must have a **Scopes** and a **Coverage** section (match by title) and a `Status:`
  line. If a section is missing, stop: the kickoff hasn't been through `/investigate-prd` — finish
  that first. If the status is not `Scopes signed off`, say so and ask whether to go on.
- An older `/investigate-prd` brief works too: its **Proposed work items** are the scopes, its
  **Requirement coverage** the coverage, its **Questions for the product owner** the questions for
  the APM, and its **What already exists** section (with its §2 **Jira** line, where it has one) the
  existing tickets. It has no status line, so ask. It has no
  `Waits on:` markers either: point at each still-open item under **Questions for the product
  owner** whose answer would change a work item's boundaries (not just details inside one), and
  confirm before creating anything.
- A scope with a `Waits on: Q-n` whose question (under **Questions**, for the APM) is still open: point
  at it and confirm the pod really wants that scope's ticket now. Questions that only affect details
  inside a scope are fine — carry them into that scope's description.

## Target shape

Every ticket follows the `jira-creation` skill's
[Writing tickets people can read](../skills/jira-creation/SKILL.md#writing-tickets-people-can-read)
rules — a plain title, a `**Summary** —` paragraph on top, then the complete detail. The
readable top is in addition to the detail below, never a replacement for it.

**Every ticket has a parent.** The pod picks one of two shapes in step 2:

- **A ticket per scope under an existing parent** — the bet's epic, or an existing ticket that
  already stands for the whole bet. Under an Epic the children are standard **Combined** issues;
  under a standard-level ticket (Combined, Dev Task, UX Task, Bug) they are **Sub-tasks**. This
  is the run's **existing-parent mode**.
- **A new parent with a Sub-task per scope** — a new **Combined** issue for the bet, its children
  Sub-tasks. The new Combined needs a parent too: ask which epic it goes under, offering the epics
  step 2 found. If the pod names none, stop and ask; never create it parentless. The epic gets the
  same read and checks as a candidate parent in step 2 — it must be an Epic (`hierarchyLevel` `1`)
  and not in the Done category — and the gate shows its status.

**What each ticket holds:**

- **A new parent** — project `PT`, issue type **Combined** (the shared UX+Dev work-item type).
  Title: the bet in the team's persona style (e.g. `Donna zooms in and out on the pane she's
  working in`). Description: the Summary paragraph, the PRD's problem statement (the kickoff
  file's `Problem:` line, quoted), a link to the PRD that the team can open (if the PRD exists only
  on the user's machine, ask for a shared link — never post a local path), and the must-haves
  table: `# | Requirement | Jira Ticket(s) | Related Nice-To-Haves`.
- **One child per scope.** Title: `<Area>: <what changes, in plain words>` (the scope's title,
  rewritten to that rule if it isn't already). Description: the Summary paragraph, then these
  sections in order:
  - **User Story** — persona-framed, naming in words the requirements it serves, with their IDs
    in brackets: `…so the zoom level she set survives a restart (NN-3)`. For a spike, refactor or
    condition row, it names the must-have it serves instead of a persona ("So that NN-1 can ship,
    …").
  - **Description** — what a user can do once it's done, what it delivers end to end, and what it
    leaves to other scopes.
  - **Implementation Ideas** — the concrete pointers from the kickoff file (file and function or
    symbol, not line numbers; existing components/services to reuse; what already exists vs.
    what's new).
  - **Testing Ideas** — write "Left for the testers, who write their own acceptance criteria." The
    pod's "How you'd know it works" notes never go into Jira: testers write their criteria without
    seeing them.
  - **Definition of Done** — the scope's "what a user can do once it's done", stated so it can be
    checked.
  - **Dependencies** — blocks / depends on / can run in parallel with, naming sibling tickets by
    title, plus the requirements it serves, written out.
- **Never include time estimates.** No assignee, no status transitions — leave Jira defaults.
  (The only status change the flow can cause is the one a user-approved conversion makes, which the
  skill lists at the approval step.)

## Steps

1. **Resolve the target.** Site `paratextstudio.atlassian.net`, project `PT`. Verify the issue
   types with the issue-type metadata operation (see the skill's Process step 5) — expect
   **Combined** and **Sub-task**; if the names differ, show the user what exists and ask before
   proceeding.
2. **Find existing tickets, ask the shape, then propose actions.**

   **Search.** Start from the kickoff file's existing `PT` tickets (its **What already exists**
   section) and any `Existing ticket:` notes on its scopes, but re-run the search — the kickoff
   file may be days old and was searched by investigation phrases, not ticket titles. Follow the
   [Searching for existing work](../skills/jira-creation/SKILL.md#searching-for-existing-work)
   recipe in the `jira-creation` skill: phrases from the bet's name for the parent, and from each
   scope's title and requirement wording for its child. Also run the skill's search for **your own
   recent tickets** (its Process step 1), and read every ticket key the kickoff file already
   records — a `Parent ticket:` line, keys in the scope table's Ticket column, a
   `Tickets created earlier:` line — together with the children of a recorded parent
   (`parent = <key>`). An earlier run that stopped partway left these; they go into the table like
   any other hit — a recorded parent through the whole-bet rule below — and nothing is skipped or
   claimed automatically. If the kickoff file has a `Run stopped <date>` line older than 14 days,
   start the own-tickets search 14 days before that date instead — the stopped run may have
   created tickets on earlier days than the one it stopped on. A session that died outright leaves
   no such line; then the 14-day window and the keys already in the kickoff file are all there is,
   so re-run soon after a crash.

   **Ask the shape**, every run and with no default (see **Target shape**).
   - **Candidates.** An open ticket of any type that already *is* this whole bet — an epic, or a
     ticket that stands for it, such as one the kickoff file's **What already exists** marks as a
     parent candidate — is a candidate parent. Read each candidate through `executeRead`
     (`getJiraIssue`) with these `responseFields`:
     - `fields.issuetype.name`, `fields.issuetype.hierarchyLevel`,
       `fields.status.statusCategory.name`, `fields.assignee`, `fields.reporter`, `fields.created`.
   - **Offer only those that can take children**, by the skill's
     [Parenting](../skills/jira-creation/SKILL.md#pt-project-reference) rule (which type takes
     which children; nothing in the Done category is a parent). Name the candidates in the
     question with their type and status; when none stands for the whole bet, say so. A parent the
     pod names by key gets the same read and the same checks.
   - **Existing-parent mode**: no parent is created. The step 5 gate shows the parent's type,
     status, assignee, reporter and created date; step 6 re-reads it before attaching the first
     child and stops if its level no longer takes the planned child type. The existing parent is
     edited only with its own yes: if its body is still an unfilled template skeleton (typically
     left by an earlier run), it is drafted and cold-read in steps 3–4 like a new parent and the
     fill is proposed at the gate. A second candidate the pod did not pick gets a proposed
     `Relates` link to the chosen parent. A ticket that matches the whole bet is never moved or
     converted — those apply only to a duplicate of a single scope.
   - **New-parent mode**: ask which epic the new parent goes under, as **Target shape** says.

   **Propose one action per hit** exactly as the skill's
   [Acting on what the search found](../skills/jira-creation/SKILL.md#acting-on-what-the-search-found)
   section says — link a related ticket, move or convert a duplicate, or leave an in-progress
   duplicate where it is and link it to the parent. Two rules are specific to a batch:
   - **Under an Epic parent, duplicates change shape.** A standard-level duplicate of a scope needs
     no conversion: when it is in To Do and unassigned, propose setting its parent to the epic (a
     move, with its own yes), and say which epic it leaves if it has one. A Sub-task duplicate
     cannot sit under an epic: create no twin on your own — show it and its parent ticket, and ask
     which the scope gets: the existing Sub-task as its ticket (linked to the epic with `Relates`,
     on a yes), or a new Combined with the Sub-task linked to it. A duplicate that is assigned or
     in progress is never moved; the skill's rule for owned work applies unchanged.
   - **Under an Epic parent, a Sub-task leftover is asked about too.** A leftover (typically an
     earlier run's unfilled Sub-task, made when that run picked a new parent) cannot be moved
     under an epic, so the skill's leftover row would propose a move Jira rejects. Show it and its
     parent ticket and ask, as for a Sub-task duplicate: fill it where it is and use it as the
     scope's ticket (linked to the epic with `Relates`, on a yes), or create a new Combined and
     link the leftover to it.
   - **A scope settled by an existing ticket** — moved, converted, already under the chosen
     parent, filled as a leftover, or linked in place because someone is working on it — gets no
     new child. That ticket counts as the scope's ticket in the requirements table and in the
     report. A declined move or conversion settles nothing by itself: the skill's decline rule
     asks what that scope gets instead.
3. **Draft everything locally first**: the parent and every child, titles and full descriptions,
   per the target shape above, with the step 2 links and references folded in. Fill the
   descriptions from the kickoff file — don't thin them out, except that nothing from its **How
   you'd know it works** section goes into any ticket section; the PT-4025…PT-4030 tickets show the
   level of detail to match, but not the title style (their titles predate the plain-title rule).
4. **Cold-read the drafts.** Run the skill's
   [cold-read check](../skills/jira-creation/SKILL.md#cold-read-check) over all the drafts in one
   go, and fix what it finds before the gate.
5. **Dry-run gate (required — never skip).** Show the user what the skill's Process step 4
   requires — the drafts, the cold-read result, the existing-ticket table (here with a leading
   `Draft item` column) and, separately, every proposed conversion and any proposed description
   edit — or "no existing tickets found" with the phrases searched. In new-parent mode, the gate
   also shows the epic the new parent goes under, and its status. A conversion needs the new
   parent's key for its preview, so unless the run is in existing-parent mode, the user approves
   each conversion here in principle and gives it a final yes in step 6, once its preview has
   run. Get explicit approval before creating anything, and a separate yes for each conversion
   and each edit of someone else's ticket. These are posted to the team's Jira under the user's
   name.
6. **Create, then populate each description in a second pass**, with the **`jira-creation`
   skill** ([`.claude/skills/jira-creation/SKILL.md`](../skills/jira-creation/SKILL.md)). Enter
   its Process at step 5 (resolve the target): its steps 1–4 — search, draft, cold read, approval
   — are this command's steps 2–5 and already ran once for the whole batch. Create the parent (in
   existing-parent mode, re-read the chosen ticket instead — see step 2 — and, if its fill was
   approved, fill it as the skill's steps 8–11 describe). Then create each child
   with the parent set, one at a time, filling and verifying each before moving on. **Write each
   key into the kickoff file right after its create call, before the fill** — the parent's on a
   `Parent ticket: PT-xxxx` line directly above its scope table, and each child's in that table's
   **Ticket** column (add the column if an older brief lacks it). These keys are only a
   starting point for a later run's search: if this run stops, the next one finds them and its
   approval step decides what to do with each. Never drop a key an earlier run recorded: one this
   run doesn't take over as its own ticket moves to a `Tickets created earlier:` line above the
   table. When the run completes, remove the `Run stopped` line, if there is one. A scope
   settled by an existing ticket gets `PT-xxxx (existing)` in the column once its action is done
   and verified.

   As soon as the parent is in place — created, filled and verified, or re-read in existing-parent
   mode — carry out the approved actions that need only the parent: each move, each `Relates` or
   `Blocks` link to the parent, and each conversion — previewing it now if it was approved in
   principle, showing the preview, and converting only after that conversion's final yes (see the
   skill's [Converting a duplicate](../skills/jira-creation/SKILL.md#converting-a-duplicate)). A
   link whose target is a child is made right after that child is created, filled and verified;
   if that scope was settled by an existing ticket instead, ask again. Re-check each ticket
   right before acting on it, verify each action, and run any approved description edit, as the
   skill's Process step 12 says.

   The child sections this command drafts (User Story, Description, Implementation Ideas, Testing
   Ideas, Definition of Done, Dependencies) are written to line up with a typical task template —
   map them onto whatever headings each issue actually shows, carrying any extras (e.g.
   **Dependencies**) under the closest section. For the parent, place the problem statement / PRD
   link / must-haves table under the closest headings rather than dropping the scaffold.
7. **Back-fill the mapping.** Build the must-haves table with the ticket URL(s) per row —
   created and existing alike, existing ones marked "(existing)" or "(existing, in progress)".
   - **Parent created in this run:** write it into the parent's description (the whole body
     re-sent and verified, as the skill's steps 10–11 say). The step 5 approval covers this.
   - **Existing parent:** the keys didn't exist at the gate, so ask now. If its reporter or
     assignee is someone else, say so, and offer first "leave their ticket alone — show me the
     table as text". On a yes to the edit: re-check the parent, show its complete new body
     (everything it already says kept, in the format it was read in), then edit. On a no: show the
     table as text.
8. **Report**: list the parent + child keys — created, moved, converted, and existing tickets
   linked in place — plus the links made. The kickoff file already holds the keys; say whether it
   was committed and pushed, or that the keys are only in the local copy and why.

## Failure handling

If a Jira call fails midway, stop. (A git failure is not a reason to stop: see
**Preconditions**.) Never blindly retry a create — only one Jira rejected for a named
field is corrected and sent again (the skill's Process step 6). Write a `Run stopped <date>` line
directly above the kickoff file's scope table — one line, replacing an earlier one — commit and
push the file as **Preconditions** says, then report
exactly which issues were created (keys) and which weren't, **and** which approved actions on
existing tickets — move, conversion, link, description edit — are done and which are not.

There is no resume. To continue, run this command again on the same kickoff file: it is an ordinary run.
Step 2's search finds what the stopped run made — the keys in the kickoff file, and your own recent
tickets — and the approval step decides each one again, with fresh drafts and a fresh cold read.
The search for your own recent tickets finds only the tickets of whoever runs the command, so a
teammate who continues the work needs the kickoff file, shared or handed over, with its keys in it.
