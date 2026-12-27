using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace VoiceTtsHelper
{
    // Asks the website for work, all the time that this computer is linked.
    sealed class Worker : IDisposable
    {
        const int FirstPauseSeconds = 5;
        const int LongestPauseSeconds = 60;
        const int SendTries = 4;
        static readonly TimeSpan FactsEvery = TimeSpan.FromMinutes(5);
        // Somebody who opens one folder often opens the next one soon after.
        static readonly TimeSpan LivelyFor = TimeSpan.FromSeconds(20);

        readonly Website website;
        readonly Studio studio;
        readonly SharedFiles files;
        readonly StudioInstall install;
        readonly CancellationTokenSource stopping = new CancellationTokenSource();
        // Ends a pause early.
        readonly SemaphoreSlim nudge = new SemaphoreSlim(0);
        readonly HashSet<string> busy = new HashSet<string>();
        DateTime toldFactsAt = DateTime.MinValue;
        DateTime gotWorkAt = DateTime.MinValue;

        // Null until the first answer.
        public bool? IsConnected { get; private set; }
        public string StudioPower { get; private set; }
        public bool HasNewVersion { get; private set; }
        public event Action Changed;
        // The website no longer knows this computer.
        public event Action Unlinked;

        public Worker(Website website, Studio studio, SharedFiles files, StudioInstall install)
        {
            this.install = install;
            this.website = website;
            this.studio = studio;
            this.files = files;
        }

        public bool IsBusy
        {
            get { lock (busy) return busy.Count > 0; }
        }

        public void Start()
        {
            Task.Run(new Func<Task>(RunAsync));
        }

        public void Dispose()
        {
            stopping.Cancel();
        }

        public void LookAgain()
        {
            nudge.Release();
        }

        async Task RunAsync()
        {
            CancellationToken stop = stopping.Token;
            bool isIdle = false;
            long wake = 0;
            int failures = 0;
            int idleSeconds = 30;
            while (!stop.IsCancellationRequested)
            {
                int pauseSeconds;
                try
                {
                    string power = await studio.ReadPowerAsync().ConfigureAwait(false);
                    Tell(IsConnected, power);
                    if (isIdle)
                    {
                        long? now = await website.ReadWakeAsync(stop).ConfigureAwait(false);
                        // Only the other question finds out for certain that it is not linked.
                        isIdle = now != null && now <= wake;
                    }
                    pauseSeconds = idleSeconds;
                    if (!isIdle)
                    {
                        Dictionary<string, object> facts = FactsToTell();
                        Orders orders = await website.AskForWorkAsync(new Report { Studio = power, Busy = ListBusy(), Computer = facts, Folders = files.Describe(), Install = DescribeInstall() }, stop).ConfigureAwait(false);
                        if (facts != null) toldFactsAt = DateTime.UtcNow;
                        wake = Math.Max(wake, orders.Wake);
                        isIdle = orders.IsIdle;
                        idleSeconds = orders.IdleSeconds;
                        pauseSeconds = isIdle ? orders.IdleSeconds : orders.WaitSeconds;
                        HasNewVersion = IsNewer(orders.NewestVersion);
                        Obey(orders.Command, power);
                        foreach (StudioTask task in orders.Tasks) Begin(task, stop);
                        if (orders.Tasks.Count > 0) gotWorkAt = DateTime.UtcNow;
                        if (!isIdle && DateTime.UtcNow - gotWorkAt < LivelyFor) pauseSeconds = 1;
                    }
                    failures = 0;
                    Tell(true, power);
                }
                catch (NotLinkedException)
                {
                    Log.Write("The website does not know this computer any more");
                    if (Unlinked != null) Unlinked();
                    return;
                }
                catch (OperationCanceledException)
                {
                    return;
                }
                catch (Exception error)
                {
                    failures += 1;
                    if (failures == 1) Log.Write("The website cannot be reached", error);
                    // One question that gets lost is not worth a message.
                    if (failures > 1) Tell(false, StudioPower);
                    pauseSeconds = Math.Min(LongestPauseSeconds, FirstPauseSeconds * failures);
                }
                await PauseAsync(pauseSeconds, stop).ConfigureAwait(false);
            }
        }

        async Task PauseAsync(int seconds, CancellationToken stop)
        {
            try
            {
                await nudge.WaitAsync(TimeSpan.FromSeconds(Math.Max(1, seconds)), stop).ConfigureAwait(false);
                while (nudge.Wait(0)) { }
            }
            catch (OperationCanceledException)
            {
                // The loop sees it.
            }
        }

        static bool IsNewer(string version)
        {
            Version newest;
            return Version.TryParse(version, out newest) && newest > App.Version;
        }

        void Obey(string command, string power)
        {
            if (command == "start" && power != Power.On && power != Power.Starting && power != Power.Setup) studio.Start();
            if (command == "start" && power == Power.Setup) studio.OpenWindow();
            if (command == "open") studio.OpenWindow();
            if (command == "stop") studio.Stop();
            if (command == "install" && power == Power.Missing) InstallStudio();
        }

        public void InstallStudio()
        {
            Task.Run(async delegate
            {
                await install.RunAsync(website, delegate { Tell(IsConnected, StudioPower); }).ConfigureAwait(false);
                LookAgain();
            });
        }

        Dictionary<string, object> DescribeInstall()
        {
            if (!install.IsRunning && !install.HasFailed) return null;
            Dictionary<string, object> state = new Dictionary<string, object>();
            // In steps, because the website writes down everything that changes.
            state["percent"] = install.IsRunning && install.Percent != null ? install.Percent / 5 * 5 : null;
            state["hasFailed"] = install.HasFailed;
            return state;
        }

        // Now and then, because the free room changes.
        Dictionary<string, object> FactsToTell()
        {
            return DateTime.UtcNow - toldFactsAt < FactsEvery ? null : ComputerFacts.Read();
        }

        string[] ListBusy()
        {
            lock (busy)
            {
                string[] ids = new string[busy.Count];
                busy.CopyTo(ids);
                return ids;
            }
        }

        void Begin(StudioTask task, CancellationToken stop)
        {
            lock (busy)
            {
                if (!busy.Add(task.Id)) return;
            }
            Task.Run(delegate { return DoAsync(task, stop); });
        }

        async Task DoAsync(StudioTask task, CancellationToken stop)
        {
            bool isSent = false;
            try
            {
                StudioAnswer answer = SharedFiles.IsFor(task) ? files.Ask(task) : await studio.AskAsync(task, stop).ConfigureAwait(false);
                await SendAsync(task.Id, answer, stop).ConfigureAwait(false);
                isSent = true;
            }
            catch (Exception error)
            {
                if (!stop.IsCancellationRequested) Log.Write("An answer could not be sent", error);
            }
            // The website asks for it again as soon as it is no longer listed as busy.
            if (!isSent) await Task.Delay(TimeSpan.FromMinutes(1)).ConfigureAwait(false);
            lock (busy) busy.Remove(task.Id);
            Tell(IsConnected, StudioPower);
            LookAgain();
        }

        // Making the sound again would take much longer than sending it again.
        async Task SendAsync(string taskId, StudioAnswer answer, CancellationToken stop)
        {
            for (int tries = 1; ; tries += 1)
            {
                try
                {
                    await website.SendAnswerAsync(taskId, answer, stop).ConfigureAwait(false);
                    return;
                }
                catch (Exception error)
                {
                    if (tries == SendTries || error is NotLinkedException || stop.IsCancellationRequested) throw;
                }
                await Task.Delay(TimeSpan.FromSeconds(5 * tries), stop).ConfigureAwait(false);
            }
        }

        void Tell(bool? isConnected, string power)
        {
            IsConnected = isConnected;
            StudioPower = power;
            if (Changed != null && !stopping.IsCancellationRequested) Changed();
        }
    }
}
