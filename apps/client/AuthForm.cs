using client.Controls;
using client.Theme;
using client.Views;

using MaterialSkin.Controls;

namespace client;

public sealed partial class AuthForm : MaterialForm
{
    private readonly LoginView _loginView;
    private bool _resourcesDisposed;

    public AuthForm()
    {
        InitializeComponent();

        DoubleBuffered = true;
        SetStyle(
            ControlStyles.AllPaintingInWmPaint
            | ControlStyles.OptimizedDoubleBuffer
            | ControlStyles.ResizeRedraw,
            true);

        HermesPalette.ApplyMaterialTheme(this);
        _dividerPanel.BackColor = HermesPalette.DividerGray;

        // TODO: Developer - assign app preview images here
        _showcasePanel.SetAppImages(primary: null, secondary: null, accent: null);

        _loginView = new LoginView();
        _loginView.LoginSubmitted += HandleLoginSubmitted;
        _loginView.ForgotPasswordClicked += HandleForgotPasswordClicked;
        _loginView.CreateAccountClicked += HandleCreateAccountClicked;

        ShowContentView(_loginView);
    }

    public event EventHandler<LoginSubmittedEventArgs>? LoginSubmitted;

    public event EventHandler? ForgotPasswordClicked;

    public event EventHandler? CreateAccountClicked;

    public TableLayoutPanel RootLayout => _rootLayout;

    public AppShowcasePanel ShowcasePanel => _showcasePanel;

    public UserControl? CurrentContentView { get; private set; }

    public void ShowContentView(UserControl view, bool disposePrevious = false)
    {
        ArgumentNullException.ThrowIfNull(view);

        if (ReferenceEquals(CurrentContentView, view))
        {
            return;
        }

        _contentHost.SuspendLayout();
        try
        {
            UserControl? previous = CurrentContentView;
            _contentHost.Controls.Clear();

            if (disposePrevious && previous is not null && !ReferenceEquals(previous, _loginView))
            {
                previous.Dispose();
            }

            view.Dock = DockStyle.Fill;
            _contentHost.Controls.Add(view);
            CurrentContentView = view;

            AcceptButton = view is LoginView loginView ? loginView.PrimaryActionButton : null;
        }
        finally
        {
            _contentHost.ResumeLayout(true);
        }
    }

    public void ShowLoginView()
    {
        ShowContentView(_loginView);
    }

    private void DisposeManagedResources()
    {
        if (_resourcesDisposed)
        {
            return;
        }

        _resourcesDisposed = true;
        HermesPalette.DetachMaterialTheme(this);

        if (_loginView is not null)
        {
            _loginView.LoginSubmitted -= HandleLoginSubmitted;
            _loginView.ForgotPasswordClicked -= HandleForgotPasswordClicked;
            _loginView.CreateAccountClicked -= HandleCreateAccountClicked;

            if (!_loginView.IsDisposed)
            {
                _loginView.Dispose();
            }
        }
    }

    private void HandleLoginSubmitted(object? sender, LoginSubmittedEventArgs e)
    {
        LoginSubmitted?.Invoke(this, e);
    }

    private void HandleForgotPasswordClicked(object? sender, EventArgs e)
    {
        ForgotPasswordClicked?.Invoke(this, e);
    }

    private void HandleCreateAccountClicked(object? sender, EventArgs e)
    {
        CreateAccountClicked?.Invoke(this, e);
    }
}
