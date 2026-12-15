---
title: paranext-core Implementation Patterns
description: Established C#/TypeScript patterns, naming conventions, file organization, and test infrastructure.
---

# paranext-core Implementation Patterns

> Verified against paranext-core origin/main `998ca09a087` — 2026-08-03.

This document describes the established patterns in the paranext-core codebase — the conventions a new contributor should follow when adding C# services, data providers, TypeScript commands, or extensions.

## C# Patterns

### Namespaces

- **Root namespace:** `Paranext.DataProvider`
- **By directory:** `Paranext.DataProvider.{Directory}`

The namespace of classes in each file should always match the directory where the file resides.

### Directory Structure

```
c-sharp/
├── Projects/              # Project data providers and factories
├── Services/              # Static service classes
├── Checks/                # Inventory and check management
├── JsonUtils/             # JSON serialization utilities
├── NetworkObjects/        # DataProvider/NetworkObject base classes
├── ParatextUtils/         # Paratext integration utilities
├── Users/                 # User management
├── Program.cs             # Entry point
└── PapiClient.cs          # Core PAPI communication client
```

The goal is to aggregate related classes into the same directory, providing a logical taxonomy of capabilities.

### Library Choices

Terse decisions for the C# backend. Each lists the chosen approach, what to avoid, and why.

- **JSON serialization:** System.Text.Json.
  - Avoid: Newtonsoft (Json.NET).
  - Why: modern, built-in, faster. STJ is the established convention (dozens of files use it; a single legacy Newtonsoft usage survives in `EnhancedResources/PartOfSpeechTranslator.cs`).
- **Dependency injection:** manual constructor wiring.
  - Avoid: any DI container (Microsoft.Extensions.DependencyInjection, Autofac, etc.).
  - Why: explicit, simpler to debug; the object graph is small and assembled in `Program.cs`.
- **Custom exceptions:** structured exception classes with typed properties (e.g. `MissingBookException` carries `BookNum` / `ProjectId`; `PermissionsException` carries `ProjectId` / `SafetyCheckMessage`), declared `public` so they serialize across the process boundary.
  - Avoid: bare `Exception` with only a message string when the caller needs structured metadata.
  - Why: the structured properties survive serialization and let callers handle errors by data rather than by parsing the message. (See **Exception Handling** below for the full pattern. Note: to attach a machine-readable *code* across the PAPI wire, do not throw a custom type — use `PlatformErrorCodes.WithCode`; see **PlatformError Codes**.)
- **Custom JSON converters:** a custom `JsonConverter<T>` registered in `SerializationOptions.CreateSerializationOptions()` (`c-sharp/JsonUtils/`).
  - When: you don't own the type (e.g. `SIL.Scripture.VerseRef`), or the wire shape diverges from the C# shape (e.g. `VerseRefConverter` accepts both `book` and `bookNum` input forms).
  - Avoid: hand-rolled per-call-site parsing, or registering the converter ad hoc instead of centrally in `CreateSerializationOptions()`.
  - Why: centralized registration and consistent camelCase conversion; the converter is the escape hatch when attributes can't express the mapping. (See **JSON Serialization Converters** below.)
- **Polymorphic serialization:** `[JsonPolymorphic(TypeDiscriminatorPropertyName = "type")]` + `[JsonDerivedType(typeof(Subtype), "discriminator")]` on the abstract base record.
  - When: you define the discriminated-union hierarchy in this repository AND it has a simple tagged-union wire shape (one discriminator property naming the subtype).
  - Avoid: attribute-based polymorphism for types you don't own or that need multiple input shapes / wire transformations beyond a single discriminator — fall back to a custom `JsonConverter<T>` there.
  - Why: declarative, co-located with the type hierarchy, zero runtime registration, compile-time-validated subtype list. Example: `c-sharp/Checklists/ChecklistContentItem.cs` (the `TextItem` / `VerseItem` / `EditLinkItem` / `LinkItem` / `ErrorItem` / `MessageItem` union).
  - Concrete-return-type exception: by convention PAPI delegates return concrete types, never `object`/`dynamic`. Only the `dynamic` half is lint-enforced — the `PNX008` analyzer bans `dynamic` returns but **allows `object`** (verified by `BanDynamicAnalyzerTests.ObjectReturn_NoDiagnostic`); the preference against `object` is convention, caught in review. The one sanctioned `object` return is a delegate whose wire shape *is* an **untagged** discriminated union — a success record OR an error record with no shared base and no discriminator field (e.g. `ChecklistNetworkObject.BuildChecklistData` returning `ChecklistResult | ChecklistResultError`) — declared `object` (never `dynamic`) so System.Text.Json serializes whichever runtime type is returned. Document it with xmldoc naming the concrete branches. (This is distinct from `[JsonPolymorphic]`/`[JsonDerivedType]` unions like `ChecklistContentItem`, which are serialized as typed *fields*, not returned as `object`.)
  - Consuming side (TS) — narrowing a union with NO named discriminator: when a C# wire response is a discriminated union that does not carry a discriminator field (e.g. an OK shape `{ rows, columnHeaders, ... }` versus an error shape `{ code, message }`, e.g. `ChecklistResultError`), the TypeScript consumer must narrow on property *presence* — `'rows' in response` — not on an absent boolean. Inventing a `success` flag that is on neither variant means every response falls into the wrong branch (the data table stays empty even when rows arrive). `'key' in value` narrowing is the idiomatic match for a union without a tag field.
- **D-Bus client (Linux-only IPC):** `Tmds.DBus.Protocol`.
  - When: low-level Linux D-Bus IPC (e.g. IBus input-method-framework integration).
  - Avoid: `Tmds.DBus` (the legacy higher-level package — in maintenance mode), and `dbus-sharp` (unmaintained).
  - Why: the actively maintained low-level library (.NET 8/9 + AOT-compatible) where new D-Bus features land. (No D-Bus code is present in `main` today; this records the decision for when such IPC is added.)
- **Native OS keyboard / input-method switching (per platform):** P/Invoke per OS behind a single `IKeyboardingPrimitive` interface, with the implementation selected at construction via `RuntimeInformation.IsOSPlatform(...)`. (A per-platform interface rather than one cross-platform library, because `SIL.Windows.Forms.Keyboarding` — PT9's keyboarding library — is Windows-only at the TFM level.)
  - **Windows:** P/Invoke `user32.dll` — `GetKeyboardLayoutList` / `GetKeyboardLayout` to enumerate, `ActivateKeyboardLayout` to switch. `SIL.Windows.Forms.Keyboarding` targets .NET Framework 4.6.2, so reusing it under a `net10.0-windows` TFM needs verification; standalone P/Invoke is the safer fallback.
  - **Linux:** IBus over D-Bus via `Tmds.DBus.Protocol` (the `org.freedesktop.IBus` interface — `ListEngines` / `SetGlobalEngine` / `GetGlobalEngine`). Degrade to a no-op plus a console warning when the IBus daemon is absent (XKB-only systems).
  - **macOS:** P/Invoke HIToolbox Text Input Services — `TISCreateInputSourceList` / `TISCopyCurrentKeyboardInputSource` / `TISSelectInputSource`. These survive in macOS 14/15 despite the "Carbon discontinuation" (which removed higher-level UI APIs, not Text Input Services); signed/sandboxed builds may need entitlements for TIS access.
  - Each platform uses a different identifier format (HKL on Windows, IBus engine id on Linux, bundle id on macOS) — normalize to one `KeyboardId` string with per-platform translation. (No keyboarding code is in `main` today; this records the per-platform recipe for when it is added.)

### Logic Placement

Put business logic that needs direct `ParatextData` access in the C# process (`c-sharp/`).

- Avoid: implementing such logic in TypeScript — the renderer/extension-host processes cannot reach `ParatextData.dll`, so anything depending on it must live in C#.
- Why: C# has direct `ParatextData.dll` access and is the same language the logic was originally written in, keeping the port faithful. Expose the result to TS over PAPI (NetworkObject / DataProvider) rather than reimplementing the logic across the wire.

**The inverse also holds.** This rule is specifically about *ParatextData-backed* logic. Logic that is OS-state-driven or UI-adjacent — window/webview focus, `WebViewDefinition` reads, settings — is NOT ParatextData-backed and should live in a **TypeScript service host**, not the C# data-provider process. Putting such a service in C# would force cross-process PAPI plumbing for every focus event for no benefit. Reserve the C# data-provider process for ParatextData-backed services; let TypeScript own OS-state/UI-adjacent services. (Cross-platform OS primitives that genuinely need P/Invoke can stay in C# behind a thin DataProvider the TS host consumes.)

**Porting fidelity (optional readability trade-off).** When porting a PT9 routine, you may deliberately keep PT9's distinct `if`-gates and loop blocks as *separate* blocks — not coalesced — with inline comments citing the PT9 line numbers, so a reviewer can diff the port against PT9 directly. This trades some idiomatic concision for verifiability of the port; it is a legitimate choice for tricky control flow where coalescing risks subtle behavioral drift. Use it where diff-against-PT9 reviewability matters; don't apply it blanket.

**Preserve PT9 persisted / wire identifiers verbatim — typos included.** If an identifier is persisted to disk or sent on the wire by PT9, the PT10 port MUST reproduce it byte-for-byte so PT10 round-trips with project data that PT9 has touched. This includes PT9's typos. For example, the Mixed Capitalization check's `CheckType.InternalValue` is the misspelled string `"MixexCapitalization"` (in PT9 `ParatextData/Checking/CheckType.cs`); the PT10 inventory config must use that exact `checkId`, not the corrected spelling, or the two tools will not recognize each other's stored settings. "Fix the typo" is a data-corruption bug here, not a cleanup.

### Service Patterns

#### Outgoing Calls (C# → PAPI Network)

##### 1. Static Service Wrappers

Use for making one-time PAPI calls from C# to services hosted elsewhere on the network.

**Location:** `c-sharp/Services/`

**Pattern:**
```csharp
public static class MyService
{
    public static T MethodName(PapiClient client, params...)
    {
        return ThreadingUtils.GetTaskResult(
            client.SendRequestAsync<T>(requestType, [params]),
            $"MyService.MethodName",
            ThreadingUtils.DefaultTimeout
        );
    }

    public static void DoSomething(params...)
    {
        if (!ThreadingUtils.RunTask(
            DoSomethingAsync([params]),
            $"MyService.DoSomething",
            ThreadingUtils.DefaultTimeout))
        {
            throw new Exception("DoSomething failed to complete in a timely fashion");
        }
    }
}
```

Note: Services use synchronous wrappers via `ThreadingUtils.GetTaskResult()` to bridge async PAPI calls.

**Examples:**
- `AppService.GetAppInfo(client)` - Retrieves app metadata
- `SettingsService.GetSetting<T>(client, key)` - Gets settings
- `SettingsService.SetSetting(client, key, value)` - Sets settings

**When to use:**
- C# code needs to call a service hosted elsewhere on the PAPI network
- Examples: getting settings, app info, localized strings

#### Incoming Calls (PAPI Network → C#)

##### 2. Individual Commands

**Location:** `c-sharp/{Directory Containing Related Functionality}/`

**Pattern:**
```csharp
public class MyService
{
    public void DoSomething(params...)
    {
        ...
    }

    public void DoSomethingElse(params...)
    {
        ...
    }

    public async Task InitializeAsync(PapiClient client)
    {
        await client.RegisterRequestHandlerAsync(
            "command:{extensionName}.doSomething",
            DoSomething);

        await client.RegisterRequestHandlerAsync(
            "command:{extensionName}.doSomethingElse",
            DoSomethingElse);
    }
}
```

Note: `InitializeAsync()` must be called in `Program.cs` to make commands available to PAPI clients.

**Examples:**
- `ProjectSettingService.RegisterValidator(client, key, callback)` - Registers callback on PAPI network for project setting

**When to use:**
- Loose, unrelated handlers that don't belong to a named service (no cohesive service identity)
- Ad-hoc utilities or cross-cutting helpers registered once in `Program.cs`

**When not to use:**
- Handlers belong to a cohesive named service — use NetworkObject, regardless of method count
- Data needs subscription semantics — use DataProvider

##### 3. DataProvider Classes (Stateful, Subscribable Data)

Use for data that needs to be subscribed to or updated over time.

**Location:** `c-sharp/{Directory Containing Related Functionality}/`

**Inheritance:**
```
NetworkObject (base)
  └── DataProvider (abstract)
        ├── ProjectDataProvider (abstract)
        │   └── ParatextProjectDataProvider
        ├── InventoryDataProvider
        └── TimeDataProvider (sample code, not used in production)
```

**Key methods:**
- `RegisterDataProviderAsync()` - Registers on PAPI network and starts the provider
- `GetFunctions()` - Returns callable functions as `List<(string functionName, Delegate function)>`
- `SendDataUpdateEvent()` - Notifies network of data changes
- `StartDataProviderAsync()` - Protected override hook invoked by `RegisterDataProviderAsync()` (not a caller API)

**When to use:**
- Stateful data whose consumers need to observe changes over time (the `get` / `set` / `subscribe` triplet over named data types)
- Project-specific data providers

**When not to use:**
- Pure stateless query/command services with no subscription semantics — use NetworkObject. DataProvider machinery (`DataProviderUpdateInstructions`, `SendDataUpdateEvent`, selector-parameter convention, `IDataProvider<TDataTypes>`) is unnecessary overhead when there is no subscribable data.

Note: `RegisterDataProviderAsync()` must be called in `Program.cs` to be available to PAPI clients.

##### 4. NetworkObject Classes (Cohesive Named Service, Non-Subscribable)

Use to expose a stateless query/command service as a named, typed network object consumed via `papi.networkObjects.get<IService>(name)`. Any method count — the criterion is semantics, not size.

**Location:** `c-sharp/{Directory Containing Related Functionality}/`

**Inheritance:**
```
NetworkObject (base)
  └── SomeNetworkObject (example name, not real network object)
```

**Key methods:**
- `RegisterNetworkObjectAsync()` - Registers on PAPI network
- `GetFunctions()` - Returns callable functions as `List<(string functionName, Delegate function)>`

**When to use:**
- Stateless query/command functions grouped as a named service with a cohesive identity (e.g. `platformScripture.checklistService`)
- No subscription semantics (no `get`/`set`/`subscribe` over named data types)
- Any method count — even a 3-method service belongs here if it represents a named service

**When not to use:**
- Stateful subscribable data — use DataProvider
- Ad-hoc handlers with no service identity — use individual commands

Note: `RegisterNetworkObjectAsync()` must be called in `Program.cs` to be available to PAPI clients. See the **When to use** / **When not to use** notes on each pattern above for choosing between DataProvider, NetworkObject, and individual commands.

##### Notifying DataProvider subscribers after a NetworkObject mutation

A DataProvider notifies its own subscribers from inside its `Set*` methods (see **Adding a Method to an Existing Project Data Provider** below). But a NetworkObject (or a static service) that mutates project data which DataProvider subscribers observe — e.g. a command that adds/removes books, which `useProjectSetting('platformScripture.booksPresent')` consumers watch — has no `Set*` to fire the event. After such a mutation succeeds, reach the affected project's data provider and fire a full update yourself:

```csharp
_pdpFactory.GetExistingProjectDataProvider(projectId)?.SendFullProjectUpdateEvent();
```

The mutation that precedes this notification is itself subject to the mandatory Send/Receive write gate — the entry point must open with `SendReceiveWriteLock.EnterWrite` (see **Project write-locking** under Multi-threaded/Concurrent Code for the gate vs. `WriteLockManager` distinction).

The null-conditional `?.` handles the case where no PDP is currently active for that project. Discipline for *which* project(s) to notify:

- **Create / delete / import (own-project mutation):** notify the target project.
- **Copy-style mutation:** notify the **destination** project only; the source is read-only.
- **Read-only methods** (queries, filtering, comparisons): emit nothing.
- **Failed mutations:** emit nothing — only notify on success.
- **Paired calls:** if a mutation is always invoked alongside another mutation that already notifies the same subscribers, let the paired call's event cover it and document the omission at the call site.

Reference: `c-sharp/ManageBooks/ManageBooksService.cs` (`GetExistingProjectDataProvider(...)?.SendFullProjectUpdateEvent()` after copy/create/delete/import); `SendFullProjectUpdateEvent` lives on `c-sharp/Projects/ParatextProjectDataProvider.cs`.

##### Choosing DataProvider over NetworkObject when you are the *writer* of shared state

The visibility gap above is a symptom: a NetworkObject method that *writes* mutable shared state is a publicly-callable mutation with no subscribable surface. Any PAPI consumer (another extension, a debug tool, another part of the platform) can call it directly, and observers of that state will not learn it changed. When a C# layer is the actual writer of mutable shared state that others need to observe, make it a **DataProvider** so the `set` event propagates to subscribers automatically — don't expose the mutation as a bare NetworkObject method and then bolt on a custom event. (When the writer is elsewhere and you only need cross-service notification, the `SendFullProjectUpdateEvent` pattern above is the right tool.)

#### Adding a Method to an Existing Project Data Provider

When you want to expose new data from an existing `ProjectDataProvider` (e.g. `ParatextProjectDataProvider`) — not create a new provider — the plumbing spans both C# and TypeScript. Follow all 6 steps; skipping any one of them silently breaks the method.

**Illustrative example.** The snippets below use a hypothetical `BookSummary` data type (per-book summary text) so the recipe is unambiguous. The names are invented; the structure is what every contract method must follow.

> **Naming rule (read first).** `get`, `set`, and `subscribe` are **magic prefixes** for the TS data provider service. Use them only for methods that are part of the data provider's interface/contract. The contract is split across the two languages:
>
> - `Get*` and `Set*` are implemented in **C#**. `Set*` must call `SendDataUpdateEvent` for each affected data type whenever the data changes — that is how subscribers get notified.
> - `subscribe*` exists only on the **TS** side and is **auto-generated** by the TS data provider service from the events emitted by `Set*`. You declare `subscribe*` in the `.d.ts` so TS callers can reference it; you do not write a body for it in either C# or TS.
> - Each data type needs its own paired `Set*` (C#) and `subscribe*` (TS `.d.ts`) to go with its `Get*`. They cannot be shared across multiple `Get*` methods.
>
> If you only need a helper method on the provider that is **not** part of the contract, the method MUST NOT start with `get`/`set`/`subscribe` — those prefixes opt the method into the contract. Use any other appropriate verb (e.g. `lookUp*`, `compute*`, `list*`). The recipe below assumes you are adding a contract method.

1. **C# methods.** Add `public` `Get*` and `Set*` methods on the provider class (e.g. `ParatextProjectDataProvider.cs`). Keep each focused — one method per conceptual operation. The `Get*` reads from the underlying source; the `Set*` writes and then calls `SendDataUpdateEvent` for the affected data type so subscribers get notified:
   ```csharp
   public string? GetBookSummary(int bookNum)
   {
       var scrText = LocalParatextProjects.GetParatextProject(ProjectDetails.Metadata.Id);
       // ... read the per-book summary from your storage of choice ...
       return summary;
   }

   public bool SetBookSummary(int bookNum, string summary)
   {
       var scrText = LocalParatextProjects.GetParatextProject(ProjectDetails.Metadata.Id);
       // ... write the new value to your storage of choice ...
       SendDataUpdateEvent(ProjectDataType.BOOK_SUMMARY, "book summary data update event");
       return true;
   }
   ```
   You will also need to add a matching `BOOK_SUMMARY` constant to `ProjectDataType.cs` (e.g. `public const string BOOK_SUMMARY = "BookSummary";`) — that is the string `SendDataUpdateEvent` carries to the TS side.
2. **C# registration.** Register both methods in the provider's `GetFunctions()` override (string name → delegate). The string is what TS consumers call:
   ```csharp
   retVal.Add(("getBookSummary", GetBookSummary));
   retVal.Add(("setBookSummary", SetBookSummary));
   ```
3. **C# interface constant.** Add the `projectInterface` name to `c-sharp/Projects/ProjectInterfaces.cs`:
   ```csharp
   public const string BOOK_SUMMARY = "platformScripture.BookSummary";
   ```
4. **C# project advertisement.** Add the constant to the provider's supported interfaces lists in `LocalParatextProjects.cs` — since #2342 (2026-06-18) there are two: `s_paratextPublishedProjectInterfaces` (include only if published/read-only resource projects can genuinely serve the interface) and `s_paratextUnpublishedProjectInterfaces` (regular editable projects). Projects advertise it via `getMetadataForAllProjects`:
   ```csharp
   ProjectInterfaces.BOOK_SUMMARY,
   ```
5. **TypeScript types.** In the extension's `types/*.d.ts` (e.g. `platform-scripture.d.ts`), declare both the data-types record and the interface. The data-types record's **keys** (`BookSummary` here) determine the names of the `get*` / `set*` / `subscribe*` methods, and its three type parameters — `<TSelector, TGetData, TSetData>` — fix the argument and return types of all three methods (see `src/shared/models/data-provider.model.ts` for the canonical `DataProviderGetter` / `DataProviderSetter` / `DataProviderSubscriber` JSDoc):

   ```ts
   /** Provides per-book summary text */
   export type BookSummaryProjectInterfaceDataTypes = {
     /** Per-book summary text */
     BookSummary: DataProviderDataType<number, string | undefined, string>;
   };

   /** Provides per-book summary text editable by the user */
   export type IBookSummaryProjectDataProvider =
     IProjectDataProvider<BookSummaryProjectInterfaceDataTypes> & {
       getBookSummary(bookNum: number): Promise<string | undefined>;
       setBookSummary(
         bookNum: number,
         summary: string,
       ): Promise<DataProviderUpdateInstructions<BookSummaryProjectInterfaceDataTypes>>;
       subscribeBookSummary(
         bookNum: number,
         callback: (summary: string | undefined | PlatformError) => void,
         options?: DataProviderSubscriberOptions,
       ): Promise<UnsubscriberAsync>;
     };
   ```

   Each `get*` on the interface needs its own paired `set*` and `subscribe*` declaration — you cannot share them across multiple gets, even when the data is effectively read-only. The `subscribe*` declaration is **declaration-only**: the TS data provider service auto-generates the body from the events your C# `Set*` emits. Don't write an implementation in either C# or TS.
6. **TypeScript registration.** Import the interface into the `papi-shared-types` block (same file) and add the entry to `ProjectDataProviderInterfaces`:
   ```ts
   import type {
     // ...
     IBookSummaryProjectDataProvider,
   } from 'platform-scripture';

   export interface ProjectDataProviderInterfaces {
     // ...
     'platformScripture.BookSummary': IBookSummaryProjectDataProvider;
   }
   ```
   The string key here MUST match the value of the C# constant from step 3 byte-for-byte.

**Consuming from a web view:**
```tsx
const pdp = useProjectDataProvider('platformScripture.BookSummary', projectId);
const summary = await pdp?.getBookSummary(bookNum);
```

**Verification:**
- Call over PAPI directly: `object:{pdpName}.{methodName}` via `papi-client` skill — confirms C# registration and delegate wiring.
- Check project advertisement: `getMetadataForAllProjects` should list the new interface name on each qualifying project.
- Extension typecheck (`npx tsc -p extensions/src/{ext}/tsconfig.json`) must pass — catches TS interface/registration mismatches.

**Common mistakes:**
- Forgetting step 4: method works over PAPI, but `useProjectDataProvider(...)` returns `undefined` because the project doesn't advertise support for the new interface name.
- Step 2 name mismatch: C# registers `"getBookSummary"` but TS declares `getBookSummaries` (or any other variant) — method appears missing at runtime with a confusing error.
- Step 3 ↔ step 6 mismatch: the C# constant value (e.g. `"platformScripture.BookSummary"`) and the TS `ProjectDataProviderInterfaces` key must be byte-identical.
- Omitting `set*` / `subscribe*` on the TS interface: type check fails because `IProjectDataProvider<T>` requires them even for effectively read-only data.
- **Sharing one `set*`/`subscribe*` across multiple `get*` methods.** Each `get*` needs its own paired `set*` and `subscribe*` — the data provider service does not allow shared partners.
- **Implementing `subscribe*` body in C# or TS.** `subscribe*` is auto-generated by the TS data provider service from the events emitted by `Set*`. You only declare it in the TS `.d.ts`; never write a body for it in either language.
- **Forgetting to call `SendDataUpdateEvent` from a C# `Set*`.** The write succeeds but no `subscribe*` callback ever fires, because the TS data provider service never sees the change.
- **Using `get`/`set`/`subscribe` as a prefix for a non-contract helper method.** Those prefixes opt the method into the data provider contract; for extra (non-contract) methods, use any other appropriate verb (e.g. `lookUp*`, `compute*`, `list*`).

#### A capability not every PDP can serve is its own `projectInterface`

A method on a Project Data Provider is **never optional** — not `method?()` on the engine type, and not "required on the consumer but optional on the engine" (`adr-pdp-methods-are-never-optional`). Every method a `projectInterface` declares is required of every PDP that advertises it and present on every PDP a consumer obtains through it. So when a capability cannot be served by every PDP that serves the interface it would naturally belong to — `listExtensionDataQualifiers` is the shipped example: every base PDP serves `platform.base`, but a PDP over a remote store may be unable to enumerate — give it its **own** `projectInterface` and require the method there. `platform.extensionDataEnumeration` is the shipped example:

- **Declare the interface where the capability's owner lives.** A capability an extension owns is declared in that extension's `types/*.d.ts` and registered in that file's `papi-shared-types` block, as steps 5 and 6 above do for `platformScripture.BookSummary`, even when the C# PDP is what serves it. Only a core platform concept belongs in core. `platform.extensionDataEnumeration` is one, because it extends `platform.base`'s extension data, so its types live in `src/shared/models/project-data-provider.model.ts` and `src/declarations/papi-shared-types.ts`.
- **Declare the method once, engine-side, and reuse it consumer-side.** Put the method on a `With…Methods` type carrying the full contract in its TSDoc, and make the consumer type `IProjectDataProvider<TheDataTypes> & WithTheMethods`, registered under the interface name in `ProjectDataProviderInterfaces`. This is the split `platform.base` already uses for `getExtensionData`; for this interface the two types are `WithProjectDataProviderEngineExtensionDataEnumerationMethods` and `IExtensionDataEnumerationProjectDataProvider`. A `list*`-style method has no data type, so its data-types record is `{}` (`ExtensionDataEnumerationProjectDataTypes`); `ExtractDataProviderDataTypes` resolves a provider with no data types to `{}` explicitly, because the generic `infer` branches cannot.
- **C#: one constant, one list entry, one registration.** Add the name to `c-sharp/Projects/ProjectInterfaces.cs`, add it to the published and/or unpublished lists in `LocalParatextProjects.cs` (published projects are readable, so a read-only capability belongs in both), and register the wire method in the PDP's `GetFunctions()` override — not in the abstract `ProjectDataProvider`, which models `platform.base` for every subclass.
- **Engines claim it or leave it off.** A TS engine that serves it adds the name to its interfaces tuple and `implements` the `With…Methods` type alongside `IBaseProjectDataProviderEngine` (`hello-rock3`); one that cannot serve it simply does not claim the interface (`platform-lexical-tools`) — no throwing stub. Never extend the `platform.base` registration guard (`project-data-provider.service.ts`, which checks only `getExtensionData` and `getSetting`).
- **Consumers discover it from metadata, never by probing.** Check `projectInterfaces` on `papi.projectLookup.getMetadataForProject` (or filter with `includeProjectInterfaces`), then `papi.projectDataProviders.get('platform.extensionDataEnumeration', projectId)`, which throws for a project that does not advertise it. Probing for the method cannot work: a PDP reached over the network is a `createRemoteProxy` (`network-object.service.ts`) that fabricates a request function for *any* property name, so `pdp.method?.()` never short-circuits — it calls and then rejects — while a PDP in the calling process is a local proxy where the property is genuinely absent and a direct call throws synchronously. Interface advertisement is the one discovery mechanism that works on both paths, and it lets a consumer shipped separately from the platform fall back cleanly on a platform that predates the capability. See "Drive variant/visibility logic from `projectInterfaces`" below.
- **Name it with a non-magic verb** (`list*`, `lookup*`) per the naming rule above: it has no paired `set*`/`subscribe*`, so a `get*` name would fail registration for want of a setter.

Rationale and rejected alternatives: `adr-pdp-methods-are-never-optional` and `adr-pdp-enumerates-extension-data-qualifiers` in `Architecture-Decisions.md`.

#### Drive variant/visibility logic from `projectInterfaces`, not a `ProjectKind` enum

A `projectInterface` (the capability names a project advertises, registered as above) answers "what can this project do?" — and that is the question UI variant and visibility logic should ask. Do NOT reintroduce a PT9-style `ProjectKind` typology ("standard" / "resource" / "note-type") that asks "what category is this project in?"; PT10's extensibility model is interface-based, so a global `ProjectKind` enum would have to be updated every time an extension adds a new project type.

Instead, read the `projectInterfaces: string[]` from project metadata (e.g. `papi.projectLookup.getMetadataForProject(projectId)`) and check for the capability by name with `.includes(...)` against a named interface constant — the shipped idiom:

```typescript
// e.g. src/shared/services/project-data-provider.service.ts:114
projectInterfaces.includes(PROJECT_INTERFACE_PLATFORM_BASE);
// or against a specific capability such as 'platformScripture.USFM_BookChapterVerse'
projectInterfaces.includes(scriptureInterfaceName);
```

(`src/shared/models/project-lookup.service-model.ts` uses the same `.includes(...)` check when matching PDP factories and enriching metadata.) Keep the interface-name constant in one shared place so the name convention is encoded once. This keeps an extension's new project type working with zero changes to a central enum, and avoids a wrong-shape "fetch a project-type setting" lookup. Each PT9 project variant maps cleanly onto a combination of interface checks.

**One exception: telling a published resource from a translation project.** When the question really is "is this a published resource?" (for example, a resource has no Text Collection of its own), read the `platform.isPublished` project setting — see `isProjectPublished` in `extensions/src/platform-scripture-editor/src/platform-scripture-editor.utils.ts`. Do not use `platform.isEditable`: it is a project-wide switch on editing the Scripture text, so a translation project can have it off. And do not infer it from `projectInterfaces`: both Paratext factories advertise the same reading and text-connection interfaces, and the ones only unpublished projects add (comments, PT9 interlinear) describe capabilities that happen to coincide with being unpublished today, not the category itself. Rationale: `adr-column-3-panels-are-told-their-project` in [Architecture-Decisions.md](Architecture-Decisions.md).

**Projects that cannot be opened.** A project whose metadata carries `unsupportedReason` (a localize key; today, Study Bible Additions) is enumerated but cannot be opened. A list for picking or opening a project must leave it out, or, where users open projects (Home, New Tab, the Simple-mode picker), show it disabled with the localized reason. Until Study Bible Additions projects are supported, Send/Receive lists still show it but greyed out and not selectable, and Home's Sync/Get is disabled for it (`adr-sba-not-syncable-from-dialog-or-home`); scheduled and automatic syncs are not blocked. Treat an absent or empty reason, or a failed lookup, as openable. C# refuses its text with an error containing `(PROJECT_OPEN_BLOCKED)`; turn that into the reason. Rationale: `adr-unsupported-project-reason` in [Architecture-Decisions.md](Architecture-Decisions.md).

**A user may have no projects at all.** A packaged build installs no sample project, so an empty project list is a real, common state, not only "still loading". Do not assume at least one project exists, and do not read an empty lookup as "not loaded yet" without a way to tell the two apart. Today that is: after an empty answer, ask the C# Paratext factory (`platform.Paratext-pdpf`) directly with `getAvailableProjects({})` and trust the empty answer only if it also returns none (see `use-project-presence.hook.ts`). A factory being listed as registered is not enough, because the lookup silently skips a factory it cannot reach. Make the lookup through `getMetadataForAllProjectsWithoutRetries`, because the retrying lookup holds an empty answer for its 30 s startup grace period. Rationale: `adr-sample-project-dev-runs-only` in [Architecture-Decisions.md](Architecture-Decisions.md).

### Test Infrastructure

- **Framework:** NUnit 4.0.1
- **Test SDK:** Microsoft.NET.Test.Sdk v17.9.0
- **Location:** `c-sharp-tests/{FeatureArea}/`

**Base Classes:**
- `PapiTestBase` - For tests needing PAPI client simulation
  - Provides `CreateDummyProject()`, `CreateProjectDetails()`
  - Provides `VerifyUsfmSame()`, `VerifyUsxSame()` for text comparison

**Mock/Dummy Objects:**
- `DummyScrText` - In-memory Paratext ScrText (complete file manager with in-memory storage)
- `DummyPapiClient` - Simulates PAPI client, tracks sent events
- `DummyLocalParatextProjects` - Allows fake project addition
- `DummyParatextProjectDataProvider` - In-memory file storage

**Fixture Setup Pattern:**
```csharp
[SetUpFixture]
public class FixtureSetup
{
    [OneTimeSetUp]
    public void RunBeforeAnyTests() => ParatextGlobals.Initialize(testFolder);

    [OneTimeTearDown]
    public void RunAfterAnyTests() => Directory.Delete(testFolder, true);
}
```

**Test Parameterization:**
```csharp
[TestCase(1, 1, 0, @"\id GEN \ip intro \c 1 ")]
[TestCase(1, 2, 1, @"\v 1 verse one ")]
public void TestMethod(int bookNum, int chapterNum, int verseNum, string expected)
{
    // Test implementation
}
```

---

## Advanced C# Patterns

These patterns cover cross-cutting concerns that implementers need to understand when building features in the C# backend.

### Exception Handling

Custom exception types with structured data for domain-specific errors.

**Pattern:**
```csharp
// Custom exception with structured properties
public class MissingBookException(int bookNum, string projectId)
    : Exception($"Book number {bookNum} not found in project {projectId}.")
{
    public int BookNum { get; } = bookNum;
    public string ProjectId { get; } = projectId;
}
```

**When to create custom exceptions:**
- Domain-specific errors that need structured metadata
- Errors that cross process boundaries (will be serialized)
- Errors that callers need to handle differently

**Existing exceptions:**
- `MissingBookException` - Book not found in project
- `PermissionsException` - User lacks required permissions

**Location:** `c-sharp/` (root level for shared exceptions)

#### Partial-success Result contract (multi-item operations)

A multi-item PAPI operation (copy/import/delete a set of books) should NOT abort the whole batch on the first failure. Return a result record carrying `{ Success, Errors[], Warnings[] }` and accumulate per-item failures *inside* the loop — catch the per-item exception, append it to `Errors`, and continue — rather than throwing out of the loop.

- `Success` is typically `Errors.Length == 0` (optionally also requiring at least one item to have succeeded).
- Examples: `CopyBooksResult` / `ImportBooksResult` / `CreateBooksResult` in `c-sharp/ManageBooks/` carry structured `AlertEntry[]` (they capture ParatextData alerts — see **AlertCapture** below); `DeleteBooksResult` uses `List<string>`. The element type depends on whether the operation captures ParatextData alerts.

Reserve `throw` (with `PlatformErrorCodes.WithCode`) for whole-operation preconditions that fail before the loop (missing project, non-admin, etc.), not for individual item failures.

### PlatformError Codes (across the PAPI wire)

When a C# exception crosses the PAPI wire boundary and the TS caller needs a machine-readable error code (`PERMISSION_DENIED`, `NOT_FOUND`, `UNAVAILABLE`, `INVALID_ARGUMENT`, `FAILED_PRECONDITION`, …), throw an exception built by `PlatformErrorCodes.WithCode(code, message)`.

`WithCode` returns an `InvalidOperationException` and sets `ex.Data["platformErrorCode"] = code`. The exception *type* is informational only — the wire protocol keys solely off `Exception.Data`, which `PapiJsonRpc` (`c-sharp/PapiJsonRpc.cs`, the `JsonRpc` that `PapiClient` uses) serializes as `error.data.data.platformErrorCode` next to StreamJsonRpc's usual error fields; main relays only the error's `code`, `message` and this platform code (see `adr-platform-error-code-crosses-json-rpc`). A consumer that must tell two refusals apart that share a code uses a message sentinel (`ProjectOpenBlockedException.Sentinel`, the `(SYNC_BUSY)` marker the sync queue keys on). On the TS side, `src/shared/services/network.service.ts` extracts `response.error.data?.data?.platformErrorCode` and forwards it to `newPlatformError(message, code)`, so the same string round-trips through JSON-RPC without re-encoding.

The 16-value code set in `c-sharp/PlatformErrorCodes.cs` (`ABORTED`, `ALREADY_EXISTS`, `CANCELLED`, `DATA_LOSS`, `DEADLINE_EXCEEDED`, `FAILED_PRECONDITION`, `INTERNAL`, `INVALID_ARGUMENT`, `NOT_FOUND`, `OUT_OF_RANGE`, `PERMISSION_DENIED`, `RESOURCE_EXHAUSTED`, `UNAUTHENTICATED`, `UNAVAILABLE`, `UNIMPLEMENTED`, `UNKNOWN`) mirrors the TS `PlatformErrorCode` union in `lib/platform-bible-utils/src/platform-error.ts`. (`PlatformErrorCodes` also exposes `Throw(code, message)` — marked `[DoesNotReturn]` — and `TryGetCode(ex, out code)` for the catch side.)

**Pattern:**
```csharp
throw PlatformErrorCodes.WithCode(
    PlatformErrorCodes.PermissionDenied,
    "You must be an administrator on this shared project.");
```

**Avoid:**
- Throwing a *custom exception type* across the PAPI wire to signal a code — richer types do not survive the JSON-RPC serializer any better and complicate catch blocks. Use `WithCode` on the standard exception instead.
- String-matching on `ex.Message` in TS — read the `platformErrorCode` property off the caught `PlatformError` instead.

**Location:** `c-sharp/PlatformErrorCodes.cs`

### Capturing ParatextData alerts (`AlertCapture`)

ParatextData surfaces user-facing warnings and errors by calling `Alert.Show` / `Alert.ShowLater` on the globally-installed `Alert.Implementation`. A WinForms host pops these in a dialog; a headless data-provider process has nothing to show them, so by default they are silently swallowed. To return them across the PAPI wire instead, install an `AlertCapture : Alert` implementation and scope-capture the alerts a call raises.

- Install `AlertCapture` as `Alert.Implementation` once at startup.
- Wrap any ParatextData call that may raise alerts in a capture scope, then project the captured entries into the wire result:

  ```csharp
  using var alertScope = AlertCapture.StartCapture();
  // ... run the ParatextData operation that may raise Alert.Show/ShowLater ...
  var entries = alertScope.Entries; // List<AlertEntry>
  ```

- `AlertCapture` keeps the active scope in an `AsyncLocal<AlertScope?>`, so each async wire call captures only its own alerts even when calls run concurrently. Nested scopes save and restore the parent on dispose.
- Partition the captured `List<AlertEntry>` (the `Entries`) into the result's `Warnings` / `Errors` `AlertEntry[]` arrays (e.g. `AlertCapture.PartitionAlertsByLevel`, whose `out` params are those arrays) so the caller gets structured feedback instead of a swallowed message.
- Outside any scope, `AlertCapture` falls back to `Console.WriteLine` plus a negative `AlertResult`.

Don't call `Alert.Show` from your own orchestrator code as poor-man's logging — put the message in the structured result field instead.

**Location:** `c-sharp/ParatextUtils/AlertCapture.cs`, `c-sharp/ParatextUtils/AlertEntry.cs`. Reference consumer: `c-sharp/ManageBooks/ImportBooksOrchestrator.cs`.

### Logging

Uses Console for output to be logged. Do **NOT** use System.Diagnostics.Trace.

**Pattern:**
```csharp
Console.WriteLine($"Processing feature: {featureName}");
```

**Anti-Pattern:**
```csharp
System.Diagnostics.Trace.WriteLine($"Processing feature: {featureName}");
```

### JSON Serialization Converters

Custom converters for types that don't serialize naturally.

**Pattern:**
```csharp
public class MyTypeConverter : JsonConverter<MyType>
{
    public override MyType? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        // Parse JSON and return object
    }

    public override void Write(Utf8JsonWriter writer, MyType value, JsonSerializerOptions options)
    {
        // Write object as JSON
    }
}
```

**Registering converters:**
```csharp
// In SerializationOptions.cs
public static JsonSerializerOptions CreateSerializationOptions()
{
    var options = new JsonSerializerOptions
    {
        Encoder = JavaScriptEncoder.Create(UnicodeRanges.All),
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = false,
    };
    options.Converters.Add(new MyTypeConverter());
    return options;
}
```

**Existing converters:**
- `VerseRefConverter` - Paratext verse references
- `PlatformCommentConverter` - Project comments (with the `PlatformCommentThread*` family alongside)
- `InventoryOptionValueConverter` - Inventory option values
- `InternetSettingsMementoConverter` - Internet settings

**Location:** `c-sharp/JsonUtils/`

### Writing ParatextData files (Settings.xml / project files)

When a feature writes files that ParatextData must later read back (`Settings.xml`, project metadata, config files), `XmlSerializer`'s default output diverges from PT9's hand-written format in ways that make ParatextData silently skip the project or crash on load. These writes are project-data mutations, so the entry point performing them must open with the mandatory `SendReceiveWriteLock.EnterWrite` gate (see **Project write-locking** under Multi-threaded/Concurrent Code). Match PT9's conventions exactly:

- **Booleans** serialize as `true`/`false`, but PT9 expects `T`/`F`.
- **Enums** serialize as their member *names*, but PT9 expects the numeric values.
- **GUIDs** from `Guid.NewGuid()` are dashed and 36 chars; `HexId.FromStr()` rejects that form. Project GUIDs must be 40-char hex strings — use `HexId.CreateNew()`, not `Guid.NewGuid()`.
- **Field set** must match PT9: same element names, element order, and presence. If PT9's file has 30 fields and yours has 8, the missing fields will make the file unreadable. Don't emit extra XML namespace attributes unless PT9 does.

After writing, verify ParatextData can round-trip the file: call `ScrTextCollection.RefreshScrTexts()`, confirm `ScrTextCollection.ScrTexts(IncludeProjects.AllAccessible)` includes the project, and read back key properties (name, language, versification). Compare the generated file against a known-good PT9 reference before trusting it.

### Multi-threaded/Concurrent Code

#### Bridging sync/async code

Use ThreadingUtils to bridge between sync/async code

```csharp
// Synchronous wrapper for async call
protected void DoSomething(T parameter1, string description = "function call description")
{
    ThreadingUtils.RunTask(DoSomethingAsync(parameter1), description, ThreadingUtils.DefaultTimeout);
}
```

**Location:** `c-sharp/ThreadingUtils.cs`

**Don't async-wrap synchronous work.** Register a NetworkObject/DataProvider delegate as a plain synchronous `Func<>` (not `async Task`) when the underlying SDK work is CPU-bound and synchronous — e.g. ParatextData walks. Wrapping such work in `Task.Run` adds overhead with no I/O interleaving benefit and obscures stack traces. Still thread a `CancellationToken` through for cooperative cancellation. Reach for `async Task<T>` only when you are genuinely bridging synchronous work to async consumers via `ThreadingUtils`.

#### Handling incoming PAPI calls

Assume registered methods will be called concurrently. If some methods are not thread safe, lock all registered methods for the network object or data provider to achieve thread safety.

```csharp
internal sealed class MyDataProvider : NetworkObjects.DataProvider
{
    private readonly Dictionary<string, MyData> _dataByKey = new();
    private readonly object _lock = new();

    protected override List<(string functionName, Delegate function)> GetFunctions()
    {
        return [("getSomething", GetSomething), ("setSomething", SetSomething)];
    }

    protected MyData GetSomething(string scope)
    {
        if (string.IsNullOrEmpty(scope)) return null;
        lock (_lock)
        {
            return _dataByKey[scope];
        }
    }

    protected bool SetSomething(string scope, MyData data)
    {
        if (string.IsNullOrEmpty(scope)) return false;
        lock (_lock)
        {
            _dataByKey[scope] = data;
        }
        SendDataUpdateEvent("MyDataType", "MyDataProvider updated Something");
        return true;
    }
}
```

#### Concurrent collections

Use to achieve thread safety without locking for simple key-value access

```csharp
private readonly ConcurrentDictionary<string, Worker> _workersByJobId = new();

// Thread-safe add
_workersByJobId.TryAdd(jobId, worker);

// Thread-safe get or add
var worker = _workersByJobId.GetOrAdd(jobId, _ => new Worker());

// Thread-safe remove
_workersByJobId.TryRemove(jobId, out _);
```

#### Interlocked

Use to achieve thread safety without locking for atomic counter/flag operations

```csharp
Interlocked.Add(ref _totalCount, itemList.Count);
```

#### Double-checked locking for cached-instance factories

For a factory that lazily creates and caches one instance per key, use the `ConcurrentDictionary` check → `lock` → re-check → create sequence. The lock-free first check handles the common (already-cached) path without contention; the re-check inside the lock prevents two callers from both creating the instance.

```csharp
// Lazy-per-key GetOrAdd: creation is single-flighted per key with no shared lock.
private readonly ConcurrentDictionary<string, Lazy<ParatextProjectDataProvider>> _pdpMap = new();

var lazyPdp = _pdpMap.GetOrAdd(
    projectID,
    id => new Lazy<ParatextProjectDataProvider>(() => CreateProvider(id))
);
return lazyPdp.Value;
```

**When:** factory patterns with cached instances. Verified in `c-sharp/Projects/ParatextProjectDataProviderFactoryBase.cs` (`GetOrAdd` with `Lazy<T>`).

**Why:** `Lazy<T>` inside `GetOrAdd` keeps creation single-flighted per key without any cross-key lock. This superseded the earlier `_creationLock` double-checked-locking idiom in #2579 (2026-07-23), which caused cross-project lock contention.

#### Atomicity

If concurrent calls require more than a single operation to update shared state, then you **must** lock to achieve atomicity.

```csharp
private readonly ConcurrentDictionary<string, string> _dictionary1 = new();
private readonly ConcurrentDictionary<string, string> _dictionary2 = new();
private readonly object _lock = new();

// ❌ Incorrect - multiple operations required to access shared state without locking
public void NotThreadSafe(string key1, string key2, string value)
{
    _dictionary1.TryAdd(key1, value);
    _dictionary2.TryAdd(key2, value);
}

// ✅ Correct - Locking when multiple operations required to access shared state
public void ThreadSafe(string key1, string key2, string value)
{
    lock (_lock)
    {
        _dictionary1.TryAdd(key1, value);
        _dictionary2.TryAdd(key2, value);
    }
}

// ✅ Correct - No locking required because atomic operation used to access shared state
public void ThreadSafe(string key1, string value)
{
    _dictionary1.TryAdd(key1, value);
}
```

#### Project write-locking — reuse `ParatextData.WriteLockManager`

To protect a project during a multi-step mutation (file swap, book copy/import/delete), obtain an exclusive write lock from ParatextData rather than rolling your own. PT10 already uses this primitive directly: `c-sharp/Projects/ParatextProjectDataProvider.cs` (via `RunWithinLock`, scope `WriteScope.EntireProject`) and `DeleteBooksOrchestrator` (scope `WriteScope.ProjectText`). Copy/Import don't call it themselves — they rely on ParatextData's own internal locking (`ImportSfmText.ImportBooks` / `PutText`) and only map the resulting `LockNotObtainedException`.

```csharp
// ObtainLock returns null when the lock can't be obtained — never assume success.
WriteLock writeLock = WriteLockManager.Default.ObtainLock(WriteScope.EntireProject(scrText))
    ?? throw PlatformErrorCodes.WithCode(PlatformErrorCodes.FailedPrecondition, "The project is busy.");
```

`ObtainLock` **returns null** when the lock is unavailable (it does not throw); callers convert that null — or an inactive lock — into a `LockNotObtainedException` (or a `PlatformError`) and handle it as a failed precondition, not a crash. `LockNotObtainedException` itself is thrown by higher-level ParatextData helpers (`ScrText`, `ScrTextCollection`) and by paranext-core's own null checks. When porting PT9 code that uses this lock, the lock logic and `LockNotObtainedException` port across without rewrite.

**`WriteLockManager` does not replace the mandatory Send/Receive write gate.** Independently of any `WriteLockManager` lock, every C# entry point that mutates project data (books, settings, extension data) must open with `using var _ = SendReceiveWriteLock.EnterWrite(projectId);` — the in-process gate required by CLAUDE.md's "Send/Receive Write Gate" section (`c-sharp/Projects/SendReceive/SendReceiveWriteLock.cs`; `ParatextProjectDataProvider` applies it via its `EnterSyncWriteScope()` helper, e.g. `c-sharp/Projects/ParatextProjectDataProvider.cs:347`, directly above the `RunWithinLock` usage referenced above). The two locks answer different questions: `SendReceiveWriteLock` fences mutations against an in-flight Send/Receive, while `WriteLockManager` protects a multi-step mutation against other writers — a gated entry point may still need a `WriteLockManager` lock inside it, and vice versa never substitutes. `SendReceiveWriteLockCoverageTests` fails the build on any ungated write site.

### PAPI Event/Request Registration

Low-level patterns for registering handlers on the PAPI network.

**Registering request handlers:**
```csharp
await PapiClient.RegisterRequestHandlerAsync(
    $"object:{networkObjectName}.{functionName}",
    functionDelegate,
    optionalTimeout
);
```

**Registering event handlers:**
```csharp
papiClient.RegisterEventHandler(
    "platform.settingsServiceUpdate",
    (JsonElement eventParams) =>
    {
        // Handle the event
    }
);
```

**Sending events:**
```csharp
await PapiClient.SendEventAsync(
    "platform.dataProviderUpdate",
    new { dataScope = scopeValue }
);
```

**Location:** `c-sharp/PapiClient.cs`

### Settings and Configuration Access

**Services:**
- `SettingsService` - Platform settings
- `SharedStoreService` / `SharedStore` - Cross-process shared data
- `ProjectSettingsService` - Project settings validation
- `LocalizationService` - Localized strings

**Location:** `c-sharp/Services/`

#### Platform Settings (via PAPI)

```csharp
// Get setting (synchronous wrapper)
public static T? GetSetting<T>(PapiClient papiClient, string key)
{
    return ThreadingUtils.GetTaskResult(
        papiClient.SendRequestAsync<T?>("platform.settingsServiceGet", [key]),
        $"SettingsService.GetSetting for {key}",
        ThreadingUtils.DefaultTimeout
    );
}

// Set setting
public static void SetSetting(PapiClient papiClient, string key, object value)
{
    ThreadingUtils.GetTaskResult(
        papiClient.SendRequestAsync<bool>("platform.settingsServiceSet", [key, value]),
        $"SettingsService.SetSetting for {key}",
        ThreadingUtils.DefaultTimeout
    );
}
```

**Location:** `c-sharp/Services/SettingsService.cs`

#### Cross-Process Shared Data (Distributed Store with Lamport Clock)

For settings that must reside in multiple processes for performance reasons (only one writer allowed)

```csharp
// Initialize shared store
await SharedStoreService.InitializeAsync(papiClient);
papiClient.SetSharedStore(SharedStoreService.GetSharedStore());

// Access shared values
var store = SharedStoreService.GetSharedStore();
var value = store.Get<T>(key);
store.Set(key, newValue);
```

**Location:** `c-sharp/Services/SharedStore.cs`

#### Validating Project Settings

```csharp
public static bool IsValid(
    PapiClient papiClient,
    object? newValue,
    object? currentValue,
    string key,
    object? allChanges)
{
    // Validate project-specific setting change
}
```

**Location:** `c-sharp/Services/ProjectSettingsService.cs`

#### Loading Localized Strings

```csharp
DoSomething(
    arg1,
    LocalizationService.GetLocalizedString(
        PapiClient,
        "%localization_key_for_error_message%",
        $"Default value for error message"
    )
);
```

**Location:** `c-sharp/Services/LocalizationService.cs`

### NetworkTimeout Attribute

Attribute-based timeout configuration for network methods. If the method does not return within the timeout, a JSON-RPC error will be returned over JSON-RPC.

**Pattern:**
```csharp
[NetworkTimeout(15000)]  // 15 second timeout
public object? GetData(string selector)
{
    // Implementation
}
```

**Location:** `c-sharp/NetworkTimeoutAttribute.cs`

### Identifiers (API Design)

Represent entity IDs as `string` (GUID form) on both the C# and TS sides of any PAPI contract.

- Avoid: `int` IDs, or custom/strongly-typed ID wrapper types, in wire contracts.
- Why: a plain string GUID round-trips through JSON-RPC unchanged and stays consistent across the C#/TS boundary and across systems. Example: `c-sharp/Projects/ScrTextExtensions.cs` surfaces a project's `scrText.Guid.ToString()` as its identifier.

### Visibility and Access Modifiers

Standard visibility patterns for different component types.

| Component Type | Visibility | Reason |
|----------------|------------|--------|
| Static services | `internal static class` | Only used within C# backend |
| DataProviders | `internal sealed class` | Single implementation, not inherited |
| Workers | `internal sealed class` | Implementation detail |
| Exceptions | `public class` | May cross process boundaries |
| Result records | `public record` | Returned via PAPI |
| Options records | `public record` | Passed via PAPI |

**Pattern:**
```csharp
// Internal service - not exposed outside C# process
internal static class FeatureService { }

// Internal sealed DataProvider
internal sealed class FeatureDataProvider : DataProvider { }

// Public exception for serialization
public class FeatureException : Exception { }

// Public records for PAPI communication
public record FeatureResult { }
public record FeatureOptions { }
```

### File Organization Patterns

**Principle**: One file per type. Do not combine multiple types into a single file except for one case: a record type is used by another record type exclusively. Then the exclusive record types should be in the same file with the shared record type.

```csharp
// ✅ Correct - One class in a file
internal sealed class FeatureService
{
}
```

```csharp
// ✅ Correct - Exclusively used records share file with primary record
public record FeatureRecord
{
    public string Data { get; set; }
    public FeatureRecordAttribute Attribute { get; set; }
}

public record FeatureRecordAttribute
{
}
```

```csharp
// ❌ Incorrect - two or more shared types in a file
public enum Enum1
{
}

public enum Enum2
{
}

public enum Enum3
{
}
```

**File-scoped namespaces**: Always use `namespace X;` (no braces), not `namespace X { }`

```csharp
// ✅ Correct - file-scoped namespace
namespace Paranext.DataProvider.Feature;

public record MyRecord { }

// ❌ Incorrect - block-style namespace
namespace Paranext.DataProvider.Feature
{
    public record MyRecord { }
}
```

### Initialization Order

Critical initialization sequence in Program.cs.

**Pattern:**
```csharp
// 1. Initialize infrastructure first
await SharedStoreService.InitializeAsync(papi);
papi.SetSharedStore(SharedStoreService.GetSharedStore());
SettingsService.Initialize(papi);

// 2. Create providers and factories
var factory = new ParatextProjectDataProviderFactory(papi);
var inventoryProvider = new InventoryDataProvider(papi);
var checkRunner = new CheckRunner(papi);

// 3. Register in parallel where possible. RegisterDataProviderAsync registers
//    AND starts each provider — StartDataProviderAsync is a protected override
//    hook (DataProvider.cs), not a caller API, so there is no separate start step.
await Task.WhenAll(
    factory.InitializeAsync(),
    inventoryProvider.RegisterDataProviderAsync(),
    checkRunner.RegisterDataProviderAsync()
);
```

**Key ordering rules:**
1. SharedStore must initialize before PapiClient uses it
2. Settings service must initialize before providers that need settings
3. Use `Task.WhenAll` for independent parallel operations

**Location:** `c-sharp/Program.cs`

---

## TypeScript Patterns

### Per-window services: service router + service shard

A service whose state belongs to ONE window (open web views, notification toasts, dialogs, focus)
cannot be a single service host, because there can be several windows. Use the router/shard pair —
the vocabulary and diagram are in
[Architecture.md](Architecture.md#service-router-and-service-shard).

**Shard side** (`src/renderer/services/{service}.service-shard.ts`) — one per window:

```typescript
await networkObjectService.set<WebViewServiceType>(
  `${NETWORK_OBJECT_NAME_WEB_VIEW_SERVICE}-${globalThis.windowId}`,
  papiWebViewService,
  // Distinct object type per service, so a router filters for exactly the shards it wants
  WEB_VIEW_SERVICE_SHARD_OBJECT_TYPE,
  getServiceShardAttributes(globalThis.windowId),
);
```

A shard that is a data provider passes the same two arguments to
`dataProviderService.registerEngine`, which forwards them to `networkObjectService.set`.

**Router side** (`src/main/services/{service}.service-router.ts`) — one for the app:

```typescript
const webViewShards = createServiceShardIndex<WebViewServiceType>({
  objectType: WEB_VIEW_SERVICE_SHARD_OBJECT_TYPE,
  resolveShard: (networkObjectId) => networkObjectService.get<WebViewServiceType>(networkObjectId),
});
const getTargetWebViewShard = createTargetShardResolver(
  NETWORK_OBJECT_NAME_WEB_VIEW_SERVICE,
  webViewShards,
);

// Declared as the service it claims the name of, so a member added to the service interface fails
// to compile until the router publishes it
const webViewServiceRouter: WebViewServiceType = {
  someMethodThatJustGoesToTheTargetWindow: async (...args) =>
    (await getTargetWebViewShard()).someMethodThatJustGoesToTheTargetWindow(...args),
  /* events, fan-outs, owner-routed methods */
};

await networkObjectService.set<WebViewServiceType>(
  NETWORK_OBJECT_NAME_WEB_VIEW_SERVICE,
  webViewServiceRouter,
);
```

**A router may claim command or request names instead of a network object** — the dialog, Usersnap
and BookChapterControl routers do, and the scripture navigation commands are a command-only module
with no service behind them at all. The shard index and target resolver are identical; what changes
is that there is no service interface to declare the router as, so nothing type-checks the set of
names it claims:

```typescript
export async function startUsersnapServiceRouter(): Promise<void> {
  // Nothing derives owner-vs-focus routing from a command's parameters any more, so each router
  // states how it routes what it claims and this reports a command whose parameters say otherwise
  assertCommandRoutingMatchesDocs('Usersnap service router', [
    { commandName: 'platform.usersnapSubmitIdea', docs: USERSNAP_COMMAND_DOCS[...], routing: 'focus' },
    /* ...one per claimed command */
  ]);

  await networkService.registerRequestHandler(
    serializeRequestType(CATEGORY_COMMAND, 'platform.usersnapSubmitIdea'),
    async () => (await getTargetUsersnapShard()).submitIdea(),
    USERSNAP_COMMAND_DOCS['platform.usersnapSubmitIdea'],
  );
}
```

Pin the claimed-name set with an exact-set test in `src/main/services/__tests__/` — that test is
what the type annotation does for the network object shape, and it is the only thing that catches a
name this router is responsible for silently going unregistered.

**Do:**

- Register the router during main startup, before any window is created, so it claims the generic
  name first.
- Give each service its own `objectType` string. Not one generic `'windowScopedService'` — filtering
  for exactly what you want beats filtering everything and re-filtering on an attribute.
- Write fan-outs (`getAllOpenWebViewDefinitions`, notification `dismiss`) by hand. Asking every
  window is the meaningful answer for those, not a missing abstraction.
- Ask only ready windows in a fan-out (`getReadyWindowIds`), and treat "could not ask" as different
  from "answered no." "Could not ask" means a window that **was serving and stopped**
  (`getUnreachableWindowIds`) — not one that has never started. A window still starting holds
  nothing, so leaving it out costs nothing; a window that was alive with work open in it must not be
  silently indistinguishable from a window that does not exist.

**Don't:**

- Discover a shard by rebuilding its window-scoped id. The id exists because `object:{id}.{method}`
  derives from it; discovery goes through the index.
- Register a globally-unique name from renderer platform code.
- Register a command or request name from renderer platform code at all, scoped or not. A command
  that has to run in one window is registered in main and forwarded to that window's shard as a
  method call — the shard's interface is what keeps the two sides in step, where a per-window name
  list has to be maintained by hand. (Extension and web-view code registering its own commands
  through `papi.commands.registerCommand` is unaffected, as is a name derived from a per-instance id
  only one window can hold — the web view message channel, `webViewMessage:{webViewId}`.)
- Build the request type of a shard method (`object:{id}.{method}`) by hand, to set a timeout on it
  or otherwise name it. Ask the index for the id the shard ANNOUNCED
  (`getShardNetworkObjectId`) and build the request type with
  `getNetworkObjectMethodRequestType` — a name aimed at a spelling the window does not answer to
  fails silently, since writing it succeeds and nothing ever reads it.
- Cache a resolved shard in the router. `networkObjectService.get` already caches, serializes
  concurrent lookups, and drops what it holds on disposal; a second cache can only go stale, and
  a stale entry answers for a window that has gone.

### App-global services: service host in main + predicting cache

A service whose state belongs to the whole APP rather than to any window (the scroll group
references, the current theme) cannot be a shard, and cannot be routed either — a router picks one
window to answer and no window has the right answer. Host it in the process that outlives every
window, and give each renderer a cache instead of an authority. Predict only where the UI has a
SYNCHRONOUS WRITER — the scroll group does, the theme does not, and a cache with no writer to predict
is just a cache. See
`adr-scroll-group-hosted-in-main`
and `adr-theme-hosted-in-main`;
worked examples: `src/main/services/scroll-group.service-host.ts` +
`src/renderer/services/scroll-group.service.ts` (predicting), and
`src/main/services/theme.service-host.ts` + `src/renderer/services/theme.service.ts` (read-only).

**Host side** (`src/main/services/{service}.service-host.ts`) — one for the app:

```typescript
// Registered during main startup, BEFORE createWindow(), so it is there for the first render
await networkObjectService.set<IScrollGroupHostService>(
  NETWORK_OBJECT_NAME_SCROLL_GROUP_SERVICE,
  scrollGroupService,
  'object',
  undefined,
  // Per-method x-experimental for the cache-keeping methods only, so the stable ones stay unmarked
  { methods: [{ name: 'getScrollGroupSnapshot', 'x-experimental': true /* ... */ }] },
);

// A host that is a DATA PROVIDER registers the same way, with the OpenRPC documentation in the
// fifth parameter — the theme host is one (`dataProviderService.registerEngine`)
await dataProviderService.registerEngine(themeServiceDataProviderName, engine, undefined, undefined, {
  methods: [{ name: 'migrateStoredThemeState', 'x-experimental': true /* ... */ }],
});
```

**Cache side** (`src/renderer/services/{service}.service.ts`) — one per window:

```typescript
// 1. Seeded synchronously at module load from what main put on the window's URL: React renders
//    before any service has started, and the *Sync readers are called during that render
seedCacheBeforeFirstRender();

// 2. Started later: subscribe to the host's events, then take a snapshot. Neither may fail startup
export async function startScrollGroupService(): Promise<void> {
  subscribeToScrollGroupUpdates();
  await handOverPreviouslyStoredState();
  try {
    await seedCacheFromHost();
  } catch (e) {
    logger.error(/* the cache is usable without it; the next event catches it up */);
  }
}

// 3. A sync write predicts locally, then reconciles with the host
export function setScrRefSync(/* ... */): boolean {
  if (predictedNoChange && hasSeededFromHost) return false;
  applyToCache(/* ... */);
  sendPredictedWriteToHost(scrollGroupId, (host) => host.setScrRef(/* ... */));
  return true;
}
```

**Do:**

- Host app-global state in main, the one process that cannot close. Every window can be closed at
  any moment, so state held in one is only as durable as that window; main's registration is held
  for the life of the app. This is the placement rule the rest of this section builds on — the cache,
  the URL seed, and the prediction all follow from the authority living in main.
- Pass the state a new window needs through the per-window query-param object in `main.ts`
  (`SCROLL_GROUP_STATE_QUERY_PARAMETER` / `THEME_STATE_QUERY_PARAMETER`, alongside `WINDOW_ID`) and
  seed the cache from it at module load. A cache that can only be filled by a round trip serves the
  default value to the first render. Handle "main does not know yet" — omit the parameter, and let
  the renderer fall back to what it can read for itself.
- Keep that query parameter as fresh as the cache, with `refreshWindowCreationState`
  (`src/renderer/services/window-creation-state.util.ts`). A RELOAD replays the URL main built when
  the window was created, and by then the window's own pre-host store has been handed over and
  deleted, so the URL is the only seed a reloaded document has: without the refresh it comes up on
  the state the window OPENED on. One `history.replaceState` per change — same document, no
  navigation, every other parameter carried over, and skipped when the query already says it. Do NOT
  reach for a second seed source (a "what this window last held" `localStorage` key) or for
  `performance.getEntriesByType('navigation')[0].type === 'reload'` to choose between two seeds:
  seeds that are always fresh never disagree, and a `localStorage` key is profile-wide where the URL
  is per window.
- Never key anything by a window's URL: the seed above rewrites it for as long as the window is
  open. Chromium keys a `file://` page's zoom by its URL, which is why interface scaling does not
  use that zoom (`adr-interface-scaling-is-per-window-zoom`).
- Make `papi.{service}` in the renderer resolve to the cache rather than to the shared network proxy.
  Web views take `window.papi` from the window hosting them, so two authorities in one window means
  the hook and `papi` can disagree about the same instant.
- Treat "the cache says nothing changed" as untrustworthy until the first snapshot has landed, and
  send the write anyway. The reconcile only ever runs on a write that was sent.
- Debounce the host's persistence and flush it on `will-quit`. Every `localStorage.setItem` in main
  is a synchronous fsync on the event loop that carries the whole app's JSON-RPC traffic.
- Persist what was adopted BEFORE recording that the migration ran, when taking over state from a
  store the host cannot read. One file per key means no atomicity across them, and the other order
  can strand a profile as migrated-with-nothing-migrated. Write the value the host could never
  derive for itself first — user-defined themes, not a current theme that has a default.
- Write the key that the "do I already have state of my own?" flag reads LAST, of all the keys one
  persist touches. The same no-atomicity fact applies WITHIN a single persist: a failure part-way
  strands one key, and the flag's key is what decides how the next start reads what is left. Last, a
  stranded write leaves the flag closed and the whole write is simply retried. First, it leaves the
  flag open over state that was never finished, so the retry is REFUSED rather than repeated — and
  the offering window deletes its copy on being told so.
- Make the host's "do I already have state of my own?" flag evidence of a USER ACTION, never of a
  write the host derived. Both worked examples need one and they answer it differently for a real
  reason: the scroll group's is memory (`Object.keys(scrRefs).length > 0`, which is only non-empty
  once something was navigated), while the theme host writes its value keys on its own during
  startup — matching the theme type to the machine's dark-mode preference persists a current theme
  on the first start of a dark-mode machine — so IT seeds from a dedicated marker key that only the
  setters and an adoption write. Seeding from the value keys reads the host's own writes back as a
  user choice one restart later, refuses a handover that has not happened, and the offering window
  deletes its copy on the refusal. Keep "may I adopt an offer?" and "do I have state worth handing a
  new window?" as two questions: they have different answers.
- Await `app.whenReady()` inside the host's start function if it touches ANY Electron API
  (`nativeTheme`, `screen`, `powerMonitor`, `session`) — those are unusable before `ready`, so the
  engine cannot be built at module load. Know what that costs: the start function is awaited in
  `main.ts`'s app-global batch, so everything after that batch — the .NET data provider and the
  extension-host spawn — is behind `ready` too. Measure it with `PT_STARTUP_MARKS` (README §
  Startup performance) rather than assuming.
- Re-take a subscription the host depends on whenever its provider is announced
  (`onDidCreateNetworkObject`), not once at startup, when that provider is registered by another
  process. Main's app-global hosts start BEFORE the extension host is spawned and
  `platform.restartExtensionHost` replaces it mid-session, so a one-shot subscription can be taken
  before the provider exists and is never re-armed after a restart. Anchor any deadline that depends
  on the subscription's data to the data's arrival, not to this process's age — process age is not a
  bound on when another process publishes.

**Don't:**

- Read a per-machine fact (OS dark mode, locale, display scaling) once per window. Read it in main —
  `nativeTheme.shouldUseDarkColors` plus `nativeTheme.on('updated')` for dark mode — and let the
  host derive from it, so N windows cannot disagree and there is no per-window listener to unwind.
- Reach for your own process's data provider when you ARE the host process. Main's title bar reads
  the theme host's module directly; going through the provider would put a JSON-RPC round trip
  between a change and the object in the next module that already knows.
- Let a persist failure abort the broadcast. The broadcast is what keeps the other windows agreeing;
  the file only decides what the next start opens on.
- Leave a failed resync unretried. Without a retry — or a re-arm on the next inbound event — the
  window shows a value the host rejected for the rest of the session, and every later write in that
  group starts from it.
- Add a second module named after the service. The `*.service.ts` that already exists in each process
  grows the cache; a new one beside it is a second answer to the same question.

### Per-web-view state lives in the web view definition

State belonging to **one open pane** goes in that web view's `SavedWebViewDefinition.state`, written
with `updateWebViewDefinition` (a React view reaches it with `useWebViewState`). The dock layout
serializes it, so it survives a restart and travels with the tab when the tab moves to another window.

State that must **outlive the pane** — a user-level default, or per-project memory such as "what this
project's editor was last set to" — goes in **user settings**: a visible setting for a default the
user controls, a hidden one for the memory.

**Avoid** a parallel per-web-view store. A `Record` keyed by web view id inside a service is a second
copy of the definition's state, and it has to be taught by hand about every open, move, reload and
close the definition already handles.

State kept in a definition needs to say **what it belongs to** whenever the pane can be re-pointed at
another project: a re-point keeps the web view id and the view rebuilds its definition by spreading
its own saved state, so the old project's state arrives looking like state chosen for the new one.
Store the identity beside the value and check it. Content zoom stamps
`platform.contentZoomIdentity` (`kind:identity`) alongside its levels and re-seeds the pane from
memory when the two disagree.

Reference: content zoom keeps the pane's own levels under `platform.contentZoomLevels` in the
definition state, and the default and per-project memory in the `platform.webViewContentZoom` and
`platform.webViewContentZoomMemory` settings
(`src/renderer/services/web-view-content-zoom.service.ts`). Rationale and rejected alternatives:
`adr-per-web-view-state-lives-in-the-definition` in
[Architecture-Decisions.md](Architecture-Decisions.md).

### Command Naming

- **Pattern:** `'{extensionName}.{commandName}'`
- **Convention:** Lowercase extension name, camelCase command name

**Examples:**
- `'platformScripture.openCharactersInventory'`
- `'platformScripture.openFind'`
- `'helloRock3.helloRock3'`
- `'helloSomeone.helloSomeone'`

### Command Registration

```typescript
const commandPromise = papi.commands.registerCommand(
  'extensionName.commandName',
  asyncFunctionHandler,
  {
    method: {
      summary: 'Command description',
      params: [
        {
          name: 'paramName',
          required: false,
          summary: 'Parameter description',
          schema: { type: 'string' },
        },
      ],
      result: {
        name: 'return value',
        summary: 'Return value description',
        schema: { type: 'string' },
      },
    },
  },
);

context.registrations.add(await commandPromise);
```

### Type Declarations

**Location:** `extensions/src/{extension}/src/types/{extension}.d.ts`

**Pattern:**
```typescript
declare module '{extension-name}' {
  // Import shared types
  import type { DataProviderDataType, IDataProvider } from '@papi/core';

  // Define data types
  export type MyDataTypes = {
    DataTypeName: DataProviderDataType<Selector, ReturnType, SetType>;
  };

  // Define provider interface
  export type IMyProvider = IDataProvider<MyDataTypes> & {
    methodName(param: Type): Promise<Result>;
  };
}

declare module 'papi-shared-types' {
  // Extend global interfaces
  export interface CommandHandlers {
    'extensionName.commandName': (param: Type) => Promise<Result>;
  }

  export interface DataProviders {
    'extensionName.dataName': IMyProvider;
  }

  export interface SettingTypes {
    'extensionName.settingName': SettingType;
  }
}
```

### Extension Structure

```
extensions/src/{extension}/
├── src/
│   ├── main.ts                    # Entry point with activate/deactivate
│   ├── types/
│   │   └── {extension}.d.ts       # Type declarations
│   ├── web-views/                # (or flat in src/ — both layouts are used)
│   │   ├── *.web-view.tsx         # React web view components
│   │   └── *.web-view.scss        # Web view styles
│   ├── models/
│   │   └── *-provider-engine.model.ts  # Data provider implementations
│   └── services/
│       └── *.service.ts           # Business logic services
├── contributions/                  # JSON contribution files
├── assets/                        # Icons and static assets
├── manifest.json                  # Extension metadata
└── package.json                   # npm package metadata
```

### Extension Activate Function

```typescript
export async function activate(context: ExecutionActivationContext): Promise<void> {
  // Register commands, validators, web views, data providers, etc.

  // All registrations must be added to context.registrations:
  context.registrations.add(
    await commandPromise,
    await webViewProviderPromise,
    // ... all other registrations
  );
}

// Optional - only implement if cleanup is needed
export async function deactivate(): Promise<boolean> {
  return true;
}
```

### DataProviderDataType Format

```typescript
DataProviderDataType<Selector, ReturnType, SetType>
```

- **Selector:** Type of the get/subscribe selector (use `undefined` if no selector)
- **ReturnType:** What `get` returns (can include `undefined` for missing data)
- **SetType:** What `set` accepts (`never` if read-only)

**Examples:**
```typescript
// Read-write with number selector
RandomNumber: DataProviderDataType<number, number, number>;

// Read-only with no selector
Names: DataProviderDataType<undefined, string[], never>;

// Scripture data
BookUSFM: DataProviderDataType<SerializedVerseRef, string | undefined, string>;
```

---

## Scripture References Across Projects (Versification)

A `SerializedVerseRef` is only meaningful in the **versification** of the project that produced it:
the same book/chapter/verse numbers can point to a different verse — or to no verse — under another
project's versification. **Any time a Scripture reference moves from one project to another** —
scroll-group sync, cross-project navigation, showing one project's current reference in another
project's editor or resource — the reference **must be converted into the target project's
versification**. Never assume two projects share a versification.

- **In React (renderer and web views), use the scroll-group hooks — they convert for you, given
  your project.** `useScrollGroupScrRef(scrollGroupScrRef, setScrollGroupScrRef, projectId)` only
  converts when you pass the consuming project's `projectId` as the third argument; omit it and the
  hook returns the raw verse reference with no conversion and no error. Pass `projectId` whenever
  conversion may be needed. Its web-view counterpart `useWebViewScrollGroupScrRef()` is unaffected —
  it reads `projectId` from the web view definition automatically. Prefer these hooks over
  converting by hand.
- **Elsewhere (C#/Node, or non-React callers), use the PAPI command**
  `platformScripture.mapVerseRefBetweenProjects` directly. See its TSDoc/OpenRPC documentation for
  the exact contract.

**Do not skip the conversion just because both projects report the same
`platformScripture.versification` setting.** That setting is only the base `ScrVersType` and does not
capture `custom.vrs`, so two projects can report the same base type yet map differently. Let the
hook or command decide with the real `ScrVers`; a genuinely identical versification is a cheap no-op.

---

## Writes Paratext Refuses Outright (Repair at the Save Boundary)

Some project writes are not partially accepted or coerced — `ParatextData` refuses the whole write.
Refusals of that kind are **self-perpetuating** whenever the content that caused them lives in a
surface that goes on holding it: the refusal changes nothing on screen, so the next save sends the
same refused content, and the feature appears to stop working with nothing to tell the user why.

**Repair the content on the way out; do not prevent the edit that produced it.** A refused write is
a writer constraint, not a typing rule, and policing it at the keystroke changes how the editing
surface behaves — and diverges from Paratext 9, which lets the typing happen and fixes the content
in its own save path.

**Repair in EVERY layer that can originate the write, not just the backend.** A correction made only
in C# is invisible to a focused editor: `useEditorPdpSync`
(`extensions/src/platform-scripture-editor/src/use-editor-pdp-sync.hook.ts`) defers an incoming PDP
update for up to `EDITOR_OWNERSHIP_WINDOW_MS` while the editor is focused and recently edited, so
the editor keeps its own uncorrected document and writes it back over the correction. Concretely:

- **The originating surface repairs its own content**, pushes the repaired document back into
  itself, and tells the user. The push-back is what breaks the loop — without it the same repair
  fires again on every later save.
- **The backend repairs as a backstop**, silently, for writers that do not correct their own
  content. A backstop that fires on traffic from an already-repairing surface means that surface's
  repair has a gap, so keep the two in agreement.
- **Scope the repair to the write that knows the answer.** Only a write aimed at a single chapter
  knows which `\c` is the right one; a book-level write legitimately carries one per chapter and
  must be left alone.
- **Check what else the refusal was catching.** A repair makes every write of that shape succeed,
  including ones the refusal was stopping for a different reason. The chapter-number refusal also
  stopped one chapter's content being written into another, which the editor attempts after
  navigation while it still holds the chapter it is leaving. The editor guards that
  separately (`isEditorContentForChapter`).

**Chapter markers — the invariant both ports must hold.** A restored `\c` for any chapter after the
first goes at **position 0**. Nothing may precede it, not even an `\id` book node typed into the
chapter, because `ScrText.ValidateChapterNumber` refuses a later chapter carrying any content ahead
of its marker ("Text present before chapter marker."). Chapter 1 is the sole exception: its marker
stays behind the author's introduction and may legitimately be absent altogether. The two
implementations — `extensions/src/platform-scripture-editor/src/chapter-marker-repair.util.ts` (USJ)
and `c-sharp/Projects/ChapterMarkerCorrection.cs` (USFM) — must agree, and both are pinned to
Paratext 9's `UsfmEditorTextLoader.FixChapterNumbers` test table.

See `adr-chapter-marker-repair-at-the-save-boundary` for the why and the alternatives rejected.

---

## Experimental APIs

The `@experimental` marker applies to any PAPI surface — whether built into the platform or contributed by an extension.

**New API is experimental by default.** Mark every new public API experimental — a new command, data provider, network object or event, settings key, exported type, function, component or hook, and a new member or parameter added to an existing stable declaration. Leave the marker off only when you are very confident the contract is solid, general-purpose and will hold, and say why in the PR description so the reviewer can weigh that call. Removing or reshaping a stable API is a breaking change that needs a deprecation cycle (see [API Surface TSDoc Requirements](Code-Style-Guide.md#api-surface-tsdoc-requirements)); an experimental one can change without one. Most new API fits at least one of these:

- APIs designed for one particular UI or use case rather than a broad audience.
- APIs whose shape is likely to change as you learn how they're used.
- APIs added to unblock a feature without long-term-suitability review.
- APIs not yet covered by tests in a meaningful way.

In `platform-bible-react` and `platform-bible-utils`, export a new symbol from the `./experimental` entry point (`src/experimental.ts`), not `src/index.ts`; that entry point is itself the marker. The exception is a symbol used only by a new experimental member of a stable export, such as the type of a new experimental prop on a stable component: export it from `src/index.ts` beside that export and put `@experimental` on its declaration. A symbol that a stable declaration depends on — a type a stable type extends, or a stable prop's type — is stable in effect, because a stable type must not inherit from the no-guarantees tier (see the `PaletteItem` comment in `platform-bible-utils`'s `src/experimental.ts`); it has to meet the very-confident bar instead.

On every surface, a new member on a declaration that is already stable gets `@experimental` on the member itself. A new parameter cannot carry its own tag, and `@experimental` on the function would badge the whole stable function, so say it in the parameter's `@param` text instead, for example ``@param waitMs Experimental: may change or disappear without notice. The longest to wait…``. The wire marker is per method, so `'x-experimental': true` would mark the whole stable method experimental too: leave it off, and start the parameter's `summary` with `[EXPERIMENTAL] ` instead (`EXPERIMENTAL_OPENRPC_PREFIX`, the prefix the platform puts on experimental methods' summaries). Set the method's flag only when the method itself is new. For a C#-registered method, `ExperimentalMethodDocumentation` always sets the flag, so build its `OpenRpcSingleMethodDocumentation` directly with `Experimental` unset and the note in the parameter's summary.

Outside `platform-bible-react` and `platform-bible-utils`, for everything else, mark both places below when you can.

### TSDoc (for IDE/type consumers)

Add `/** @experimental */` to the type or member.

**Cascade caveat — tag every member in extension `.d.ts` files.** TypeDoc (0.28.3+) treats `@experimental` as a built-in modifier tag and cascades it from an interface to its members — but **only in TypeDoc-generated output** (the `papi.d.ts` API site and the `platform-bible-react` / `platform-bible-utils` doc builds). It does **not** cascade in normal TypeScript or editor IntelliSense: a consumer hovering a method of an `@experimental` interface sees nothing on the method itself. Extension `.d.ts` files (e.g. `platform-scripture.d.ts`) and web-view-local interfaces are **not** run through TypeDoc — they ship as-is and are read by other extensions via IntelliSense. So in those files, tagging the interface alone is not enough: **put `@experimental` on each method (and other member) individually**, not just on the container type. (In `papi.d.ts` / `platform-bible-react` / `platform-bible-utils`, the container-level tag is sufficient because TypeDoc cascades it.)

### Wire (for runtime/OpenRPC consumers)

Pass `'x-experimental': true` in the registration's documentation object. The marker becomes visible in the live OpenRPC document at the WebSocket `rpc.discover` endpoint.

### Quick reference per surface

| Surface | TSDoc location | Wire field path |
|---|---|---|
| Commands | `CommandHandlers` entry in `papi-shared-types` augmentation | `commandDocs.method['x-experimental']: true` |
| Network objects | (TSDoc on the interface + each experimental method) | Whole object: `networkObjectService.set(..., { 'x-experimental': true })` (5th-param documentation object; fans out to every method). Only specific methods: give the 5th-param documentation a `methods: [{ name, 'x-experimental': true, params, result }]` entry per method — a per-method value wins over the object-level default, so omit the top-level flag to mark a subset of an otherwise-stable object. |
| Data providers | (TSDoc on the data type interface) | Whole provider: `dataProviderService.registerEngine(..., { 'x-experimental': true })` (5th param, a `NetworkObjectDocumentation`). Only some methods (for example, one new data type's): give that documentation a `methods` entry per method instead, as for network objects. |
| WebView providers | (TSDoc on the provider type) | `webViewProviderService.registerWebViewProvider(..., undefined, { 'x-experimental': true })` |
| Project data providers | `ProjectDataProviderInterfaces` entry | Each PDP: return `{ projectDataProviderEngine, documentation: { 'x-experimental': true } }` from `createProjectDataProviderEngine`. Only some methods: `methods` entries in that envelope `documentation` instead, as for network objects. `registerProjectDataProviderEngineFactory(..., undefined, { 'x-experimental': true })` marks only the factory's own methods, not its PDPs'; those are the platform-defined `getAvailableProjects` / `getProjectDataProviderId`, so the factory needs no marker of its own. |
| Network events | `NetworkEvents` entry in `papi-shared-types` augmentation | `createNetworkEventEmitterAsync(name, { notification: { 'x-experimental': true } })` |
| Menus (extension points) | (none — JSON contribution) | `"isExperimental": true` next to `"isExtensible": true` |
| Settings / project settings | `SettingTypes` / `ProjectSettingTypes` entry in `papi-shared-types` augmentation | (none — settings contributions have no experimental field) |

The wire-field column above shows the **TypeScript** registration functions. Network
objects, data providers, and project data providers registered from the **.NET data
provider** do not use those functions — they register over the wire from C# and use the
C# path below instead.

### C# (backend-registered surfaces)

C#-registered network objects / data providers / PDPs carry the marker **only on the
wire** (there is no C# TSDoc layer — mark the TS-facing interface, if any, with
`@experimental` separately). The `network:registerMethod` wire call already accepts an
optional documentation argument — the C# counterpart of the TS
`SingleMethodDocumentation` — which the main process emits into the OpenRPC document.

**Build docs with the `ExperimentalMethodDocumentation` factory** (`c-sharp/NetworkObjects/Documentation/`; every doc it builds carries `x-experimental: true`). Complex record params/results use the `"object"` type rather than a fully-expanded schema:

```csharp
using static Paranext.DataProvider.NetworkObjects.Documentation.ExperimentalMethodDocumentation;

Create(
    "Summary of the method.",
    [Param("input", "The input.", "object")],
    ResultOf("object", "The result"));
```

Pass a `NetworkObjectDocumentation` to `RegisterNetworkObjectAsync`. It mirrors the
TypeScript `NetworkObjectDocumentation`: an object-level `Experimental` flag that
**cascades** to the `object:{name}` existence method AND every function, plus optional
per-method `Methods` for richer docs.

**Object-wide** (the whole network object is experimental) — set `Experimental = true`.
It marks the existence method and every function automatically (functions without their
own `Methods` entry get a bare marker). Add `Methods` for richer per-function docs:

```csharp
await RegisterNetworkObjectAsync(
    NetworkObjectName,
    functions,
    createdDetails,
    new NetworkObjectDocumentation
    {
        Experimental = true,                       // cascades to object:{name} + every function
        Methods = BuildExperimentalDocumentation(), // optional richer per-method docs
    });
```

`{ Experimental = true }` alone (no `Methods`) is enough to mark the whole object.

**Per-method** (only some methods experimental — e.g. one projectInterface on a PDP that
also exposes stable ones like USFM/USJ) — leave `Experimental` unset and list only the
experimental functions in `Methods`. The existence method and unlisted functions stay
unmarked. For a data provider, override `DataProvider.GetNetworkObjectDocumentation()`:

```csharp
protected override NetworkObjectDocumentation GetNetworkObjectDocumentation() =>
    new()
    {
        // Experimental left unset → object + stable interfaces stay unmarked
        Methods = new Dictionary<string, OpenRpcSingleMethodDocumentation>
        {
            ["getFinalVerseNumber"] = Create("…", [Param("bookNum", "…", "number")], ResultOf("number", "…")),
            // … only the experimental functions
        },
    };
```

`PapiClient.RegisterRequestHandlerAsync` also takes an optional `documentation:` argument
for marking a single standalone method. Reference implementations:
`EnhancedResourceFactory`, `ChecklistNetworkObject`, `ManageBooksService` (object-wide),
and `ParatextProjectDataProvider` (per-method versification). Verify the result against the
live OpenRPC document via the `rpc.discover` WebSocket method — C# changes require a data
provider restart (no hot-reload).

### What experimental does NOT do

The `@experimental` marker is **informational only** — experimental APIs behave identically to stable ones at runtime. There is no opt-in mechanism, no runtime gate, and no change to how calling code works. The marker exists so consumers can tell which APIs are safe to depend on long-term.

### Graduating out of experimental

Once an API has a settled shape, meaningful test coverage, and has been validated against real use cases, remove the `@experimental` TSDoc tag and the `'x-experimental': true` field from its registration; for a parameter, remove the experimental note from its `@param` text and its `summary`. When the change touches anything `papi.d.ts` is generated from, regenerate it (`npm run build:types`).

In `platform-bible-react` and `platform-bible-utils`, add the export to `src/index.ts` and **keep** it in `src/experimental.ts` for a transition, so code in other repos that imports it from `/experimental` keeps compiling until it moves. In the same change, move the in-repo importers to the main entry point and rebuild the committed `dist` (for a `platform-bible-utils` symbol, `platform-bible-react`'s too, since its bundle embeds the code it imports through `platform-bible-utils/experimental`). Comment the kept export with the Platform.Bible release after which it goes, and remove it in a later change, at least one release on. Exporting from both entry points costs little: the library build puts a module both entry points use in a shared chunk, so exporting from both does not duplicate its runtime code; only the declaration is repeated, once in each entry point's `.d.ts`. That repetition matters only for a class with `private`, `protected` or `#private` members (or a type containing one), whose two declarations are not assignable to each other — keep the transition short for one of those.

As of 2026-12, there is no scheduled review that graduates APIs; graduate one deliberately, in its own change, when it meets that bar.

### Deprecation note for events

`papi.network.createNetworkEventEmitter` (sync) is deprecated as of 8 June 2026. Use `createNetworkEventEmitterAsync` for new code. Events created via the sync API are not centrally registered and do not appear in the OpenRPC document.

The legacy `getNetworkEvent<T>(name)` overload that takes an explicit type parameter is also deprecated. Declare the event in `NetworkEvents` and call `getNetworkEvent('event.name')` without `<T>` to get inference.

## Context Keys

Context keys are named facts in a flat, in-memory store shared by every process, read by menu
`when`/`enabledWhen`/`checkedWhen` expressions (see "Menu Availability" in
[Entry-Point-Guide.md](Entry-Point-Guide.md)). All of this surface is `@experimental`. Rules that
hold for every producer:

- A key is at least two dot-separated segments of `[A-Za-z0-9_-]`; values are `string`, `boolean`
  or number. Prefix it with the producing component (`platform.` is reserved for the platform).
- Publish a plain fact, scoped by key construction (`<ext>.project.{projectId}.canCreateComments`).
- One producer process per key. A TypeScript process refuses (logs, does not throw) a write to a
  key another process wrote first; the .NET store does not check, so a C# write to another
  process's key takes it over. Either way two producers on one key race, so keep exactly one. The
  store releases a TypeScript process's keys when it disconnects, so a restarted producer
  republishes under the same key (the .NET process has no in-app restart and is not tracked). A
  producer's `remove` also releases its key for any process, and a `set` refused because another
  live process owned the key is applied once the key is released. C# `Remove` writes a live default
  value (for example `null`, or `false` for a bool), not a release.
- Publishing must never break the producer: a failed `Set` is logged and the work continues.
- Publish when the fact becomes known and again whenever it changes. Consumers treat an unpublished
  key as false.

**From C#.** Build the key string and publish through `ContextKeysService.Instance.Set`
(`c-sharp/Services/ContextKeysService.cs`, whose `Instance` is the process-wide `ContextKeys` over the
shared store) on load and on every change of the fact. For unit tests, accept an optional
`ContextKeys? contextKeys = null` constructor parameter that falls back to
`ContextKeysService.Instance`, as
`InternetSettingsDataProvider` and `ParatextProjectDataProvider` do; do not add a required
dependency, because nothing in production constructs one. Catch and log any exception from `Set`
instead of letting it reach the data provider. The typed shared-store keys in
`c-sharp/Services/SharedStoreKeys.cs` mirror the TypeScript typed keys in `shared-store.service.ts`
(the file says to keep them in sync); a change to one needs the same change in the other.

**From an extension (extension host).** Call `papi.contextKeys.set(key, value)` when the fact
changes and `papi.contextKeys.remove(key)` when it stops applying. Read with `papi.contextKeys.get`.
There is no public change subscription: context keys are facts for menus, not a state bus; react
to the underlying state's own data provider or event.

**From a web view.** Publish from an effect that owns the state, set a key when its value changes,
and remove every key it set in the effect's cleanup so a closed tab leaves nothing behind. Key the
name by `webViewId`. A web view that renders its own menu evaluates it with `useEvaluatedMenu` from
`@papi/frontend/react`, passing a memoized template-variable object.

---

## Naming Conventions Summary

| Category | Pattern | Example |
|----------|---------|---------|
| C# Namespace | `Paranext.DataProvider.{Area}` | `Paranext.DataProvider.Projects` |
| C# Service | `{Name}Service` | `AppService`, `SettingsService` |
| C# DataProvider | `{Name}DataProvider` | `ParatextProjectDataProvider` |
| TS Command | `'{extensionName}.{commandName}'` | `'platformScripture.openFind'` |
| TS Setting | `'{extensionName}.{settingName}'` | `'helloRock3.personName'` |
| TS DataProvider | `'{extensionName}.{dataName}'` | `'helloSomeone.people'` |
| TS WebView | `'{extensionName}.{viewName}'` | `'helloRock3.projectWebView'` |
| Test File | `{Feature}Tests.cs` | `ProjectServiceTests.cs` |

---

## Key Files Reference

### C# Entry Points
- `c-sharp/Program.cs` - Application entry point
- `c-sharp/PapiClient.cs` - Core PAPI communication

### Base Classes
- `c-sharp/NetworkObjects/DataProvider.cs` - Abstract data provider base
- `c-sharp/NetworkObjects/NetworkObject.cs` - Abstract network object base
- `c-sharp/Projects/ProjectDataProvider.cs` - Abstract project data provider

### Test Base
- `c-sharp-tests/PapiTestBase.cs` - Base class for integration tests
- `c-sharp-tests/DummyScrText.cs` - In-memory ScrText mock
- `c-sharp-tests/FixtureSetup.cs` - Global test fixture

### TypeScript Core
- `src/declarations/papi-shared-types.ts` - Global type extensions
- `extensions/src/platform-scripture/src/main.ts` - Example extension
