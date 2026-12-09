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
            Assert.Equal("App Preview Image Placeholder", placeholderLabel.Text);

            var rightPanel = Find<Panel>(form, "pnlRightSide");
            Assert.True(rightPanel.AutoScroll);

            var stepEmail = Find<TableLayoutPanel>(form, "pnlStepEmail");
            var stepReset = Find<TableLayoutPanel>(form, "pnlStepReset");
            Assert.True(stepEmail.Visible);
            Assert.False(stepReset.Visible);

            var emailTitle = Find<Label>(stepEmail, "lblEmailTitle");
            var emailSubtitle = Find<Label>(stepEmail, "lblEmailSubtitle");
            var emailInput = Find<MaterialTextBox2>(stepEmail, "txtEmail");
            var sendButton = Find<MaterialButton>(stepEmail, "btnSendCode");
            var backLink = Find<LinkLabel>(stepEmail, "lnkBackToLogin");

            Assert.Equal("Forgot Password?", emailTitle.Text);
            Assert.Contains("email", emailSubtitle.Text, StringComparison.OrdinalIgnoreCase);
            Assert.Equal("Email *", emailInput.Hint);
            Assert.Equal("Send Verification Code", sendButton.Text);
            Assert.Equal("Back to Sign In", backLink.Text);
            Assert.Same(sendButton, form.AcceptButton);
            Assert.NotNull(emailInput.LeadingIcon);
            Assert.NotNull(sendButton.Icon);

            var resetTitle = Find<Label>(stepReset, "lblResetTitle");
            var codeInput = Find<MaterialTextBox2>(stepReset, "txtVerificationCode");
            var resendLink = Find<LinkLabel>(stepReset, "lnkResendCode");
            var newPassword = Find<MaterialTextBox2>(stepReset, "txtNewPassword");
            var confirmPassword = Find<MaterialTextBox2>(stepReset, "txtConfirmPassword");
            var resetButton = Find<MaterialButton>(stepReset, "btnResetPassword");
            var changeEmail = Find<LinkLabel>(stepReset, "lnkChangeEmail");

            Assert.Equal("Reset Password", resetTitle.Text);
            Assert.Contains("*", codeInput.Hint);
            Assert.Equal("Resend code", resendLink.Text);
            Assert.Contains("*", newPassword.Hint);
            Assert.Contains("*", confirmPassword.Hint);
            Assert.Equal("Reset Password", resetButton.Text);
            Assert.Equal("Change email", changeEmail.Text);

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

            var stepEmail = Find<TableLayoutPanel>(form, "pnlStepEmail");
            var stepReset = Find<TableLayoutPanel>(form, "pnlStepReset");
            var emailInput = Find<MaterialTextBox2>(stepEmail, "txtEmail");
            var emailError = Find<Label>(stepEmail, "lblEmailError");
            var sendButton = Find<MaterialButton>(stepEmail, "btnSendCode");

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

            var resetSubtitle = Find<Label>(stepReset, "lblResetSubtitle");
            var codeInput = Find<MaterialTextBox2>(stepReset, "txtVerificationCode");
            var newPassword = Find<MaterialTextBox2>(stepReset, "txtNewPassword");
            var confirmPassword = Find<MaterialTextBox2>(stepReset, "txtConfirmPassword");
            var resetError = Find<Label>(stepReset, "lblResetError");
            var resetButton = Find<MaterialButton>(stepReset, "btnResetPassword");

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

            // Step 2 rejects invalid verification code, short password, and mismatched confirm password.
            codeInput.Text = "123";
            resetButton.PerformClick();
            Assert.True(resetError.Visible);
            Assert.Contains("6-digit", resetError.Text, StringComparison.OrdinalIgnoreCase);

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
            Assert.Contains("match", resetError.Text, StringComparison.OrdinalIgnoreCase);

            // Change email returns to Step 1 and preserves email input.
            form.ShowEmailStep();
            Assert.True(stepEmail.Visible);
            Assert.False(stepReset.Visible);
            Assert.Equal("alex@hermes.app", emailInput.Text);

            // Move back to Step 2 and complete valid reset.
            sendButton.PerformClick();
            codeInput.Text = "654321";
            newPassword.Text = "newSecret123";
            confirmPassword.Text = "newSecret123";
            resetButton.PerformClick();

            Assert.NotNull(lastDialogMessage);
            Assert.Equal("Reset Password", lastDialogTitle);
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

            var rightPanel = Find<Panel>(form, "pnlRightSide");
            var stepEmail = Find<TableLayoutPanel>(form, "pnlStepEmail");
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

            // Returning via Back to Sign In shows LoginForm again and disposes ForgotPasswordForm.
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

    private static T Find<T>(Control parent, string name) where T : Control =>
        Assert.IsType<T>(Assert.Single(parent.Controls.Find(name, searchAllChildren: true)));
}
