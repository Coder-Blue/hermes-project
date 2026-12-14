using System.Reflection;
using client.Application.Ports;

namespace client.Tests.Helpers;

internal class FakeHermesApi : DispatchProxy
{
    public Dictionary<string, object?> Responses { get; } = new(StringComparer.Ordinal);

    public List<string> Calls { get; } = [];

    public static IHermesApi Create(IReadOnlyDictionary<string, object?> responses)
    {
        return CreateTracked(responses).Api;
    }

    public static (IHermesApi Api, FakeHermesApi Proxy) CreateTracked(
        IReadOnlyDictionary<string, object?> responses)
    {
        var proxy = DispatchProxy.Create<IHermesApi, FakeHermesApi>();
        var fake = (FakeHermesApi)(object)proxy;

        foreach ((string name, object? value) in responses)
        {
            fake.Responses[name] = value;
        }

        return (proxy, fake);
    }

    protected override object? Invoke(MethodInfo? targetMethod, object?[]? args)
    {
        if (targetMethod is null)
        {
            return null;
        }

        Calls.Add(targetMethod.Name);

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
