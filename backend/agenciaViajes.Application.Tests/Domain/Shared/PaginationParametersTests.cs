using agenciaViajes.Application.Domain.Shared;
using FluentAssertions;

namespace agenciaViajes.Application.Tests.Domain.Shared;

public class PaginationParametersTests
{
    [Theory]
    [InlineData(0, 0, 1, PaginationParameters.DefaultPageSize)]
    [InlineData(-2, 10, 1, 10)]
    [InlineData(3, 500, 3, PaginationParameters.MaxPageSize)]
    [InlineData(2, 25, 2, 25)]
    public void Normalize_ClampsPageAndPageSize(int page, int pageSize, int expectedPage, int expectedPageSize)
    {
        var result = PaginationParameters.Normalize(page, pageSize);

        result.Page.Should().Be(expectedPage);
        result.PageSize.Should().Be(expectedPageSize);
        result.Offset.Should().Be((expectedPage - 1) * expectedPageSize);
    }

    [Fact]
    public void Normalize_SaturatesOffsetForVeryLargePage()
    {
        var result = PaginationParameters.Normalize(int.MaxValue, PaginationParameters.MaxPageSize);

        result.Offset.Should().Be(int.MaxValue);
    }
}
