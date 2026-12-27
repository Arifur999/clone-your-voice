using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace VoiceTtsHelper
{
    // Puts VoiceStudio on this computer, only after a click here or on the website: its installer
    // comes from its own page on GitHub, is compared with the checksum there, and then installs it
    // for this Windows user without questions.
    sealed class StudioInstall
    {
        static readonly Regex Installer = new Regex(@"^https://github\.com/debpalash/VoiceStudio/releases/download/[\w.-]+/VoiceStudio-[\w.-]+\.exe$", RegexOptions.ECMAScript);
        const string Checksums = "SHA256SUMS.txt";
        // Made by electron-builder with NSIS: silent, and without an administrator.
        const string Silently = "/S /currentuser";
        static readonly TimeSpan LongestDownload = TimeSpan.FromHours(2);
        static readonly TimeSpan LongestInstall = TimeSpan.FromMinutes(20);

        readonly string file;
        readonly Studio studio;
        int running;

        // What went wrong the last time. False again as soon as it is tried again.
        public bool HasFailed { get; private set; }
        // Null while Windows installs it.
        public int? Percent { get; private set; }

        public StudioInstall(string folder, Studio studio)
        {
            file = Path.Combine(folder, "VoiceStudio-setup.exe");
            this.studio = studio;
            // Left behind when the app was closed halfway.
            CleanUp();
        }

        public bool IsRunning
        {
            get { return Volatile.Read(ref running) == 1; }
        }

        public async Task RunAsync(Website website, Action changed)
        {
            if (Interlocked.Exchange(ref running, 1) == 1) return;
            HasFailed = false;
            Percent = 0;
            changed();
            try
            {
                Uri installer = ReadInstaller(await website.FindStudioInstallerAsync().ConfigureAwait(false));
                if (installer == null) throw new InvalidDataException("GitHub did not tell where it is");
                await DownloadAsync(installer, changed).ConfigureAwait(false);
                Percent = null;
                changed();
                await InstallAsync().ConfigureAwait(false);
                // Its own first question is for the person at the computer.
                studio.OpenWindow();
            }
            catch (Exception error)
            {
                Log.Write("VoiceStudio could not be installed", error);
                HasFailed = true;
            }
            CleanUp();
            Volatile.Write(ref running, 0);
            changed();
        }

        // Null for anything else than an installer on VoiceStudio's own page. The website tells where
        // it is, and must not be able to name another program. What is compared is the address that
        // Windows makes of it, after every ".." in it.
        public static Uri ReadInstaller(string address)
        {
            Uri found;
            return Uri.TryCreate(address, UriKind.Absolute, out found) && found.AbsoluteUri == address && Installer.IsMatch(address) ? found : null;
        }

        async Task DownloadAsync(Uri url, Action changed)
        {
            string name = Path.GetFileName(url.AbsolutePath);
            using (HttpClient client = new HttpClient { Timeout = Timeout.InfiniteTimeSpan })
            using (CancellationTokenSource limit = new CancellationTokenSource(LongestDownload))
            {
                string expected;
                using (HttpResponseMessage list = await client.GetAsync(new Uri(url, Checksums), limit.Token).ConfigureAwait(false))
                {
                    list.EnsureSuccessStatusCode();
                    expected = FindChecksum(await list.Content.ReadAsStringAsync().ConfigureAwait(false), name);
                }
                using (HttpResponseMessage response = await client.GetAsync(url, HttpCompletionOption.ResponseHeadersRead, limit.Token).ConfigureAwait(false))
                {
                    response.EnsureSuccessStatusCode();
                    if (response.RequestMessage.RequestUri.Scheme != "https") throw new InvalidDataException("Not a safe address");
                    string found = await SaveAsync(response.Content, limit.Token, changed).ConfigureAwait(false);
                    if (!found.Equals(expected, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("The file is not the one that was published");
                }
            }
        }

        // "<checksum>  <file>" on every line.
        public static string FindChecksum(string list, string name)
        {
            foreach (Match line in Regex.Matches(list, @"^([0-9a-fA-F]{64})[ \t]+\*?([^\r\n]+?)\s*$", RegexOptions.Multiline))
            {
                if (line.Groups[2].Value == name) return line.Groups[1].Value;
            }
            throw new InvalidDataException("There is no checksum for this file");
        }

        // Answers with the checksum of what arrived.
        async Task<string> SaveAsync(HttpContent content, CancellationToken stop, Action changed)
        {
            long total = content.Headers.ContentLength ?? 0;
            Directory.CreateDirectory(Path.GetDirectoryName(file));
            using (SHA256 hash = SHA256.Create())
            {
                using (Stream from = await content.ReadAsStreamAsync().ConfigureAwait(false))
                using (FileStream to = File.Create(file))
                {
                    byte[] part = new byte[128 * 1024];
                    long done = 0;
                    int count;
                    while ((count = await from.ReadAsync(part, 0, part.Length, stop).ConfigureAwait(false)) > 0)
                    {
                        await to.WriteAsync(part, 0, count, stop).ConfigureAwait(false);
                        hash.TransformBlock(part, 0, count, null, 0);
                        done += count;
                        int percent = total > 0 ? (int)(done * 100 / total) : 0;
                        if (percent == Percent) continue;
                        Percent = percent;
                        changed();
                    }
                }
                hash.TransformFinalBlock(new byte[0], 0, 0);
                return BitConverter.ToString(hash.Hash).Replace("-", "");
            }
        }

        async Task InstallAsync()
        {
            using (Process installer = Process.Start(new ProcessStartInfo(file, Silently) { UseShellExecute = false }))
            {
                bool isOver = await Task.Run(delegate { return installer.WaitForExit((int)LongestInstall.TotalMilliseconds); }).ConfigureAwait(false);
                if (!isOver) throw new TimeoutException("Its installer did not finish");
                if (installer.ExitCode != 0) throw new Win32Exception("Its installer stopped with " + installer.ExitCode);
            }
            if (!studio.IsInstalled) throw new FileNotFoundException("It is not there after installing");
        }

        // It is large, and not needed any more.
        void CleanUp()
        {
            try
            {
                if (File.Exists(file)) File.Delete(file);
            }
            catch (Exception error)
            {
                Log.Write("The installer could not be deleted", error);
            }
        }
    }
}
