using MaterialSkin.Controls;

using Xunit;

namespace client.Tests;

[Collection("WinForms")]
public sealed class RegisterFormTests
{
    [Fact]
    public void RegisterFormBuildsResponsiveSplitLayoutWithAllRequiredControlsAndIcons()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new RegisterForm();
            form.Show();

            Assert.IsAssignableFrom<MaterialForm>(form);
            Assert.Equal(AutoScaleMode.Dpi, form.AutoScaleMode);
            Assert.True(form.MinimumSize.Width >= 900);
            Assert.True(form.MinimumSize.Height >= 600);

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

            var rightPanel = Find<Panel>(form, "pnlRightSide");
            Assert.True(rightPanel.AutoScroll);

            var title = Find<Label>(form, "lblTitle");
            var subtitle = Find<Label>(form, "lblSubtitle");
            var email = Find<MaterialTextBox2>(form, "txtEmail");
            var gender = Find<MaterialComboBox>(form, "cmbGender");
            var phone = Find<MaterialTextBox2>(form, "txtPhone");
            var username = Find<MaterialTextBox2>(form, "txtUsername");
            var password = Find<MaterialTextBox2>(form, "txtPassword");
            var dobLabel = Find<Label>(form, "lblDateOfBirth");
            var dobLayout = Find<TableLayoutPanel>(form, "tblDob");
            var day = Find<MaterialComboBox>(form, "cmbDay");
            var month = Find<MaterialComboBox>(form, "cmbMonth");
            var year = Find<MaterialComboBox>(form, "cmbYear");
            var terms = Find<LinkLabel>(form, "lnkTermsNotice");
            var createButton = Find<MaterialButton>(form, "btnCreateAccount");
            var haveAccount = Find<Label>(form, "lblHaveAccount");
            var signIn = Find<LinkLabel>(form, "lnkSignIn");

            Assert.Equal("Tạo tài khoản", title.Text);
            Assert.Equal("Tham gia Hermes bằng cách điền thông tin bên dưới", subtitle.Text);
            Assert.Equal("Email *", email.Hint);
            Assert.Equal("Giới tính *", gender.Hint);
            Assert.Equal(ComboBoxStyle.DropDownList, gender.DropDownStyle);
            Assert.Equal(-1, gender.SelectedIndex);
            Assert.Equal(
                new[] { "Nam", "Nữ", "Khác", "Không muốn tiết lộ" },
                gender.Items.Cast<string>().ToArray());
            Assert.Equal("Số điện thoại *", phone.Hint);
            Assert.Equal("Tên đăng nhập *", username.Hint);
            Assert.Equal("Mật khẩu *", password.Hint);
            Assert.Equal("Ngày sinh *", dobLabel.Text);

            Assert.Equal(3, dobLayout.ColumnCount);
            Assert.Equal("Ngày", day.Hint);
            Assert.Equal(-1, day.SelectedIndex);
            Assert.Equal(31, day.Items.Count);
            Assert.Equal("1", day.Items[0]);
            Assert.Equal("Tháng", month.Hint);
            Assert.Equal(-1, month.SelectedIndex);
            Assert.Equal(
                new[]
                {
                    "Tháng một",
                    "Tháng hai",
                    "Tháng ba",
                    "Tháng tư",
                    "Tháng năm",
                    "Tháng sáu",
                    "Tháng bảy",
                    "Tháng tám",
                    "Tháng chín",
                    "Tháng mười",
                    "Tháng mười một",
                    "Tháng mười hai",
                },
                month.Items.Cast<string>().ToArray());
            Assert.Equal("Năm", year.Hint);
            Assert.Equal(-1, year.SelectedIndex);
            Assert.True(year.Items.Count >= 100);
            Assert.Equal(DateTime.Today.Year.ToString(), year.Items[0]);
            Assert.Equal(2, terms.Links.Count);
            Assert.Equal("Tạo tài khoản", createButton.Text);
            Assert.Equal("Đã có tài khoản?", haveAccount.Text);
            Assert.Equal("Đăng nhập", signIn.Text);

            Assert.Same(createButton, form.AcceptButton);
            Assert.NotNull(email.LeadingIcon);
            Assert.NotNull(phone.LeadingIcon);
            Assert.NotNull(username.LeadingIcon);
            Assert.NotNull(password.LeadingIcon);
            Assert.NotNull(password.TrailingIcon);
            Assert.NotNull(createButton.Icon);
            Assert.True(password.UseSystemPasswordChar);
        });
    }

    [Fact]
    public void RegisterFormValidatesFieldsDatesPasswordToggleAndLinks()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new RegisterForm();
            string? lastDialogMessage = null;
            string? lastDialogTitle = null;
            form.ShowDialogOverride = (message, title) =>
            {
                lastDialogMessage = message;
                lastDialogTitle = title;
            };
            form.Show();

            var email = Find<MaterialTextBox2>(form, "txtEmail");
            var gender = Find<MaterialComboBox>(form, "cmbGender");
            var phone = Find<MaterialTextBox2>(form, "txtPhone");
            var username = Find<MaterialTextBox2>(form, "txtUsername");
            var password = Find<MaterialTextBox2>(form, "txtPassword");
            var day = Find<MaterialComboBox>(form, "cmbDay");
            var month = Find<MaterialComboBox>(form, "cmbMonth");
            var year = Find<MaterialComboBox>(form, "cmbYear");
            var createButton = Find<MaterialButton>(form, "btnCreateAccount");
            var errorLabel = Find<Label>(form, "lblError");

            // Password toggle works cleanly.
            Image? initialEye = password.TrailingIcon;
            form.TogglePasswordVisibility();
            Assert.False(password.UseSystemPasswordChar);
            Assert.NotSame(initialEye, password.TrailingIcon);
            form.TogglePasswordVisibility();
            Assert.True(password.UseSystemPasswordChar);
            Assert.Same(initialEye, password.TrailingIcon);

            // Empty / invalid email.
            createButton.PerformClick();
            Assert.True(errorLabel.Visible);
            Assert.Contains("email", errorLabel.Text, StringComparison.OrdinalIgnoreCase);

            email.Text = "not-an-email";
            createButton.PerformClick();
            Assert.True(errorLabel.Visible);
            Assert.Contains("email", errorLabel.Text, StringComparison.OrdinalIgnoreCase);

            // Valid email, missing required gender.
            email.Text = "student@hermes.app";
            createButton.PerformClick();
            Assert.True(errorLabel.Visible);
            Assert.Contains("giới tính", errorLabel.Text, StringComparison.OrdinalIgnoreCase);

            // Valid gender, invalid phone.
            gender.SelectedItem = "Nam";
            phone.Text = "abc";
            createButton.PerformClick();
            Assert.True(errorLabel.Visible);
            Assert.Contains("điện thoại", errorLabel.Text, StringComparison.OrdinalIgnoreCase);

            // Valid phone, empty username.
            phone.Text = "0901234567";
            createButton.PerformClick();
            Assert.True(errorLabel.Visible);
            Assert.Contains("tên đăng nhập", errorLabel.Text, StringComparison.OrdinalIgnoreCase);

            // Valid username, too-short password.
            username.Text = "alex_dev";
            password.Text = "12345";
            createButton.PerformClick();
            Assert.True(errorLabel.Visible);
            Assert.Contains("6", errorLabel.Text, StringComparison.OrdinalIgnoreCase);

            // Valid password, missing date of birth.
            password.Text = "secret123";
            createButton.PerformClick();
            Assert.True(errorLabel.Visible);
            Assert.Contains("ngày", errorLabel.Text, StringComparison.OrdinalIgnoreCase);

            // Invalid calendar date (Feb 30, 2004).
            day.SelectedItem = "30";
            month.SelectedItem = "Tháng hai";
            year.SelectedItem = "2004";
            createButton.PerformClick();
            Assert.True(errorLabel.Visible);
            Assert.Contains("ngày sinh", errorLabel.Text, StringComparison.OrdinalIgnoreCase);
            Assert.Null(lastDialogMessage);

            // Valid calendar date (Feb 29, 2004 - leap year) succeeds.
            day.SelectedItem = "29";
            createButton.PerformClick();
            Assert.False(errorLabel.Visible);
            Assert.NotNull(lastDialogMessage);
            Assert.Equal("Tạo tài khoản", lastDialogTitle);
        });
    }

    [Fact]
    public void RegisterFormKeepsCardFixedWidthAndCenteredOnLargeScreensAndScrollableOnSmallScreens()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new RegisterForm();
            form.Show();

            var rightPanel = Find<Panel>(form, "pnlRightSide");
            var card = Find<TableLayoutPanel>(form, "pnlRegisterCard");
            int initialWidth = card.Width;
            Assert.InRange(initialWidth, 370, 520);

            // Large screen: centered horizontally and vertically inside right panel.
            form.Size = new Size(1920, 1080);
            form.PerformLayout();
            Assert.Equal(initialWidth, card.Width);
            Assert.InRange(Math.Abs(card.Left - ((rightPanel.ClientSize.Width - card.Width) / 2)), 0, 2);
            Assert.InRange(Math.Abs(card.Top - ((rightPanel.ClientSize.Height - card.Height) / 2)), 0, 2);

            // Minimum size: card stays within top >= 0 (never clipped off top) and width unchanged.
            form.Size = form.MinimumSize;
            form.PerformLayout();
            Assert.Equal(initialWidth, card.Width);
            Assert.True(card.Top >= 0);
        });
    }

    [Fact]
    public void LoginAndRegisterFormsNavigateBackAndForthAndCloseCleanly()
    {
        StaTestRunner.Run(() =>
        {
            using var loginForm = new LoginForm();
            loginForm.Show();

            RegisterForm registerForm = loginForm.OpenRegisterForm();
            Assert.False(loginForm.Visible);
            Assert.True(registerForm.Visible);

            // Returning via Sign In shows LoginForm again and disposes RegisterForm without closing LoginForm.
            registerForm.ReturnToLoginForm();
            Assert.True(loginForm.Visible);
            Assert.False(loginForm.IsDisposed);
            Assert.True(registerForm.IsDisposed);

            // Closing RegisterForm directly (like clicking X) closes the hidden LoginForm cleanly.
            RegisterForm secondRegisterForm = loginForm.OpenRegisterForm();
            Assert.False(loginForm.Visible);
            secondRegisterForm.Close();
            Assert.True(loginForm.IsDisposed);
        });
    }

    private static T Find<T>(Control parent, string name) where T : Control =>
        Assert.IsType<T>(Assert.Single(parent.Controls.Find(name, searchAllChildren: true)));
}
