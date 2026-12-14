using client.Main.Media;
using Xunit;

namespace client.Tests;

public sealed class MediaOriginTests
{
    [Theory]
    [InlineData("https://hermes.media", true)]
    [InlineData("https://hermes.media/", true)]
    [InlineData("https://hermes.media/index.html", true)]
    [InlineData("http://hermes.media/index.html", false)]
    [InlineData("https://hermes.media.evil.test/index.html", false)]
    [InlineData("https://hermes.media:8443/index.html", false)]
    [InlineData("https://user@hermes.media/index.html", false)]
    [InlineData("not-a-uri", false)]
    [InlineData("", false)]
    public void AllowsOnlyTheTrustedMediaOrigin(string uri, bool expected)
    {
        Assert.Equal(expected, MediaOrigin.IsAllowed(uri));
    }
}
