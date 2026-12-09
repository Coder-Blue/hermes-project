using client.Core.Validation;

using Xunit;

namespace client.Tests;

public sealed class AgeGateTests
{
    [Theory]
    [InlineData("2008-12-09", "2026-12-09", true)]
    [InlineData("2008-12-10", "2026-12-09", false)]
    [InlineData("2008-12-08", "2026-12-09", true)]
    [InlineData("2009-01-01", "2026-12-09", false)]
    [InlineData("2008-02-29", "2026-02-28", false)]
    [InlineData("2008-02-29", "2026-03-01", true)]
    public void IsAtLeastYearsTreatsTheBirthdayAsTheBoundary(string birthDate, string today, bool expected)
    {
        DateOnly dateOfBirth = DateOnly.Parse(birthDate, System.Globalization.CultureInfo.InvariantCulture);
        DateOnly currentDate = DateOnly.Parse(today, System.Globalization.CultureInfo.InvariantCulture);

        Assert.Equal(expected, AgeGate.IsAtLeastYears(dateOfBirth, currentDate, minimumAge: 18));
    }

    [Fact]
    public void IsAtLeastYearsRejectsFutureBirthDates()
    {
        Assert.False(AgeGate.IsAtLeastYears(
            new DateOnly(2027, 1, 1),
            new DateOnly(2026, 12, 9),
            minimumAge: 18));
    }
}
