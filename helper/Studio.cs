using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.NetworkInformation;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;

namespace VoiceTtsHelper
{
    static class Power
    {
        public const string On = "on";
        public const string Starting = "starting";
        // Its window waits for the person at the computer to press a button once.
        public const string Setup = "setup";
        public const string Off = "off";
        public const string Missing = "missing";
        // It was started and went away again.
        public const string Broken = "broken";
    }

    // VoiceStudio on this computer: whether it runs, turning it on and off, and asking it things.
    sealed class Studio
    {
        const string ProgramName = "VoiceStudio";
        // The only things a website may ask for: voices, models, sound and translations. Not its
        // settings, its files or anything else on this computer.
        static readonly string[] Allowed = { "/profiles", "/engines", "/models", "/v1/audio", "/dub/translate" };
        static readonly string[] AllowedMethods = { "GET", "POST", "PUT", "PATCH", "DELETE" };
        static readonly TimeSpan HealthTimeout = TimeSpan.FromSeconds(3);
        // The first time it downloads the programs it needs.
        static readonly TimeSpan LongestStart = TimeSpan.FromMinutes(45);
        static readonly TimeSpan ShortestStart = TimeSpan.FromSeconds(20);

        static readonly HttpClient Client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false, UseProxy = false })
        {
            Timeout = Timeout.InfiniteTimeSpan
        };

        // Always on this computer itself.
        readonly int port;
        readonly string address;
        readonly string ownPath;
        DateTime? startedAt;
        bool isBroken;
        // Once for every start. Somebody who closes its window does not get it back all the time.
        bool hasShownWindow;

        public Studio(string ownPath, int port)
        {
            this.port = port;
            address = "http://127.0.0.1:" + port;
            this.ownPath = ownPath;
        }

        public async Task<string> ReadPowerAsync()
        {
            int status = await ReadHealthAsync().ConfigureAwait(false);
            if (status == 200)
            {
                startedAt = null;
                isBroken = false;
                return Power.On;
            }
            if (status != 0) return Power.Starting;
            if (FindProgram() == null) return Power.Missing;

            bool isRunning = IsRunning();
            if (isRunning && IsWaitingForSetup())
            {
                startedAt = null;
                isBroken = false;
                return Power.Setup;
            }
            if (startedAt != null)
            {
                TimeSpan since = DateTime.UtcNow - startedAt.Value;
                if (since < ShortestStart || (isRunning && since < LongestStart)) return Power.Starting;
                Log.Write("VoiceStudio did not start");
                startedAt = null;
                isBroken = true;
            }
            if (isBroken) return Power.Broken;
            // Somebody opened it, and it is still loading.
            return isRunning ? Power.Starting : Power.Off;
        }

        // Trying to connect tells it too, but Windows takes two seconds to say no.
        bool IsListening()
        {
            try
            {
                return Array.Exists(IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners(), delegate(IPEndPoint point) { return point.Port == port; });
            }
            catch (NetworkInformationException)
            {
                return true;
            }
        }

        async Task<int> ReadHealthAsync()
        {
            if (!IsListening()) return 0;
            try
            {
                using (CancellationTokenSource timeout = new CancellationTokenSource(HealthTimeout))
                using (HttpResponseMessage response = await Client.GetAsync(address + "/health", timeout.Token).ConfigureAwait(false))
                {
                    return (int)response.StatusCode;
                }
            }
            catch (OperationCanceledException)
            {
                // It is there, but too busy to answer.
                return IsRunning() ? 200 : 0;
            }
            catch (HttpRequestException)
            {
                return 0;
            }
        }

        bool IsRunning()
        {
            string program = FindProgram();
            if (program == null) return false;
            Process[] found = Process.GetProcessesByName(Path.GetFileNameWithoutExtension(program));
            foreach (Process process in found) process.Dispose();
            return found.Length > 0;
        }

        // VoiceStudio writes down what it is doing, for programs like this one. Without a window
        // nobody could press its button, so then it gets one.
        bool IsWaitingForSetup()
        {
            string program = FindProgram();
            if (program == null) return false;
            string file = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), Path.GetFileNameWithoutExtension(program), "backend.json");
            try
            {
                Dictionary<string, object> state = Json.ReadObject(File.ReadAllText(file));
                if (Json.Text(state, "stage") != "setup_required") return false;
                if (!Json.Flag(state, "window") && !hasShownWindow) OpenWindow();
                hasShownWindow = true;
                return true;
            }
            catch (Exception)
            {
                // It has not written anything yet.
                return false;
            }
        }

        public bool IsInstalled
        {
            get { return FindProgram() != null; }
        }

        // Without a window. It closes by itself after 10 minutes without work.
        public void Start()
        {
            if (Run("--voicestudio-background"))
            {
                startedAt = DateTime.UtcNow;
                isBroken = hasShownWindow = false;
            }
        }

        // It stays open when somebody is using its window.
        public void Stop()
        {
            startedAt = null;
            Run("--voicestudio-stop");
        }

        public void OpenWindow()
        {
            isBroken = false;
            Run("");
        }

        bool Run(string arguments)
        {
            string program = FindProgram();
            if (program == null) return false;
            try
            {
                using (Process.Start(new ProcessStartInfo(program, arguments) { UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(program) })) { }
                return true;
            }
            catch (Exception error)
            {
                Log.Write("VoiceStudio could not be opened", error);
                return false;
            }
        }

        string FindProgram()
        {
            foreach (string path in Places())
            {
                if (path != null && File.Exists(path)) return path;
            }
            return null;
        }

        IEnumerable<string> Places()
        {
            yield return ownPath;
            string programs = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs");
            yield return Path.Combine(programs, ProgramName, ProgramName + ".exe");
            yield return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), ProgramName, ProgramName + ".exe");
            // Its installer lets people choose another folder, and writes that down.
            foreach (RegistryHive hive in new[] { RegistryHive.CurrentUser, RegistryHive.LocalMachine })
            {
                foreach (RegistryView view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
                {
                    foreach (string folder in InstalledFolders(hive, view)) yield return Path.Combine(folder, ProgramName + ".exe");
                }
            }
        }

        static List<string> InstalledFolders(RegistryHive hive, RegistryView view)
        {
            List<string> folders = new List<string>();
            try
            {
                using (RegistryKey root = RegistryKey.OpenBaseKey(hive, view))
                using (RegistryKey programs = root.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall"))
                {
                    if (programs == null) return folders;
                    foreach (string id in programs.GetSubKeyNames())
                    {
                        using (RegistryKey program = programs.OpenSubKey(id))
                        {
                            string name = program == null ? null : program.GetValue("DisplayName") as string;
                            if (name == null || !name.StartsWith(ProgramName, StringComparison.OrdinalIgnoreCase)) continue;
                            string folder = program.GetValue("InstallLocation") as string;
                            if (string.IsNullOrEmpty(folder))
                            {
                                Match uninstaller = Regex.Match(program.GetValue("UninstallString") as string ?? "", "^\"([^\"]+)\"");
                                folder = uninstaller.Success ? Path.GetDirectoryName(uninstaller.Groups[1].Value) : null;
                            }
                            if (!string.IsNullOrEmpty(folder)) folders.Add(folder.Trim('"'));
                        }
                    }
                }
            }
            catch (Exception error)
            {
                Log.Write("The list of programs could not be read", error);
            }
            return folders;
        }

        // Null when the website may not ask for this.
        Uri ReadPath(string method, string path)
        {
            if (Array.IndexOf(AllowedMethods, method) < 0 || path == null || !path.StartsWith("/", StringComparison.Ordinal)) return null;
            Uri wanted;
            if (!Uri.TryCreate(address + path, UriKind.Absolute, out wanted) || wanted.GetLeftPart(UriPartial.Authority) != address) return null;
            // Uri has already worked out "..", but not one that is hidden behind signs like %2f.
            if (Uri.UnescapeDataString(wanted.AbsolutePath).Contains("..")) return null;
            foreach (string start in Allowed)
            {
                if (wanted.AbsolutePath == start || wanted.AbsolutePath.StartsWith(start + "/", StringComparison.Ordinal)) return wanted;
            }
            return null;
        }

        public async Task<StudioAnswer> AskAsync(StudioTask task, CancellationToken stop)
        {
            Uri wanted = ReadPath(task.Method, task.Path);
            if (wanted == null) return StudioAnswer.Failed("not-allowed");
            using (HttpRequestMessage request = new HttpRequestMessage(new HttpMethod(task.Method), wanted))
            using (CancellationTokenSource limit = CancellationTokenSource.CreateLinkedTokenSource(stop))
            {
                limit.CancelAfter(TimeSpan.FromSeconds(task.TimeoutSeconds));
                if (task.Body != null)
                {
                    request.Content = new ByteArrayContent(task.Body);
                    if (task.Type != null) request.Content.Headers.ContentType = MediaTypeHeaderValue.Parse(task.Type);
                }
                try
                {
                    using (HttpResponseMessage response = await Client.SendAsync(request, limit.Token).ConfigureAwait(false))
                    {
                        MediaTypeHeaderValue type = response.Content.Headers.ContentType;
                        return new StudioAnswer
                        {
                            Status = (int)response.StatusCode,
                            Type = type == null ? null : type.ToString(),
                            Body = await response.Content.ReadAsByteArrayAsync().ConfigureAwait(false)
                        };
                    }
                }
                catch (OperationCanceledException)
                {
                    stop.ThrowIfCancellationRequested();
                    return StudioAnswer.Failed("timeout");
                }
                catch (HttpRequestException error)
                {
                    Log.Write("VoiceStudio did not answer", error);
                    return StudioAnswer.Failed("unreachable");
                }
            }
        }
    }
}
