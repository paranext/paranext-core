using System.Text.Json;
using System.Text.Json.Serialization;

namespace Paranext.DataProvider.Projects;

[JsonConverter(typeof(ResourceReferenceConverter))]
public abstract record ResourceReference
{
    public string Name { get; init; } = string.Empty;

    /// <summary>
    /// Project-scope (Send/Receive'd) admin flag: when set, this resource is in the text collection
    /// by default. Consumed by the shared layout and, for Bible-text resources, by the Scripture
    /// Text Grid, where it also seeds new users' per-user overlay on first open.
    /// Understood on every reference type; null/absent means no admin preference. Serialized only
    /// when non-null.
    /// </summary>
    public bool? IsInTextCollection { get; init; }

    /// <summary>
    /// User-scope (NOT Send/Receive'd) flag: whether the current user has included this resource
    /// from their personal list in the text collection. Nullable/absent by default; meaningful only
    /// for Bible-text references. Serialized only when non-null.
    /// </summary>
    public bool? IsInTextCollectionForUser { get; init; }

    /// <summary>
    /// Forward-compat passthrough for JSON/XML properties this build does not recognize, so a
    /// re-serialize preserves them instead of dropping them. Because <see cref="ResourceReference"/>
    /// uses a custom <see cref="ResourceReferenceConverter"/>, <c>[JsonExtensionData]</c> is not
    /// honored automatically — the converter captures/rewrites these manually.
    /// </summary>
    /// <remarks>
    /// TRANSITION-WINDOW RISK: builds released before this field existed have no passthrough, so
    /// during a mixed-version rollout an old build can still drop the new flags on write-back. This
    /// is inherent to introducing passthrough and cannot be fixed in already-shipped builds.
    /// </remarks>
    public Dictionary<string, JsonElement>? ExtraData { get; init; }
}
