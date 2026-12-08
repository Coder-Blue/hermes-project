using client.Controls;
using client.Views;

using Xunit;

namespace client.Tests;

public sealed class AuthUiTests
{
    [Fact]
    public void PasswordInputMasksByDefaultAndTogglesVisibility()
    {
        StaTestRunner.Run(() =>
        {
            using var input = new RoundedTextBox
            {
                LeadingIconName = "lock",
                PlaceholderText = "Mật khẩu",
                IsPasswordField = true,
                Size = new Size(360, 48),
            };

            Assert.True(input.IsPasswordField);
            Assert.False(input.IsPasswordVisible);
            Assert.Equal("eye", input.ActiveTrailingIconName);

            input.TogglePasswordVisibility();

            Assert.True(input.IsPasswordVisible);
            Assert.Equal("eye-off", input.ActiveTrailingIconName);

            input.TogglePasswordVisibility();

            Assert.False(input.IsPasswordVisible);
            Assert.Equal("eye", input.ActiveTrailingIconName);
        });
    }

    [Fact]
    public void ShowcasePanelStartsWithNullPlaceholdersAndRendersAssignedImages()
    {
        StaTestRunner.Run(() =>
        {
            using var panel = new AppShowcasePanel { Size = new Size(520, 620) };

            Assert.Null(panel.PrimaryImage);
            Assert.Null(panel.SecondaryImage);
            Assert.Null(panel.AccentImage);

            using var placeholderSurface = new Bitmap(520, 620);
            panel.DrawToBitmap(placeholderSurface, new Rectangle(Point.Empty, placeholderSurface.Size));

            using var primary = new Bitmap(400, 600);
            using var secondary = new Bitmap(300, 300);
            using var accent = new Bitmap(200, 320);

            panel.SetAppImages(primary, secondary, accent);

            Assert.Same(primary, panel.PrimaryImage);
            Assert.Same(secondary, panel.SecondaryImage);
            Assert.Same(accent, panel.AccentImage);

            using var populatedSurface = new Bitmap(520, 620);
            panel.DrawToBitmap(populatedSurface, new Rectangle(Point.Empty, populatedSurface.Size));
        });
    }

    [Fact]
    public void LoginViewExposesExpectedVietnameseCopyValidationAndEvents()
    {
        StaTestRunner.Run(() =>
        {
            using var view = new LoginView { Size = new Size(560, 680) };

            bool createAccountFired = false;
            bool forgotPasswordFired = false;
            LoginSubmittedEventArgs? submitted = null;

            view.CreateAccountClicked += (_, _) => createAccountFired = true;
            view.ForgotPasswordClicked += (_, _) => forgotPasswordFired = true;
            view.LoginSubmitted += (_, args) => submitted = args;

            List<Control> allControls = EnumerateControls(view).ToList();
            Assert.Contains(allControls, c => c is Label && c.Text == "Đăng nhập vào Hermes");
            Assert.Contains(allControls, c => c is RoundedTextBox r && r.PlaceholderText == "Email hoặc số điện thoại");
            Assert.Contains(allControls, c => c is RoundedTextBox r && r.PlaceholderText == "Mật khẩu" && r.IsPasswordField);
            Assert.Contains(allControls, c => c is PillButton b && b.Text == "Đăng nhập" && b.Variant == PillButtonVariant.Filled);
            Assert.Contains(allControls, c => c is LinkLabel l && l.Text == "Quên mật khẩu?");
            Assert.Contains(allControls, c => c is PillButton b && b.Text == "Tạo tài khoản mới" && b.Variant == PillButtonVariant.Outlined);

            // Refusal paths: empty identifier and empty password must not raise LoginSubmitted.
            view.TriggerLogin();
            Assert.Null(submitted);
            Assert.Equal("Vui lòng nhập email hoặc số điện thoại.", view.ValidationMessage);

            view.Identifier = "user@hermes.app";
            view.TriggerLogin();
            Assert.Null(submitted);
            Assert.Equal("Vui lòng nhập mật khẩu.", view.ValidationMessage);

            view.Password = "secret123";
            view.TriggerLogin();
            view.TriggerForgotPassword();
            view.TriggerCreateAccount();

            Assert.True(createAccountFired);
            Assert.True(forgotPasswordFired);
            Assert.NotNull(submitted);
            Assert.Equal("user@hermes.app", submitted.Identifier);
            Assert.Equal("secret123", submitted.Password);
            Assert.Equal(string.Empty, view.ValidationMessage);
            Assert.False(view.HorizontalScroll.Visible);

            view.Size = new Size(440, 300);
            Assert.True(view.AutoScroll);
            Assert.Equal(0, view.AutoScrollMinSize.Width);
            Assert.True(view.AutoScrollMinSize.Height > 300);
        });
    }

    [Fact]
    public void AuthFormUsesThreeColumnSplitSupportsSwappingAndDisposesHiddenLoginView()
    {
        StaTestRunner.Run(() =>
        {
            LoginView initialLoginView;
            using (var form = new AuthForm())
            {
                Assert.Equal(AutoScaleMode.Dpi, form.AutoScaleMode);
                Assert.True(form.Sizable);
                Assert.True(form.MaximizeBox);
                Assert.True(form.MinimizeBox);
                Assert.True(form.MinimumSize.Width >= 880);
                Assert.True(form.MinimumSize.Height >= 560);
                Assert.False(form.ShowcasePanel.TabStop);
                initialLoginView = Assert.IsType<LoginView>(form.CurrentContentView);

                TableLayoutPanel splitLayout = form.RootLayout;
                Assert.Equal(3, splitLayout.ColumnCount);
                Assert.Equal(SizeType.Percent, splitLayout.ColumnStyles[0].SizeType);
                Assert.Equal(50f, splitLayout.ColumnStyles[0].Width);
                Assert.Equal(SizeType.Absolute, splitLayout.ColumnStyles[1].SizeType);
                Assert.Equal(1f, splitLayout.ColumnStyles[1].Width);
                Assert.Equal(SizeType.Percent, splitLayout.ColumnStyles[2].SizeType);
                Assert.Equal(50f, splitLayout.ColumnStyles[2].Width);

                using var registerPlaceholder = new UserControl { Name = "RegisterViewPlaceholder" };
                form.ShowContentView(registerPlaceholder);

                Assert.Same(registerPlaceholder, form.CurrentContentView);
                Assert.Equal(DockStyle.Fill, registerPlaceholder.Dock);
                Assert.False(initialLoginView.IsDisposed);
            }

            Assert.True(initialLoginView.IsDisposed);
        });
    }

    private static IEnumerable<Control> EnumerateControls(Control root)
    {
        foreach (Control child in root.Controls)
        {
            yield return child;
            foreach (Control nested in EnumerateControls(child))
            {
                yield return nested;
            }
        }
    }
}
