namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// How the books in a project's files differ from those at a revision: the result of the
/// <c>getBooksChangedSince</c> command. Matches TS <c>BooksChangedSince</c>.
/// </summary>
/// <param name="Changed">Numbers of the books in both whose text differs.</param>
/// <param name="Added">Numbers of the books in the project now but not in the revision.</param>
/// <param name="Deleted">Numbers of the books in the revision but not in the project now.</param>
/// <param name="UnderOtherName">Those of <paramref name="Changed"/> and <paramref name="Deleted"/>
/// that can be read but not restored (see <see cref="RestoreBooksStatus.BookUnderOtherName"/>).
/// </param>
public record BooksChangedSince(int[] Changed, int[] Added, int[] Deleted, int[] UnderOtherName);
