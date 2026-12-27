using System;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;

namespace VoiceTtsHelper
{
    // Fetches VoiceStudio's installer from its own page on GitHub and opens it. Only after a click.
    sealed class StudioDownload
    {
        const string Releases = "https://github.com/debpalash/VoiceStudio/releases/";
        static readonly TimeSpan Longest = TimeSpan.FromHours(2);

        readonly string file;

        public bool IsRunning { get; private set; }
        public bool HasFailed { get; private set; }
        public bool IsOpened { get; private set; }
        public int Percent { get; private set; }

        public StudioDownload(string folder)
        {
            file = Path.Combine(folder, "VoiceStudio-setup.exe");
        }

        public async Task RunAsync(Website website, Action changed)
        {
            if (IsRunning) return;
            IsRunning = true;
            HasFailed = IsOpened = false;
            Percent = 0;
            changed();
            try
            {
                string url = await website.FindStudioInstallerAsync();
                if (url == null || !url.StartsWith(Releases, StringComparison.Ordinal)) throw new InvalidDataException("Not VoiceStudio's address");
                // The page with all the files, when the website could not find the newest one.
                if (!url.EndsWith(".exe", StringComparison.Ordinal)) Open(url);
                else
                {
                    await SaveAsync(url, changed);
                    Open(file);
                }
                IsOpened = true;
            }
            catch (Exception error)
            {
                Log.Write("VoiceStudio could not be downloaded", error);
                HasFailed = true;
            }
            IsRunning = false;
            changed();
        }

        async Task SaveAsync(string url, Action changed)
        {
            using (HttpClient client = new HttpClient { Timeout = Timeout.InfiniteTimeSpan })
            using (CancellationTokenSource limit = new CancellationTokenSource(Longest))
            using (HttpResponseMessage response = await client.GetAsync(url, HttpCompletionOption.ResponseHeadersRead, limit.Token))
            {
                response.EnsureSuccessStatusCode();
                if (response.RequestMessage.RequestUri.Scheme != "https") throw new InvalidDataException("Not a safe address");
                long total = response.Content.Headers.ContentLength ?? 0;
                Directory.CreateDirectory(Path.GetDirectoryName(file));
                using (Stream from = await response.Content.ReadAsStreamAsync())
                using (FileStream to = File.Create(file))
                {
                    byte[] part = new byte[128 * 1024];
                    long done = 0;
                    int count;
                    while ((count = await from.ReadAsync(part, 0, part.Length, limit.Token)) > 0)
                    {
                        await to.WriteAsync(part, 0, count);
                        done += count;
                        int percent = total > 0 ? (int)(done * 100 / total) : 0;
                        if (percent == Percent) continue;
                        Percent = percent;
                        changed();
                    }
                    if (total > 0 && done != total) throw new InvalidDataException("The download was cut off");
                }
            }
        }

        static void Open(string target)
        {
            using (Process.Start(new ProcessStartInfo(target) { UseShellExecute = true })) { }
        }

        // It is large, and not needed any more once VoiceStudio is there.
        public void CleanUp()
        {
            if (IsRunning) return;
            IsOpened = false;
            try
            {
                if (File.Exists(file)) File.Delete(file);
            }
            catch (Exception)
            {
                // Still in use. The next time will do.
            }
        }
    }
}
