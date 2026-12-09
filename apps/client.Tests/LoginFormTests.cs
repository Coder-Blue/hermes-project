using MaterialSkin.Controls;

using Xunit;

namespace client.Tests;

[Collection("WinForms")]
public sealed class LoginFormTests
{
    [Fact]
    public void LoginFormBuildsResponsiveTwoColumnSplitWithPlaceholderAndIcons()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new LoginForm();
            form.Show();

            Assert.IsAssignableFrom<MaterialForm>(form);
            Assert.Equal(AutoScaleMode.Dpi, form.AutoScaleMode);
            Assert.True(form.MinimumSize.Width >= 900);
            Assert.True(form.MinimumSize.Height >= 560);

            var mainLayout = Find<TableLayoutPanel>(form, "tblMain");
            Assert.Equal(2, mainLayout.ColumnCount);
            Assert.All(mainLayout.ColumnStyles.Cast<ColumnStyle>(), column =>
            {
                Assert.Equal(SizeType.Percent, column.SizeType);
                Assert.Equal(50f, column.Width);
            });

            var previewPanel = Find<Panel>(form, "pnlAppPreview");
            var previewBox = Find<PictureBox>(previewPanel, "picAppPreview");
            var placeholderLabel = Find<Label>(previewPanel, "lblAppPreviewPlaceholder");
            Assert.Null(previewBox.Image);
            Assert.Equal(PictureBoxSizeMode.Zoom, previewBox.SizeMode);
            Assert.Equal(DockStyle.Fill, previewBox.Dock);
            Assert.Equal("Khung xem trước ứng dụng", placeholderLabel.Text);

            using var samplePreview = new Bitmap(320, 240);
            form.SetAppPreviewImage(samplePreview);
            Assert.Same(samplePreview, previewBox.Image);
            Assert.True(previewBox.Visible);

            form.SetAppPreviewImage(null);
            Assert.Null(previewBox.Image);
            Assert.False(previewBox.Visible);

            var title = Find<Label>(form, "lblTitle");
            var subtitle = Find<Label>(form, "lblSubtitle");
            var email = Find<MaterialTextBox2>(form, "txtEmail");
            var password = Find<MaterialTextBox2>(form, "txtPassword");
            var rememberMe = Find<MaterialCheckbox>(form, "chkRememberMe");
            var forgotPassword = Find<LinkLabel>(form, "lnkForgotPassword");
            var loginButton = Find<MaterialButton>(form, "btnLogin");
            var noAccount = Find<Label>(form, "lblNoAccount");
            var signUp = Find<LinkLabel>(form, "lnkSignUp");

            Assert.Equal("Chào mừng trở lại", title.Text);
            Assert.Equal("Đăng nhập vào tài khoản để tiếp tục", subtitle.Text);
            Assert.Equal("Email hoặc tên đăng nhập", email.Hint);
            Assert.Equal("Mật khẩu", password.Hint);
            Assert.Equal("Ghi nhớ đăng nhập", rememberMe.Text);
            Assert.Equal("Quên mật khẩu?", forgotPassword.Text);
            Assert.Equal("Đăng nhập", loginButton.Text);
            Assert.Equal("Chưa có tài khoản?", noAccount.Text);
            Assert.Equal("Đăng ký", signUp.Text);

            Assert.Same(loginButton, form.AcceptButton);
            Assert.NotNull(email.LeadingIcon);
            Assert.NotNull(password.LeadingIcon);
            Assert.NotNull(password.TrailingIcon);
            Assert.NotNull(loginButton.Icon);
            Assert.True(password.UseSystemPasswordChar);
        });
    }

    [Fact]
    public void LoginFormTogglesPasswordVisibilityAndValidatesInputs()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new LoginForm();
            form.Show();

            var email = Find<MaterialTextBox2>(form, "txtEmail");
            var password = Find<MaterialTextBox2>(form, "txtPassword");
            var loginButton = Find<MaterialButton>(form, "btnLogin");
            var errorLabel = Find<Label>(form, "lblError");

            // Password toggle switches between masked (eye.svg) and visible (eye-off.svg).
            password.Text = "my-secret";
            Image? initialToggleIcon = password.TrailingIcon;
            Assert.True(password.UseSystemPasswordChar);

            form.TogglePasswordVisibility();
            Assert.False(password.UseSystemPasswordChar);
            Assert.NotSame(initialToggleIcon, password.TrailingIcon);
            Assert.Equal("my-secret", password.Text);

            form.TogglePasswordVisibility();
            Assert.True(password.UseSystemPasswordChar);
            Assert.Same(initialToggleIcon, password.TrailingIcon);

            // Validation rejects empty email and empty password before accepting demo login.
            password.Text = string.Empty;
            loginButton.PerformClick();
            Assert.True(errorLabel.Visible);
            Assert.Contains("email", errorLabel.Text, StringComparison.OrdinalIgnoreCase);

            email.Text = "student@example.com";
            loginButton.PerformClick();
            Assert.True(errorLabel.Visible);
            Assert.Contains("mật khẩu", errorLabel.Text, StringComparison.OrdinalIgnoreCase);

            password.Text = "my-secret";
            loginButton.PerformClick();
            Assert.False(errorLabel.Visible);
            Assert.False(form.Visible);
            Assert.NotNull(form.ActiveMainForm);
            Assert.True(form.ActiveMainForm.Visible);
            form.ActiveMainForm.SignOutToLogin();
            Assert.True(form.Visible);
        });
    }

    [Fact]
    public void LoginFormKeepsLoginCardCenteredAndFixedWidthAcrossResolutions()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new LoginForm();
            form.Show();

            var loginCard = Find<TableLayoutPanel>(form, "pnlLoginCard");
            int initialWidth = loginCard.Width;
            Assert.InRange(initialWidth, 350, 460);

            Size[] testSizes =
            [
                form.MinimumSize,
                new Size(1366, 768),
                new Size(1920, 1080),
                new Size(2560, 1440),
            ];

            foreach (Size size in testSizes)
            {
                form.Size = size;
                form.PerformLayout();

                Control parent = Assert.IsAssignableFrom<Control>(loginCard.Parent);
                Assert.Equal(initialWidth, loginCard.Width);
                Assert.InRange(Math.Abs(loginCard.Left - ((parent.ClientSize.Width - loginCard.Width) / 2)), 0, 2);
                Assert.InRange(Math.Abs(loginCard.Top - ((parent.ClientSize.Height - loginCard.Height) / 2)), 0, 2);
                Assert.True(parent.ClientRectangle.Contains(loginCard.Bounds));
            }
        });
    }

    private static T Find<T>(Control parent, string name) where T : Control =>
        Assert.IsType<T>(Assert.Single(parent.Controls.Find(name, searchAllChildren: true)));
}
