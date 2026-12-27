using System;
using System.IO;
using System.Reflection;

namespace VoiceTtsHelper
{
    // The app is one file. Microsoft's part that shows a website in a window travels inside it
    // (helper/webview2, put there by helper/build.mjs).
    static class Embedded
    {
        public static void Prepare()
        {
            AppDomain.CurrentDomain.AssemblyResolve += delegate(object sender, ResolveEventArgs wanted)
            {
                byte[] library = Read(new AssemblyName(wanted.Name).Name + ".dll");
                return library == null ? null : Assembly.Load(library);
            };
        }

        static byte[] Read(string name)
        {
            using (Stream from = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
            {
                if (from == null) return null;
                using (MemoryStream to = new MemoryStream())
                {
                    from.CopyTo(to);
                    return to.ToArray();
                }
            }
        }

        // Windows can only load this one from a folder. Answers with that folder.
        public static string SaveLoader(string folder)
        {
            string kind = !Environment.Is64BitProcess ? "x86" : Environment.GetEnvironmentVariable("PROCESSOR_ARCHITECTURE") == "ARM64" ? "arm64" : "x64";
            byte[] loader = Read("WebView2Loader." + kind + ".dll");
            string place = Path.Combine(folder, "loader-" + kind);
            string file = Path.Combine(place, "WebView2Loader.dll");
            Directory.CreateDirectory(place);
            if (!File.Exists(file) || !IsSame(File.ReadAllBytes(file), loader)) File.WriteAllBytes(file, loader);
            return place;
        }

        static bool IsSame(byte[] a, byte[] b)
        {
            if (a.Length != b.Length) return false;
            for (int i = 0; i < a.Length; i += 1)
            {
                if (a[i] != b[i]) return false;
            }
            return true;
        }
    }
}
