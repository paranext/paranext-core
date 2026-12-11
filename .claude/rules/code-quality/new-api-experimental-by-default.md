## New Public API Is Experimental by Default

This is a pointer. The rule lives in
[`Paranext-Core-Patterns.md` → Experimental APIs](../../../.context/standards/Paranext-Core-Patterns.md#experimental-apis);
read it there for how to apply the marker on each surface and how to graduate an API.

### The rule

Every public API you add — a command, data provider, network object or event, settings key, an
exported type, function, component or hook, and a new member or parameter on an existing stable
declaration — is marked experimental:

- `@experimental` in its TSDoc, plus the wire marker where its surface has one
  (`'x-experimental': true`, the C# experimental documentation, a menu's `"isExperimental"`) —
  except a new parameter on a stable method, which is marked in its `@param` text and wire
  `summary`, never with a method-wide flag; or
- in `platform-bible-react` and `platform-bible-utils`, an export from `src/experimental.ts` rather
  than `src/index.ts` (unless only a new experimental member of a stable export uses it; then
  `src/index.ts` with `@experimental`).

Leave the marker off only when you are **very confident** the contract is solid, general-purpose
and will hold, and say why in the PR description. "It seems fine" is not that bar.

### Why

A stable API can only be removed or reshaped through a deprecation cycle, because extensions in
other repos may depend on it. Most new API is written for one feature and has not yet met a second
caller, so its shape is a guess. Marking it experimental keeps it free to change until it is proven.

### Reviewing

A new public API without the marker and without a stated reason for the confidence is a finding.
