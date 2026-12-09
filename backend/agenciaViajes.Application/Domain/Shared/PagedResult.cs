namespace agenciaViajes.Application.Domain.Shared;

public sealed record PagedResult<T>(
    IReadOnlyList<T> Items,
    int Page,
    int PageSize,
    int TotalCount)
{
    public PagedResult<TDestination> Map<TDestination>(Func<T, TDestination> map) =>
        new(Items.Select(map).ToList(), Page, PageSize, TotalCount);
}

public static class PaginationParameters
{
    public const int DefaultPageSize = 25;
    public const int MaxPageSize = 100;

    public static (int Page, int PageSize, int Offset) Normalize(int page, int pageSize)
    {
        var normalizedPage = Math.Max(page, 1);
        var normalizedPageSize = pageSize <= 0
            ? DefaultPageSize
            : Math.Min(pageSize, MaxPageSize);
        var offset = (int)Math.Min(
            ((long)normalizedPage - 1) * normalizedPageSize,
            int.MaxValue);

        return (normalizedPage, normalizedPageSize, offset);
    }
}
