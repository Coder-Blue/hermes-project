using System.Reflection;
using client.Application.Ports;

namespace client.Tests.Helpers;

internal class FakeHermesApi : DispatchProxy
{
    public Dictionary<string, object?> Responses { get; } = new(StringComparer.Ordinal);

    public static IHermesApi Create(IReadOnlyDictionary<string, object?> responses)
    {
        var proxy = (FakeHermesApi)Create<IHermesApi, FakeHermesApi>();

        foreach ((string name, object? value) in responses)
        {
            proxy.Responses[name] = value;
        }

        return (IHermesApi)proxy;
    }

    protected override object? Invoke(MethodInfo? targetMethod, object?[]? args)
    {
        if (targetMethod is null)
        {
            return null;
        }

        if (Responses.TryGetValue(targetMethod.Name, out object? value))
        {
            return value;
        }

        if (targetMethod.ReturnType == typeof(Task))
        {
            return Task.CompletedTask;
        }

        throw new NotSupportedException(
            $"FakeHermesApi has no response for {targetMethod.Name}.");
    }
}
