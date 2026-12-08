namespace client;

partial class AuthForm
{
    private System.ComponentModel.IContainer components = null;
    private TableLayoutPanel _rootLayout;
    private client.Controls.AppShowcasePanel _showcasePanel;
    private Panel _dividerPanel;
    private client.Controls.DoubleBufferedPanel _contentHost;
    private client.Views.LoginView _loginView;

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            DisposeManagedResources();
            if (components != null)
            {
                components.Dispose();
            }
        }

        base.Dispose(disposing);
    }

    private void InitializeComponent()
    {
        components = new System.ComponentModel.Container();
        _rootLayout = new TableLayoutPanel();
        _showcasePanel = new client.Controls.AppShowcasePanel();
        _dividerPanel = new Panel();
        _contentHost = new client.Controls.DoubleBufferedPanel();
        _loginView = new client.Views.LoginView();

        _rootLayout.SuspendLayout();
        _contentHost.SuspendLayout();
        SuspendLayout();

        // _showcasePanel
        _showcasePanel.BackColor = Color.White;
        _showcasePanel.Dock = DockStyle.Fill;
        _showcasePanel.Margin = new Padding(0);
        _showcasePanel.Name = "_showcasePanel";
        _showcasePanel.TabIndex = 0;
        _showcasePanel.TabStop = false;

        // _dividerPanel
        _dividerPanel.BackColor = Color.FromArgb(217, 217, 217);
        _dividerPanel.Dock = DockStyle.Fill;
        _dividerPanel.Margin = new Padding(0);
        _dividerPanel.Name = "_dividerPanel";
        _dividerPanel.TabIndex = 1;
        _dividerPanel.TabStop = false;

        // _loginView
        _loginView.AutoScroll = true;
        _loginView.BackColor = Color.White;
        _loginView.Dock = DockStyle.Fill;
        _loginView.Margin = new Padding(0);
        _loginView.Name = "_loginView";
        _loginView.TabIndex = 0;
        _loginView.LoginSubmitted += HandleLoginSubmitted;
        _loginView.ForgotPasswordClicked += HandleForgotPasswordClicked;
        _loginView.CreateAccountClicked += HandleCreateAccountClicked;

        // _contentHost
        _contentHost.BackColor = Color.White;
        _contentHost.Controls.Add(_loginView);
        _contentHost.Dock = DockStyle.Fill;
        _contentHost.Margin = new Padding(0);
        _contentHost.Name = "_contentHost";
        _contentHost.TabIndex = 2;

        // _rootLayout
        _rootLayout.BackColor = Color.White;
        _rootLayout.ColumnCount = 3;
        _rootLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
        _rootLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 1F));
        _rootLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
        _rootLayout.Controls.Add(_showcasePanel, 0, 0);
        _rootLayout.Controls.Add(_dividerPanel, 1, 0);
        _rootLayout.Controls.Add(_contentHost, 2, 0);
        _rootLayout.Dock = DockStyle.Fill;
        _rootLayout.Margin = new Padding(0);
        _rootLayout.Name = "_rootLayout";
        _rootLayout.Padding = new Padding(0);
        _rootLayout.RowCount = 1;
        _rootLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        _rootLayout.TabIndex = 0;

        // AuthForm
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.White;
        ClientSize = new Size(1180, 720);
        Controls.Add(_rootLayout);
        FormStyle = FormStyles.ActionBar_40;
        MaximizeBox = true;
        MinimizeBox = true;
        MinimumSize = new Size(880, 560);
        Name = "AuthForm";
        Sizable = true;
        StartPosition = FormStartPosition.CenterScreen;
        Text = "Hermes";

        _contentHost.ResumeLayout(false);
        _rootLayout.ResumeLayout(false);
        ResumeLayout(false);
    }
}
