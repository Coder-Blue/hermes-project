using System.Collections.Concurrent;
using System.Runtime.ExceptionServices;

namespace client.Tests;

internal static class StaTestRunner
{
    public static void Run(Action action)
    {
        RunCore(action);
    }

    public static void RunAsync(Func<Task> action)
    {
        RunCore(() =>
        {
            var context = new SingleThreadSynchronizationContext();
            SynchronizationContext.SetSynchronizationContext(context);

            Task task = action();

            while (!task.IsCompleted)
            {
                context.RunPending();
                Thread.Sleep(1);
            }

            task.GetAwaiter().GetResult();
        });
    }

    private static void RunCore(Action action)
    {
        Exception? captured = null;

        var thread = new Thread(() =>
        {
            try
            {
                action();
            }
            catch (Exception ex)
            {
                captured = ex;
            }
        });

        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        thread.Join();

        if (captured is not null)
        {
            ExceptionDispatchInfo.Capture(captured).Throw();
        }
    }

    private sealed class SingleThreadSynchronizationContext : SynchronizationContext
    {
        private readonly BlockingCollection<(SendOrPostCallback Callback, object? State)> queue = [];

        public override void Post(SendOrPostCallback d, object? state) =>
            queue.Add((d, state));

        public override void Send(SendOrPostCallback d, object? state) => d(state);

        public void RunPending()
        {
            while (queue.TryTake(out (SendOrPostCallback Callback, object? State) item))
            {
                item.Callback(item.State);
            }
        }
    }
}
