using System.Drawing.Text;
using System.Reflection;
using System.Runtime.InteropServices;

namespace client.Core.Theme;

internal static class AppTypeface
{
    private const string ResourcePrefix = "client.Assets.Font.";
    private static readonly PrivateFontCollection Collection = new();
    private static readonly List<byte[]> FontData = [];
    private static readonly Lazy<FontFamily> Family = new(LoadFamily, LazyThreadSafetyMode.ExecutionAndPublication);

    static AppTypeface()
    {
        AddFont("BeVietnamPro-Regular.ttf");
        AddFont("BeVietnamPro-Bold.ttf");
        AddFont("BeVietnamPro-Italic.ttf");
    }

    public static Font Create(float size) => Create(size, FontStyle.Regular, GraphicsUnit.Point);

    public static Font Create(float size, FontStyle style) => Create(size, style, GraphicsUnit.Point);

    public static Font Create(float size, FontStyle style, GraphicsUnit unit)
    {
        FontFamily family = Family.Value;
        FontStyle resolved = family.IsStyleAvailable(style) ? style : FontStyle.Regular;
        return new Font(family, size, resolved, unit);
    }

    private static void AddFont(string fileName)
    {
        Assembly assembly = typeof(AppTypeface).Assembly;
        using Stream? stream = assembly.GetManifestResourceStream($"{ResourcePrefix}{fileName}");
        if (stream is null)
        {
            return;
        }

        using var memory = new MemoryStream();
        stream.CopyTo(memory);
        byte[] data = memory.ToArray();
        FontData.Add(data);

        GCHandle handle = GCHandle.Alloc(data, GCHandleType.Pinned);
        try
        {
            Collection.AddMemoryFont(handle.AddrOfPinnedObject(), data.Length);
        }
        finally
        {
            handle.Free();
        }
    }

    private static FontFamily LoadFamily()
    {
        foreach (FontFamily family in Collection.Families)
        {
            if (family.Name.Contains("Be Vietnam Pro", StringComparison.OrdinalIgnoreCase))
            {
                return family;
            }
        }

        return Collection.Families.FirstOrDefault() ?? FontFamily.GenericSansSerif;
    }
}
