using Xunit;

namespace client.Tests.Helpers;

internal static class ControlTestHelper
{
    public static T Find<T>(Control parent, string name)
        where T : Control =>
        Assert.IsAssignableFrom<T>(Assert.Single(parent.Controls.Find(name, searchAllChildren: true)));
}
