using client.Auth.Login;
using client.Auth.PasswordRecovery;
using client.Components.Auth;
using client.Tests.Helpers;

using MaterialSkin.Controls;

using Xunit;

namespace client.Tests;

[Collection("WinForms")]
public sealed class ForgotPasswordFormTests
{
    [Fact]
    public void ForgotPasswordFormBuildsResponsiveSplitLayoutWithTwoStepPanelsAndIcons()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new ForgotPasswordForm();
            form.Show();

            Assert.IsAssignableFrom<MaterialForm>(form);
            Assert.Equal(AutoScaleMode.Dpi, form.AutoScaleMode);
            Assert.True(form.MinimumSize.Width >= 900);
            Assert.True(form.MinimumSize.Height >= 560);
            Assert.Equal("Hermes - Quên mật khẩu", form.Text);

            var mainLayout = ControlTestHelper.Find<TableLayoutPanel>(form, "tblMain");
            Assert.Equal(2, mainLayout.ColumnCount);
            Assert.All(mainLayout.ColumnStyles.Cast<ColumnStyle>(), column =>
            {
                Assert.Equal(SizeType.Percent, column.SizeType);
                Assert.Equal(50f, column.Width);
            });

            var previewPane = ControlTestHelper.Find<AuthPreviewPane>(form, "authPreviewPane");
            var previewBox = ControlTestHelper.Find<PictureBox>(previewPane, "picAppPreview");
            var brandName = ControlTestHelper.Find<Label>(previewPane, "lblBrandName");
            Assert.Null(previewBox.Image);
            Assert.Equal(PictureBoxSizeMode.Zoom, previewBox.SizeMode);
            Assert.Equal(DockStyle.Fill, previewBox.Dock);
            Assert.Equal("Hermes", brandName.Text);
            Assert.True(brandName.Font.Bold);

            var rightPanel = ControlTestHelper.Find<Panel>(form, "pnlRightSide");
            Assert.True(rightPanel.AutoScroll);

            var stepEmail = ControlTestHelper.Find<TableLayoutPanel>(form, "pnlStepEmail");
            var stepReset = ControlTestHelper.Find<TableLayoutPanel>(form, "pnlStepReset");
            Assert.True(stepEmail.Visible);
            Assert.False(stepReset.Visible);

            var emailTitle = ControlTestHelper.Find<Label>(stepEmail, "lblEmailTitle");
            var emailSubtitle = ControlTestHelper.Find<Label>(stepEmail, "lblEmailSubtitle");
            var emailInput = ControlTestHelper.Find<MaterialTextBox2>(stepEmail, "txtEmail");
            var sendButton = ControlTestHelper.Find<MaterialButton>(stepEmail, "btnSendCode");
            var backLink = ControlTestHelper.Find<LinkLabel>(stepEmail, "lnkBackToLogin");

            Assert.Equal("Quên mật khẩu?", emailTitle.Text);
            Assert.Contains("email", emailSubtitle.Text, StringComparison.OrdinalIgnoreCase);
            Assert.Equal("Email *", emailInput.Hint);
            Assert.Equal("Gửi mã xác minh", sendButton.Text);
            Assert.Equal("Quay lại đăng nhập", backLink.Text);
            Assert.Same(sendButton, form.AcceptButton);
            Assert.NotNull(emailInput.LeadingIcon);
            Assert.NotNull(sendButton.Icon);
            Assert.Equal("Email", emailInput.AccessibleName);

            var resetTitle = ControlTestHelper.Find<Label>(stepReset, "lblResetTitle");
            var codeInput = ControlTestHelper.Find<MaterialTextBox2>(stepReset, "txtVerificationCode");
            var resendLink = ControlTestHelper.Find<LinkLabel>(stepReset, "lnkResendCode");
            var newPassword = ControlTestHelper.Find<MaterialTextBox2>(stepReset, "txtNewPassword");
            var confirmPassword = ControlTestHelper.Find<MaterialTextBox2>(stepReset, "txtConfirmPassword");
            var resetButton = ControlTestHelper.Find<MaterialButton>(stepReset, "btnResetPassword");
            var changeEmail = ControlTestHelper.Find<LinkLabel>(stepReset, "lnkChangeEmail");

            Assert.Equal("Đặt lại mật khẩu", resetTitle.Text);
            Assert.Contains("*", codeInput.Hint);
            Assert.Equal("Gửi lại mã", resendLink.Text);
            Assert.Contains("*", newPassword.Hint);
            Assert.Contains("*", confirmPassword.Hint);
            Assert.Equal("Đặt lại mật khẩu", resetButton.Text);
            Assert.Equal("Đổi email", changeEmail.Text);
            Assert.Equal("Mã xác minh", codeInput.AccessibleName);
            Assert.Equal("Mật khẩu mới", newPassword.AccessibleName);

            Assert.NotNull(codeInput.LeadingIcon);
            Assert.NotNull(newPassword.LeadingIcon);
            Assert.NotNull(newPassword.TrailingIcon);
            Assert.True(newPassword.UseSystemPasswordChar);
            Assert.NotNull(confirmPassword.LeadingIcon);
            Assert.NotNull(confirmPassword.TrailingIcon);
            Assert.True(confirmPassword.UseSystemPasswordChar);
            Assert.NotNull(resetButton.Icon);
        });
    }

    [Fact]
    public void ForgotPasswordFormValidatesBothStepsTogglesPasswordsAndCompletesReset()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new ForgotPasswordForm();
            string? lastDialogMessage = null;
            string? lastDialogTitle = null;
            form.ShowDialogOverride = (message, title) =>
            {
                lastDialogMessage = message;
                lastDialogTitle = title;
            };
            form.Show();

            var stepEmail = ControlTestHelper.Find<TableLayoutPanel>(form, "pnlStepEmail");
            var stepReset = ControlTestHelper.Find<TableLayoutPanel>(form, "pnlStepReset");
            var emailInput = ControlTestHelper.Find<MaterialTextBox2>(stepEmail, "txtEmail");
            var emailError = ControlTestHelper.Find<Label>(stepEmail, "lblEmailError");
            var sendButton = ControlTestHelper.Find<MaterialButton>(stepEmail, "btnSendCode");

            // Step 1 rejects empty and invalid emails.
            sendButton.PerformClick();
            Assert.True(emailError.Visible);
            Assert.True(stepEmail.Visible);

            emailInput.Text = "bad-email";
            sendButton.PerformClick();
            Assert.True(emailError.Visible);
            Assert.True(stepEmail.Visible);

            // Valid email transitions cleanly to Step 2 and includes target email in subtitle.
            emailInput.Text = "alex@hermes.app";
            sendButton.PerformClick();
            Assert.False(stepEmail.Visible);
            Assert.True(stepReset.Visible);

            var resetSubtitle = ControlTestHelper.Find<Label>(stepReset, "lblResetSubtitle");
            var codeInput = ControlTestHelper.Find<MaterialTextBox2>(stepReset, "txtVerificationCode");
            var newPassword = ControlTestHelper.Find<MaterialTextBox2>(stepReset, "txtNewPassword");
            var confirmPassword = ControlTestHelper.Find<MaterialTextBox2>(stepReset, "txtConfirmPassword");
            var resetError = ControlTestHelper.Find<Label>(stepReset, "lblResetError");
            var resetButton = ControlTestHelper.Find<MaterialButton>(stepReset, "btnResetPassword");

            Assert.Contains("alex@hermes.app", resetSubtitle.Text);
            Assert.Same(resetButton, form.AcceptButton);

            // Both password visibility toggles swap icons and masking state independently.
            Image? initialNewEye = newPassword.TrailingIcon;
            form.ToggleNewPasswordVisibility();
            Assert.False(newPassword.UseSystemPasswordChar);
            Assert.NotSame(initialNewEye, newPassword.TrailingIcon);
            form.ToggleNewPasswordVisibility();
            Assert.True(newPassword.UseSystemPasswordChar);
            Assert.Same(initialNewEye, newPassword.TrailingIcon);

            Image? initialConfirmEye = confirmPassword.TrailingIcon;
            form.ToggleConfirmPasswordVisibility();
            Assert.False(confirmPassword.UseSystemPasswordChar);
            Assert.NotSame(initialConfirmEye, confirmPassword.TrailingIcon);
            form.ToggleConfirmPasswordVisibility();
            Assert.True(confirmPassword.UseSystemPasswordChar);
            Assert.Same(initialConfirmEye, confirmPassword.TrailingIcon);

            // Step 2 rejects invalid verification code, short password, and mismatched confirmation.
            codeInput.Text = "123";
            resetButton.PerformClick();
            Assert.True(resetError.Visible);
            Assert.Contains("6 chữ số", resetError.Text, StringComparison.OrdinalIgnoreCase);

            codeInput.Text = "123456";
            newPassword.Text = "12345";
            confirmPassword.Text = "12345";
            resetButton.PerformClick();
            Assert.True(resetError.Visible);
            Assert.Contains("6", resetError.Text, StringComparison.OrdinalIgnoreCase);

            newPassword.Text = "newSecret123";
            confirmPassword.Text = "different123";
            resetButton.PerformClick();
            Assert.True(resetError.Visible);
            Assert.Contains("không khớp", resetError.Text, StringComparison.OrdinalIgnoreCase);

            // Change email returns to Step 1 and preserves email input.
            form.ShowEmailStep();
            Assert.True(stepEmail.Visible);
            Assert.False(stepReset.Visible);
            Assert.Equal("alex@hermes.app", emailInput.Text);

            // Move back to Step 2 and complete a valid reset.
            sendButton.PerformClick();
            codeInput.Text = "654321";
            newPassword.Text = "newSecret123";
            confirmPassword.Text = "newSecret123";
            resetButton.PerformClick();

            Assert.NotNull(lastDialogMessage);
            Assert.Equal("Đặt lại mật khẩu", lastDialogTitle);
            Assert.True(form.IsDisposed);
        });
    }

    [Fact]
    public void ForgotPasswordFormKeepsActivePanelCenteredAcrossResolutions()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new ForgotPasswordForm();
            form.Show();

            var rightPanel = ControlTestHelper.Find<Panel>(form, "pnlRightSide");
            var stepEmail = ControlTestHelper.Find<TableLayoutPanel>(form, "pnlStepEmail");
            int initialWidth = stepEmail.Width;
            Assert.InRange(initialWidth, 350, 500);

            form.Size = new Size(1920, 1080);
            form.PerformLayout();
            Assert.Equal(initialWidth, stepEmail.Width);
            Assert.InRange(Math.Abs(stepEmail.Left - ((rightPanel.ClientSize.Width - stepEmail.Width) / 2)), 0, 2);
            Assert.InRange(Math.Abs(stepEmail.Top - ((rightPanel.ClientSize.Height - stepEmail.Height) / 2)), 0, 2);

            form.Size = form.MinimumSize;
            form.PerformLayout();
            Assert.Equal(initialWidth, stepEmail.Width);
            Assert.True(stepEmail.Top >= 0);
        });
    }

    [Fact]
    public void LoginAndForgotPasswordFormsNavigateCleanlyAndExitOnDirectClose()
    {
        StaTestRunner.Run(() =>
        {
            using var loginForm = new LoginForm();
            loginForm.Show();

            ForgotPasswordForm forgotForm = loginForm.OpenForgotPasswordForm();
            Assert.False(loginForm.Visible);
            Assert.True(forgotForm.Visible);

            // Returning via the back link shows LoginForm again and disposes ForgotPasswordForm.
            forgotForm.ReturnToLoginForm();
            Assert.True(loginForm.Visible);
            Assert.False(loginForm.IsDisposed);
            Assert.True(forgotForm.IsDisposed);

            // Closing ForgotPasswordForm directly closes hidden LoginForm so no background form remains.
            ForgotPasswordForm secondForgotForm = loginForm.OpenForgotPasswordForm();
            Assert.False(loginForm.Visible);
            secondForgotForm.Close();
            Assert.True(loginForm.IsDisposed);
        });
    }
}
