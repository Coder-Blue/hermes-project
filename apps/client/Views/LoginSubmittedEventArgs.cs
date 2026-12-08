namespace client.Views;

public sealed class LoginSubmittedEventArgs(string identifier, string password) : EventArgs
{
    public string Identifier { get; } = identifier;

    public string Password { get; } = password;
}
