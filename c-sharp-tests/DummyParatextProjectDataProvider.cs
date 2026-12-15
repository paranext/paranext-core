using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Services;

namespace TestParanextDataProvider
{
    [ExcludeFromCodeCoverage]
    internal class DummyParatextProjectDataProvider : ParatextProjectDataProvider
    {
        private readonly Dictionary<string, byte[]> _inMemoryFiles = new();

        public DummyParatextProjectDataProvider(
            string name,
            PapiClient papiClient,
            ProjectDetails projectDetails,
            LocalParatextProjects paratextProjects,
            ContextKeys? contextKeys = null
        )
            : base(name, papiClient, projectDetails, paratextProjects, contextKeys) { }

        /// <summary>
        /// The names this PDP would register as wire methods, so tests can assert the wire surface
        /// a given project's interface list produces.
        /// </summary>
        public List<string> GetRegisteredFunctionNames() =>
            GetFunctions().Select(function => function.functionName).ToList();

        /// <summary>
        /// The stream names this PDP currently holds data for, so tests can assert which calls
        /// create files and which do not.
        /// </summary>
        public List<string> GetStoredStreamNames() => [.. _inMemoryFiles.Keys];

        /// <summary>
        /// The exact bytes stored under <paramref name="streamName"/>, so tests can assert the
        /// on-disk encoding.
        /// </summary>
        public byte[] GetStoredBytes(string streamName) => _inMemoryFiles[streamName];

        /// <summary>
        /// Stores <paramref name="bytes"/> under <paramref name="streamName"/> as they are, so tests
        /// can read documents that no write through this provider would produce.
        /// </summary>
        public void SetStoredBytes(string streamName, byte[] bytes) =>
            _inMemoryFiles[streamName] = bytes;

        protected override IProjectStreamManager CreateStreamManager(ProjectDetails projectDetails)
        {
            return new InMemoryStreamManager(this);
        }

        #region InMemoryStreamManager class

        private sealed class InMemoryStreamManager : IProjectStreamManager
        {
            private readonly DummyParatextProjectDataProvider _owner;

            public InMemoryStreamManager(DummyParatextProjectDataProvider owner)
            {
                _owner = owner;
            }

            #region Implementation of IProjectStreamManager

            public void Initialize()
            {
                // Nothing to do
            }

            public string[] GetExistingDataStreamNames(string? underPath = null)
            {
                // Stream names are already '/'-joined here, so a plain prefix match gives the same
                // recursive, relative, forward-slash names the file-based manager produces
                if (!string.IsNullOrEmpty(underPath))
                    ProjectStreamNames.EnsureValid(underPath);
                var prefix = string.IsNullOrEmpty(underPath) ? "" : $"{underPath}/";
                return
                [
                    .. _owner
                        ._inMemoryFiles.Keys.Where(streamName =>
                            streamName.StartsWith(prefix, StringComparison.Ordinal)
                        )
                        .Select(streamName => streamName[prefix.Length..])
                        .Where(ProjectStreamNames.IsValid)
                        .OrderBy(streamName => streamName, StringComparer.Ordinal),
                ];
            }

            public Stream? GetDataStream(string streamName, bool createIfNotExists = false)
            {
                // The rule every real stream manager applies, so provider tests see its rejections
                ProjectStreamNames.EnsureValid(streamName);
                if (_owner._inMemoryFiles.TryGetValue(streamName, out byte[]? existingFile))
                    return new InMemoryFile(_owner, streamName, existingFile);

                return createIfNotExists ? new InMemoryFile(_owner, streamName) : null;
            }

            public bool DeleteDataStream(string streamName)
            {
                throw new NotImplementedException();
            }

            #endregion
        }

        #endregion

        #region InMemoryFile class

        private sealed class InMemoryFile : MemoryStream
        {
            private readonly DummyParatextProjectDataProvider _owner;
            private readonly string _streamName;

            public InMemoryFile(
                DummyParatextProjectDataProvider owner,
                string streamName,
                byte[] existingData
            )
                : base(existingData)
            {
                _owner = owner;
                _streamName = streamName;
            }

            /// <summary>
            /// A new, empty stream. It is recorded at once rather than on dispose, as a file opened
            /// with <see cref="FileMode.OpenOrCreate"/> exists before anything is written to it, so
            /// tests see a stream that is created and then abandoned.
            /// </summary>
            public InMemoryFile(DummyParatextProjectDataProvider owner, string streamName)
            {
                _owner = owner;
                _streamName = streamName;
                _owner._inMemoryFiles[streamName] = [];
            }

            protected override void Dispose(bool disposing)
            {
                if (disposing)
                    _owner._inMemoryFiles[_streamName] = ToArray();

                base.Dispose(disposing);
            }
        }

        #endregion
    }
}
