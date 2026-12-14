---
paths:
  - 'src/**'
  - 'lib/**'
  - 'extensions/src/**'
  - 'c-sharp/**'
  - '.context/designs/**'
---

## New Public API Is Experimental by Default

This is a pointer. The rule lives in
[`Paranext-Core-Patterns.md` → Experimental APIs](../../../.context/standards/Paranext-Core-Patterns.md#experimental-apis),
which says what counts as new public API, which marker each surface takes (including a new
parameter on a stable API), and how to graduate an API. Read it there before adding or reviewing
public API.

### The rule

Mark every new public API experimental. Leave the marker off only when you are **very confident**
the contract is solid, general-purpose and will hold, and say why in the PR description. "It seems
fine" is not that bar.

### Why

A stable API can only be removed or reshaped through a deprecation cycle, because extensions in
other repos may depend on it. Most new API is written for one feature and has not yet met a second
caller, so its shape is a guess. Marking it experimental keeps it free to change until it is proven.
