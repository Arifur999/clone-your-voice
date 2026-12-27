using System;
using System.Collections.Generic;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;

namespace VoiceTtsHelper
{
    // What the helper remembers, in a file that only this Windows user can use: Windows locks the
    // token with the user's own password.
    sealed class Settings
    {
        public const string DefaultSite = "https://clone-your-voice.vercel.app";

        const int DefaultStudioPort = 3900;

        public string Site = DefaultSite;
        // "<user id>.<computer id>.<secret>", from the website. Null when no website is linked.
        public string Token;
        public bool IsBangla;
        // What the website may look at. Never changed in place, because the worker reads it too.
        public string[] Folders = new string[0];
        // Only for somebody who put VoiceStudio in a place of their own. They are not on the screen.
        public string StudioPath;
        public int StudioPort = DefaultStudioPort;

        readonly string file;

        Settings(string file)
        {
            this.file = file;
        }

        public static Settings Load(string folder)
        {
            Settings settings = new Settings(Path.Combine(folder, "settings.json"));
            settings.IsBangla = System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "bn";
            try
            {
                Dictionary<string, object> saved = Json.ReadObject(File.ReadAllText(settings.file, Encoding.UTF8));
                settings.Site = Json.Text(saved, "site") ?? DefaultSite;
                settings.IsBangla = Json.Text(saved, "language") == "bn";
                settings.StudioPath = Json.Text(saved, "studioPath");
                settings.StudioPort = (int)Json.Number(saved, "studioPort", DefaultStudioPort);
                settings.Folders = Json.Texts(saved, "folders");
                settings.Token = Unlock(Json.Text(saved, "token"));
            }
            catch (Exception)
            {
                // The first start, or a file from another computer. Then it is linked again.
            }
            return settings;
        }

        public void Save()
        {
            Dictionary<string, object> saved = new Dictionary<string, object>();
            saved["site"] = Site;
            saved["language"] = IsBangla ? "bn" : "en";
            saved["studioPath"] = StudioPath;
            saved["studioPort"] = StudioPort;
            saved["folders"] = Folders;
            saved["token"] = Lock(Token);
            Directory.CreateDirectory(Path.GetDirectoryName(file));
            // A power cut halfway must not leave half a file.
            string next = file + ".new";
            File.WriteAllText(next, Json.Write(saved), Encoding.UTF8);
            if (File.Exists(file)) File.Replace(next, file, null);
            else File.Move(next, file);
        }

        static string Lock(string token)
        {
            return token == null ? null : Convert.ToBase64String(ProtectedData.Protect(Encoding.UTF8.GetBytes(token), null, DataProtectionScope.CurrentUser));
        }

        static string Unlock(string locked)
        {
            return locked == null ? null : Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(locked), null, DataProtectionScope.CurrentUser));
        }
    }

    static class Json
    {
        static JavaScriptSerializer Serializer()
        {
            return new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
        }

        public static string Write(object value)
        {
            return Serializer().Serialize(value);
        }

        public static Dictionary<string, object> ReadObject(string text)
        {
            Dictionary<string, object> read = Serializer().DeserializeObject(text) as Dictionary<string, object>;
            if (read == null) throw new FormatException("Not a JSON object");
            return read;
        }

        public static string Text(Dictionary<string, object> from, string key)
        {
            object value;
            return from.TryGetValue(key, out value) ? value as string : null;
        }

        public static string[] Texts(Dictionary<string, object> from, string key)
        {
            object value;
            object[] items = from.TryGetValue(key, out value) ? value as object[] : null;
            return items == null ? new string[0] : Array.FindAll(Array.ConvertAll(items, delegate(object item) { return item as string; }), delegate(string text) { return !string.IsNullOrEmpty(text); });
        }

        public static long Number(Dictionary<string, object> from, string key, long other)
        {
            object value;
            return from.TryGetValue(key, out value) && value != null && !(value is string) ? Convert.ToInt64(value) : other;
        }

        public static bool Flag(Dictionary<string, object> from, string key)
        {
            object value;
            return from.TryGetValue(key, out value) && value is bool && (bool)value;
        }
    }

    // A small file that says what went wrong, for somebody who asks for help. It never holds a
    // token, a text or a voice.
    static class Log
    {
        const int MaxBytes = 200 * 1024;
        static readonly object Turn = new object();
        static string file;

        public static void Open(string folder)
        {
            file = Path.Combine(folder, "log.txt");
        }

        public static void Write(string line)
        {
            lock (Turn)
            {
                try
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(file));
                    if (File.Exists(file) && new FileInfo(file).Length > MaxBytes) File.Delete(file);
                    File.AppendAllText(file, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss ") + line + Environment.NewLine);
                }
                catch (Exception)
                {
                    // It works without a log too.
                }
            }
        }

        public static void Write(string what, Exception error)
        {
            Exception inner = error.GetBaseException();
            Write(what + ": " + inner.GetType().Name + ", " + inner.Message);
        }
    }
}
