using MaterialSkin.Controls;

namespace client.Core.Ui;

internal static class ButtonSurface
{
    public static void ApplyPrimary(MaterialButton button, Font font)
    {
        button.Depth = 0;
        button.DrawShadows = false;
        button.Cursor = Cursors.Hand;
        button.Font = font;

        if (button is not AppButton)
        {
            ControlLayout.KeepRoundedCorners(button, 12);
        }
    }
}
