# Building for Paratext 10 with Claude: a guide for APMs who code and partner teams

This guide is for two groups who build Paratext 10 features by driving Claude Code:

- **APMs who code**: associate product managers who build their own bets, with engineering support.
- **Partner teams**: engineering teams from partner organizations building commissioned extensions.

Building your own extension outside these two groups? Start with the [extension template's wiki](https://github.com/paranext/paranext-extension-template/wiki) instead.

"We" and "our team" mean the Paratext 10 development team. The guide assumes you work with Claude Code, Anthropic's coding tool: the slash commands and `CLAUDE.md` files it mentions are Claude Code features. It links to the standards Claude already follows in `paranext-core` rather than repeating them.

**Terms used here**

- **Cycle:** usually eight weeks: six of building, then two of cool-down (sometimes three).
- **Code freeze:** the end of week 6. After it, only approved, minimal fixes go in.
- **Release candidate:** a build made after the code freeze and tested before the release.
- **Cool-down:** the weeks after the code freeze: release candidates, fixes, and preparing the next cycle. The release follows it.
- **Bet:** a piece of work a team takes on in a cycle.
- **PRD (product requirements document):** the package a team builds a bet from.
- **Appetite:** how much time a bet is worth. The time is fixed: scope is cut to fit, rather than the date moving.
- **Implementation Team:** the people who build a bet: its APM, the developers (ours, or a partner team's with their support engineer) and testing.
- **Support engineer:** the developer from our team assigned to help your project.
- **Pod partner:** the other developer in your support engineer's pair, who backs them up.
- **PAPI:** the Platform API that extensions use to work with Paratext 10 ([reference](https://paranext.github.io/paranext-core/papi-dts)).
- **Side-load:** installing your built extension into a packaged Paratext 10 build for testing.
- **Discord servers:** we use two. Paratext Team is our internal server, with the bet threads and Special Initiatives. Paratext Collaboration is open to everyone building on the platform, and has `#reviews`.
- **Special Initiatives:** the section of the Paratext Team Discord where partner teams post updates and demos.
- **Must-have:** something the PRD says the bet has to deliver. A nice-to-have can be dropped or simplified.
- **Kickoff:** the meeting that starts a bet's build.
- **CI (continuous integration):** the automated checks that run on every pull request.
- **Platform.Bible:** the open-source platform that Paratext 10 is built on. Its code is the `paranext-core` repository.

## Which way are you working?

|                            | APMs who code                                                                                      | Partner teams                                                                |
| -------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| What you build from        | A PRD, in our cycles                                                                               | A PRD, aligned to our release dates                                          |
| Where your code lives      | Your extension repository in the `paranext` GitHub organization                                    | The same                                                                     |
| Who reviews your code      | A developer from our team; nobody reviews their own code                                           | Your own team, with checks set up alongside one of our developers            |
| Who merges                 | You, once your review is approved (as our own developers do, so last-minute changes stay with you) | You, in your own extension repository                                        |
| Changes to `paranext-core` | Reviewed by our team, and merged by us once approved                                               | Reviewed by our team, and merged by us once approved                         |
| Where you post updates     | Your bet's thread under `teamwide-bet-discussions` in the Paratext Team Discord, at least weekly   | The Special Initiatives section of the Paratext Team Discord                 |
| Demos                      | Our internal demo, held every two weeks                                                            | Recorded regularly and shared in Special Initiatives (Paratext Team Discord) |

As of December 2026, every APM who codes counts as internal: they work as the APM column above describes, in our cycles, at our internal demo, with our team reviewing their code.

## Getting access

When your project starts, you meet your support engineer. Partner teams are usually introduced by the bet's APM. If you're an APM who codes, your support engineer is the developer assigned to your bet for the cycle, named in your bet's thread after kickoff. Your support engineer sets up your extension repository in our `paranext` GitHub organization and your access to it, and to the repositories you need to read so Claude has context. They're your first contact from then on. Give them your GitHub username, and say whether you need to read the repository or write to it. If you need to write, give them your email address too: writing needs a signed Contributor License Agreement (CLA), which is emailed to you to sign and return. Partner teams: your support engineer also arranges your access to your channel in the Special Initiatives section of the Paratext Team Discord.

If you need a Claude Team account, ask your support engineer, who arranges it.

## Setting up

1. Set up `paranext-core` by following the README's [Developer Install](README.md#developer-install) section, then [Starting Development](README.md#starting-development).
2. Your support engineer creates your repository from a template. Tell them which you need:
   - the [single extension template](https://github.com/paranext/paranext-extension-template), unless you expect to build more than one extension together;
   - the [multi-extension template](https://github.com/paranext/paranext-multi-extension-template) if you do.
3. Clone your repository into the same parent folder as `paranext-core`. Then work through [Your First Extension](https://github.com/paranext/paranext-extension-template/wiki/Your-First-Extension), skipping its steps that create a repository: yours already exists.
4. Run `npm run typecheck` before every pull request, because the build doesn't check types. Your support engineer adds the script and a CI step that runs it; if it fails with "missing script", ask them to add it. If you use types from an extension in another repository, ask your support engineer to add them.
5. Keep up with template changes: [Merging Template Changes into Your Extension](https://github.com/paranext/paranext-extension-template/wiki/Merging-Template-Changes-into-Your-Extension). Merge a template-update pull request with a merge commit, never squash and merge: a squash makes a later update reset your extension to the template. See [Template Updates Exception](.context/standards/Git-Guide.md#template-updates-exception) for how, including the empty commit body.

## Working with Claude

- When a session starts in `paranext-core`, Claude Code loads this repository's `CLAUDE.md`, which points it to the [standards](.context/standards/).
- A session started in your extension repository doesn't load any of that. When your support engineer sets up your repository, they add a short `CLAUDE.md` that points Claude to this guide and to `paranext-core`'s standards. The first time you start Claude Code in your repository, it asks to load this guide from `paranext-core`: approve it. If you decline, it won't ask again and Claude works without this guide. If your repository has no `CLAUDE.md`, ask your support engineer, and until then start sessions in `paranext-core` and point them at your repository.
- Start from a template, not from a hand-written webpack setup.
- Before asking for review, start a Claude Code session in `paranext-core` and ask it in words: "run review-paratext on `<repository and branch, or pull request URL>`". The review lives in `paranext-core`, which is why the session starts there. Typing `/review-paratext` followed by a repository name doesn't work: text after the slash command is read as the purpose of your changes, so it reviews `paranext-core`'s own branch instead. At the end it offers to put its summary in your pull request description: accept, because your reviewer looks for it there.
- Tell `review-paratext` what matters most for this change, in the same request. For example: "run review-paratext on `<pull request URL>`. Especially review how it meets this Jira item's acceptance criteria, and how it follows our code patterns: `<acceptance criteria pasted from the ticket>`." Paste the ticket's text rather than its link: the review can't open Jira, so it can check against a link only what the link says.
- Never commit secrets, and never build them into your extension: anything in the bundle reaches every user. See [Security](.context/standards/Security-Guide.md) and the repository's [no-secrets rule](.claude/rules/code-quality/no-secrets.md).
- If your extension needs a key that each user provides, store it with Paratext 10's settings system.
- If it needs a shared key, the same for every user, talk to your support engineer before you build it. How shared keys are handled is not decided yet.
- In `paranext-core`, never skip pre-commit hooks (`--no-verify`); they run the secret checks. As of December 2026, your extension repository has no such hook, so run the same check yourself on your staged changes before each commit: `gitleaks git --pre-commit --staged --no-banner`. To install `gitleaks`, follow the "Install `gitleaks`" step in the setup list of [`paranext-core`'s README](README.md).

## Claude skills and commands

`paranext-core` has its own Claude Code skills and commands, in [`.claude/skills/`](.claude/skills/) and [`.claude/commands/`](.claude/commands/). They load only in a session started in `paranext-core`: to use one on your repository, start there and point the session at your repository, as for `review-paratext`. Claude starts a skill by itself when a task fits it, and you can also ask for one by name. A command runs when you type it.

These are the ones most useful for your work:

| Name                    | Use it to                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `review-paratext`       | Review your changes before you ask for review (see [Working with Claude](#working-with-claude)).                                     |
| `log-inspector`         | Read Platform.Bible's logs when something fails or behaves strangely.                                                                |
| `papi-client`           | Call PAPI commands and query project data in the running app.                                                                        |
| `visual-verification`   | Have Claude take screenshots, click through menus and check the interface in the running app.                                        |
| `triage-feedback`       | Turn the review comments on a pull request into a sorted list of what to do. Pass the pull request number and `--repo <owner/name>`. |
| `jira-creation`         | Draft a ticket in the `PT` Jira project, and search it for existing tickets first. Needs access to that Jira.                        |
| `update-from-templates` | Bring the multi-extension template's latest changes into your repository.                                                            |

After you confirm its list, `triage-feedback` replies "No action needed" on each comment it decided needs no change, and resolves those threads, under your GitHub name.

`visual-verification` was written for work in `paranext-core`: it needs the app started with remote debugging, and `paranext-core`'s `app-runner` skill, which starts it that way, starts Platform.Bible without your extension. To check your extension in the app, start it with `npm start` in your repository (see [Where your code goes, and how it ships](#where-your-code-goes-and-how-it-ships)).

Claude Code also has a built-in `/code-review` command, which works in any repository. It looks for correctness bugs in your changes, where `review-paratext` checks them against our standards, so the two complement each other. Run it with an effort level, such as `/code-review high`; `--fix` applies its findings. Don't use its `max` or `ultra` levels unless you need them: they cost the most.

### Superpowers (optional)

[Superpowers](https://github.com/obra/superpowers) is a Claude Code plugin of process skills: work out a design, write a plan, build it with tests, debug, and handle review comments. Some of our developers start every task with it. It isn't part of `paranext-core`: you install it once, and it then works in every repository, yours included.

1. In Claude Code, run `/plugin install superpowers@claude-plugins-official`. If Claude Code says it doesn't know that marketplace, run `/plugin marketplace add anthropics/claude-plugins-official` first.
2. Start a new session, so its skills load.

To start a task, type `/superpowers:brainstorming` followed by what you want to build, or your Jira ticket's link. Have your PRD to hand: it asks about purpose, constraints and must-haves one question at a time, proposes two or three approaches, and writes up a design for you to correct and approve. It then writes a step-by-step plan and builds from it. Tell it what else it needs to know, such as "Read the ticket and its comments in Jira first".

Superpowers saves the design and the plan in your repository, under `docs/superpowers/`, and commits them, so they end up in your pull request. Ask it to save them somewhere outside your repository, or remove them before you ask for review.

When review comments arrive, type `/superpowers:receiving-code-review <pull request URL>`. It checks each comment against the code before changing anything, so you can tell your reviewer which comments you acted on and why.

## Where your code goes, and how it ships

- Your code lives in your extension repository. If you need a change in `paranext-core`, such as a new PAPI command or a shared component, raise it with your support engineer first.
- Develop and test your extension as a separate extension. Run `npm start` in your extension repository: it starts `paranext-core` with your extension included. It runs Platform.Bible from your `paranext-core` checkout, not the full Paratext 10, so some features (such as Send/Receive) aren't available there.
- Side-load it into a packaged Paratext 10 build only if you need to test or debug it there: see [Debugging Your Extension in the Production Application](https://github.com/paranext/paranext-extension-template/wiki/Debugging-Your-Extension-in-the-Production-Application).
- When it is ready to ship, it is bundled into Paratext 10, not installed separately. Our development team accepts it for shipping by the end of week 6, the code freeze. Weeks 7 and 8 are release candidates, with only approved, minimal fixes, and it ships in the release that follows (see Releases).
- Bundling is a small change on our side, so an extension can be bundled, or taken out again, whenever it makes sense. What week-6 acceptance looks at is not decided yet; your support engineer will tell you what to prepare.

## The quality bar

These standards are yours to meet, and your support engineer helps.

- APMs who code: a developer from our team reviews every pull request (see Review and merge).
- Partner teams: our team doesn't necessarily review all of your code before it's bundled. Our development team's acceptance in week 6 is the gate.
- Everything must pass CI. One of our developers helps you set up your repository's checks; don't turn them off.
- Follow the standards Claude already uses:
  - [Code style](.context/standards/Code-Style-Guide.md) and [implementation patterns](.context/standards/Paranext-Core-Patterns.md)
  - [Extension development](.context/standards/Extension-Development-Guide.md) and [entry points](.context/standards/Entry-Point-Guide.md)
  - [Testing](.context/standards/Testing-Guide.md)
  - [Security](.context/standards/Security-Guide.md): content security policy, module import restrictions, sandboxing
  - [Localization](.context/standards/Localization-Guide.md): no hard-coded interface text
  - UI: [component selection](.context/standards/Component-Selection-Quick-Reference.md) and [component patterns](.context/standards/Component-Builder-Patterns.md), using `platform-bible-react`
  - [Scripture data fidelity](.context/standards/Scripture-Data-Fidelity-Catalog.md), for anything that changes Scripture data
- Add tests for what you build, following the [Testing](.context/standards/Testing-Guide.md) standard.
- Make your interface accessible: keyboard use, labels and contrast, using `platform-bible-react` components where they fit.
- Check before adding a third-party dependency. It ships inside Paratext 10, so its license must be compatible and it needs a third-party notice. Ask your support engineer.
- For design questions, ask your support engineer, who brings in our designer.

## Review and merge

- Pull requests to `paranext-core` follow its [Code Review Guide](.context/standards/Code-Review-Guide.md) and [Git Guide](.context/standards/Git-Guide.md).
- In your own extension repository, follow the flow below for your group.
- Before you ask for review, run `review-paratext` on your changes: see [Working with Claude](#working-with-claude) for how. Claude Code's `/code-review` is a useful extra check (see [Claude skills and commands](#claude-skills-and-commands)).
- APMs who code: a developer from our team reviews your pull requests. Reviewers come from our wider pool of developers, not only your support engineer. As of December 2026, request a review in the [#reviews](https://discord.com/channels/1064938364597436416/1369016160485511222) channel on the Paratext Collaboration Discord server ([join it here](https://discord.gg/tzw22PUEAY)). A bot to help with review requests is planned. Once your review is approved, you merge pull requests in your own extension repository. Pull requests to `paranext-core` are merged by us once approved.
- Partner teams: you review and merge in your own extension repository; pull requests to `paranext-core` are reviewed by our team, and merged by us once approved.
- You're responsible for the code you submit, whoever wrote it. Read and understand every change before asking for review, and be ready to explain it.
- Keep pull requests small enough to review in one sitting. Split big work into steps.
- Your reviewer can send work back for changes, or ask you to split it, before approving it.

## Releases

- Every cycle follows the same pattern:
  - building in weeks 1 to 6;
  - code freeze at the end of week 6;
  - release candidates tested in weeks 7 and 8;
  - then the release.
- Releases come about every two months, at the start of a month. Some cycles therefore have a third cool-down week, and some releases land a few days after the cycle ends. The dates below are the ones to plan by; they are US dates.
- Cycle 1: building from Monday 4 January, code freeze Friday 12 February, release candidates until Friday 26 February, release Monday 1 March 2027.
- Later cycles, as of December 2026:
  - Cycle 2: building from Monday 1 March, code freeze Friday 9 April, release Monday 3 May 2027.
  - Cycle 3: building from Monday 3 May, code freeze Friday 11 June, release Monday 5 July 2027.
  - Cycle 4: building from Monday 5 July, code freeze Friday 13 August, release Wednesday 1 September 2027.
  - Cycle 5: building from Monday 30 August, code freeze Friday 8 October, release Monday 1 November 2027.
  - Cycle 6: building from Monday 25 October, code freeze Friday 3 December 2027, release Monday 3 January 2028.
- Work not accepted by the week-6 freeze doesn't ship in this release. For APMs who code, the circuit breaker applies (see How the cycle works): what's left is a fresh bet decided in cool-down. Partner work can be accepted in a later cycle.

## Getting help

1. Your support engineer.
2. Their pod partner, if your support engineer is away.

If they can't solve it, they take it further within our team.

Ask in your bet's thread (APMs who code) or your Special Initiatives channel (partner teams), not in a direct message. Others can see your question there and may be able to answer it too.

When you ask, say which repository and branch, what you tried, and what Claude did.

## How the cycle works

Partner teams: the release dates and week-6 acceptance above are the parts of the cycle you need, plus the appetite: you build from a PRD, the time is fixed, and scope gives way rather than the date.

APMs who code:

- **The cycle:** usually eight weeks. You build in weeks 1 to 6. Cool-down covers release candidates, loose ends and fixes, and shaping for the next cycle; the release follows it.
- **Your bet and its PRD:** the PRD is the package you build from. The appetite is fixed: six weeks, with named people. Scope gives way, not the date.
- **Testing sits inside the appetite:** a must-have that isn't built, reviewed and tested by about week 5 is cut or simplified then.
- **Cutting scope:** removing a must-have needs the APM, which for your bet is you. Cut scope goes back to product to be placed on the roadmap. In the PRD's scope list, mark nice-to-haves with `~`, and drop or simplify them first. Work you discover that serves the bet becomes a nice-to-have. New ideas beyond the PRD go on a list for later, not into the build.
- **Order of work:** get it working, even if it's ugly, first. Do the hard and unknown parts first.
- **The circuit breaker:** work not done by the end of week 6 stops by default. Anything still to do is a fresh bet decided in cool-down, not carried over. Work too big for one cycle is split into cycle-sized bets, each with value users can see.
- **"How you'd know it works" notes:** write them at kickoff from your must-haves, for your own testing and your support engineer's sign-off. Ask for the sign-off in your bet's thread, and your support engineer replies there. They aren't part of the PRD: our testers write their own acceptance criteria without seeing them.
- **Staying in touch:** post in your bet's thread under `teamwide-bet-discussions` in the Paratext Team Discord at least weekly, and show your progress at the internal demo every two weeks.

## Troubleshooting

- [Extension template troubleshooting](https://github.com/paranext/paranext-extension-template/wiki/Troubleshooting-Guide)
- [Platform.Bible troubleshooting](https://github.com/paranext/paranext/wiki/Troubleshooting-Guide)
