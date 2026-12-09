using client.Core.Validation;

using Xunit;

namespace client.Tests;

public sealed class InputValidationTests
{
    [Theory]
    [InlineData("alex@hermes.app", true)]
    [InlineData("  alex@hermes.app  ", true)]
    [InlineData("alex", false)]
    [InlineData("@hermes.app", false)]
    [InlineData("alex@@hermes.app", false)]
    [InlineData("alex@hermes", false)]
    [InlineData("alex@.app", false)]
    [InlineData("alex @hermes.app", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void IsValidEmailAcceptsOnlyCompleteAddresses(string? email, bool expected)
    {
        Assert.Equal(expected, InputValidation.IsValidEmail(email));
    }

    [Theory]
    [InlineData("0901234567", true)]
    [InlineData("+84901234567", true)]
    [InlineData("(090) 123-4567", true)]
    [InlineData("123456", false)]
    [InlineData("1234567890123456", false)]
    [InlineData("0901abc4567", false)]
    [InlineData("+84+901234567", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void IsValidPhoneNumberAcceptsSevenToFifteenDigitsAndCommonSeparators(string? phone, bool expected)
    {
        Assert.Equal(expected, InputValidation.IsValidPhoneNumber(phone));
    }
}
