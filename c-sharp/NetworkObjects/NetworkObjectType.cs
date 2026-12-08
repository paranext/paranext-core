using System.Diagnostics.CodeAnalysis;

namespace Paranext.DataProvider.NetworkObjects;

public static class NetworkObjectType
{
    public const string CHECK_RUNNER = "checkRunner";
    public const string DATA_PROVIDER = "dataProvider";

    [SuppressMessage(
        "Naming",
        "CA1720:Identifier contains type name",
        Justification = "Names the PAPI network object type \"object\"; renaming this public constant would ripple through every registration and test that uses it"
    )]
    public const string OBJECT = "object";
    public const string PROJECT_DATA_PROVIDER_FACTORY = "pdpFactory";
    public const string PROJECT_DATA_PROVIDER = "pdp";
}
