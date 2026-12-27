using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;

namespace VoiceTtsHelper
{
    // The folders that somebody chose in the window of this program, and nothing else on this
    // computer. The website can look at sound and video in them. There is no way here to change,
    // delete or run anything, and no way for the website to add a folder.
    sealed class SharedFiles
    {
        public const int MaxFolders = 10;
        const string ListPath = "/shared/list";
        const string ReadPath = "/shared/read";
        const int MaxEntries = 500;
        // Fits in one answer to the website.
        const int PartBytes = 4 * 1024 * 1024;

        static readonly HashSet<string> Extensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            ".mp3", ".wav", ".m4a", ".aac", ".ogg", ".oga", ".opus", ".flac", ".mp4", ".m4v", ".mov", ".webm", ".mkv"
        };

        readonly Settings settings;

        public SharedFiles(Settings settings)
        {
            this.settings = settings;
        }

        public static bool IsFor(StudioTask task)
        {
            return task.Path == ListPath || task.Path == ReadPath;
        }

        // The website gets the name of a folder and never where it is.
        public List<Dictionary<string, object>> Describe()
        {
            List<Dictionary<string, object>> folders = new List<Dictionary<string, object>>();
            foreach (string folder in settings.Folders)
            {
                Dictionary<string, object> item = new Dictionary<string, object>();
                item["id"] = ToId(folder);
                item["name"] = Path.GetFileName(folder);
                folders.Add(item);
            }
            return folders;
        }

        // A whole drive, a user's folder or Windows itself is more than anybody means to show.
        public static bool IsTooMuch(string folder)
        {
            string chosen = Clean(folder);
            // Also all of a folder on another computer: \\server\share.
            if (Path.GetFileName(chosen).Length == 0 || Path.GetDirectoryName(chosen) == null) return true;
            string[] big =
            {
                Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                Environment.GetFolderPath(Environment.SpecialFolder.Windows),
                Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
                Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)
            };
            foreach (string place in big)
            {
                // Also a folder that holds one of them, such as C:\Users.
                if (place.Length > 0 && IsIn(Clean(place), chosen)) return true;
            }
            return false;
        }

        public static string Clean(string folder)
        {
            string full = Path.GetFullPath(folder);
            return full.Length > 3 ? full.TrimEnd('\\') : full;
        }

        static bool IsIn(string path, string folder)
        {
            return path.Equals(folder, StringComparison.OrdinalIgnoreCase) || path.StartsWith(folder.TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase);
        }

        // The same every time, so a page that is open keeps working.
        public static string ToId(string folder)
        {
            using (SHA256 hash = SHA256.Create())
            {
                return BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes(folder.ToLowerInvariant())), 0, 6).Replace("-", "").ToLowerInvariant();
            }
        }

        public StudioAnswer Ask(StudioTask task)
        {
            try
            {
                Dictionary<string, object> wanted = Json.ReadObject(Encoding.UTF8.GetString(task.Body ?? new byte[0]));
                string path = Find(Json.Text(wanted, "folder"), Json.Text(wanted, "path"));
                if (path == null) return Missing();
                return task.Path == ListPath ? List(path) : Read(path, Json.Number(wanted, "from", 0));
            }
            catch (Exception error)
            {
                // It was moved, or Windows does not let this user open it. The name stays out of the log.
                Log.Write("A shared file could not be read: " + error.GetBaseException().GetType().Name);
                return Missing();
            }
        }

        static StudioAnswer Missing()
        {
            return new StudioAnswer { Status = 404 };
        }

        // Null when it is not something in a chosen folder.
        string Find(string id, string relative)
        {
            string found = null;
            foreach (string folder in settings.Folders)
            {
                if (ToId(folder) == id) found = folder;
            }
            if (found == null || relative == null) return null;
            foreach (string part in relative.Split(new[] { '/' }, StringSplitOptions.RemoveEmptyEntries))
            {
                // Names that Windows reads as something else: "..", "C:", "file.mp3:other", "name. ".
                if (part.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 || part != part.TrimEnd('.', ' ')) return null;
                found = Path.Combine(found, part);
                if (IsHidden(found, File.GetAttributes(found))) return null;
            }
            return found;
        }

        static bool IsHidden(string path, FileAttributes attributes)
        {
            if ((attributes & (FileAttributes.Hidden | FileAttributes.System)) != 0) return true;
            return (attributes & FileAttributes.ReparsePoint) != 0 && IsLink(path);
        }

        // It may lead out of the folder. Files that OneDrive keeps have the same attribute, and
        // are where they seem to be. Windows gives every kind a number that tells the two apart.
        static bool IsLink(string path)
        {
            FoundFile file;
            IntPtr search = FindFirstFile(path, out file);
            if (search == NoSearch) return true;
            FindClose(search);
            return (file.Kind & StandsForAnother) != 0;
        }

        const uint StandsForAnother = 0x20000000;
        static readonly IntPtr NoSearch = new IntPtr(-1);

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode, Pack = 4)]
        struct FoundFile
        {
            public uint Attributes;
            public long Created, Used, Written;
            public uint SizeHigh, SizeLow;
            // Only for something with the attribute ReparsePoint.
            public uint Kind;
            public uint Reserved;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
            public string Name;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 14)]
            public string ShortName;
        }

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern IntPtr FindFirstFile(string path, out FoundFile file);

        [DllImport("kernel32.dll")]
        static extern bool FindClose(IntPtr search);

        static StudioAnswer List(string folder)
        {
            List<FileSystemInfo> found = new List<FileSystemInfo>();
            DirectoryInfo directory = new DirectoryInfo(folder);
            foreach (FileSystemInfo item in directory.EnumerateFileSystemInfos())
            {
                if (!IsHidden(item.FullName, item.Attributes) && (item is DirectoryInfo || Extensions.Contains(item.Extension))) found.Add(item);
            }
            // Folders by name, then files with the newest first.
            found.Sort(delegate(FileSystemInfo a, FileSystemInfo b)
            {
                if (a is DirectoryInfo != b is DirectoryInfo) return a is DirectoryInfo ? -1 : 1;
                return a is DirectoryInfo ? string.Compare(a.Name, b.Name, StringComparison.CurrentCultureIgnoreCase) : b.LastWriteTimeUtc.CompareTo(a.LastWriteTimeUtc);
            });

            List<Dictionary<string, object>> entries = new List<Dictionary<string, object>>();
            foreach (FileSystemInfo item in found)
            {
                if (entries.Count == MaxEntries) break;
                FileInfo file = item as FileInfo;
                Dictionary<string, object> entry = new Dictionary<string, object>();
                entry["name"] = item.Name;
                entry["isFolder"] = file == null;
                entry["bytes"] = file == null ? 0 : file.Length;
                entries.Add(entry);
            }
            Dictionary<string, object> answer = new Dictionary<string, object>();
            answer["entries"] = entries;
            answer["isCut"] = found.Count > MaxEntries;
            return new StudioAnswer { Status = 200, Type = "application/json", Body = Encoding.UTF8.GetBytes(Json.Write(answer)) };
        }

        // The next part of a file. An empty one comes after its end.
        static StudioAnswer Read(string path, long from)
        {
            if (!Extensions.Contains(Path.GetExtension(path))) return Missing();
            using (FileStream file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            {
                byte[] part = new byte[Math.Max(0, Math.Min(PartBytes, file.Length - Math.Max(0, from)))];
                file.Seek(Math.Max(0, from), SeekOrigin.Begin);
                int done = 0;
                while (done < part.Length)
                {
                    int read = file.Read(part, done, part.Length - done);
                    if (read == 0) return Missing();
                    done += read;
                }
                return new StudioAnswer { Status = 200, Type = "application/octet-stream", Body = part };
            }
        }
    }
}
