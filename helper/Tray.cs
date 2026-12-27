using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace VoiceTtsHelper
{
    // The app itself: an icon next to the clock, windows that can be closed, and the worker.
    sealed class Tray : ApplicationContext
    {
        const uint Continuous = 0x80000000;
        const uint SystemRequired = 0x00000001;

        [DllImport("kernel32.dll")]
        static extern uint SetThreadExecutionState(uint state);

        readonly SynchronizationContext screen;
        readonly string folder;
        readonly NotifyIcon icon;
        readonly ToolStripMenuItem open = new ToolStripMenuItem();
        readonly ToolStripMenuItem openComputer = new ToolStripMenuItem();
        readonly ToolStripMenuItem openSite = new ToolStripMenuItem();
        readonly ToolStripMenuItem quit = new ToolStripMenuItem();
        MainWindow window;
        PanelWindow panel;
        bool hasSaidWhereItIs;
        bool isKeptAwake;
        // The window for it is open. A second click must not open another one.
        bool isChoosing;

        public readonly Settings Settings;
        public readonly bool IsPortable;
        public readonly Studio Studio;
        public readonly StudioInstall StudioInstall;
        // False when Windows cannot show the website in a window. Then the browser does.
        public bool HasPanel { get; private set; }
        public Texts Texts { get; private set; }
        public Website Website { get; private set; }
        // Null when no website is linked.
        public Worker Worker { get; private set; }
        public bool WasUnlinked { get; private set; }
        public bool IsLinking { get; private set; }
        // Why linking did not work the last time (LinkRefusedException), or "no-internet".
        public string LinkProblem { get; private set; }

        public Tray(Settings settings, string folder, bool isPortable)
        {
            this.folder = folder;
            HasPanel = PanelWindow.IsAvailable(folder);
            Settings = settings;
            IsPortable = isPortable;
            Texts = new Texts(settings.IsBangla);
            Studio = new Studio(settings.StudioPath, settings.StudioPort);
            StudioInstall = new StudioInstall(folder, Studio);
            screen = new WindowsFormsSynchronizationContext();

            open.Click += delegate { ShowWindow(); };
            openComputer.Click += delegate { ShowComputer(); };
            openSite.Click += delegate { OpenSite("/"); };
            quit.Click += delegate { Quit(); };
            ContextMenuStrip menu = new ContextMenuStrip();
            menu.Items.AddRange(new ToolStripItem[] { open, openComputer, openSite, new ToolStripSeparator(), quit });
            icon = new NotifyIcon { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath), ContextMenuStrip = menu, Visible = true };
            icon.MouseClick += delegate(object sender, MouseEventArgs e)
            {
                if (e.Button == MouseButtons.Left) ShowWindow();
            };
            icon.BalloonTipClicked += delegate { ShowWindow(); };

            StartWorker();
            ShowTexts();
        }

        // ---- The windows

        public void ShowWindow()
        {
            if (!HasPanel)
            {
                ShowComputer();
                return;
            }
            if (panel == null || panel.IsDisposed) panel = new PanelWindow(this, folder);
            panel.Show();
            if (panel.WindowState == FormWindowState.Minimized) panel.WindowState = FormWindowState.Normal;
            panel.Activate();
        }

        public void ReopenPanel()
        {
            if (panel != null) panel.Dispose();
            ShowWindow();
        }

        // It works without one: with the browser, and a code to link.
        public void PanelFailed()
        {
            HasPanel = false;
            openComputer.Visible = false;
            if (panel != null) panel.Dispose();
            ShowComputer();
        }

        // How the connection, VoiceStudio and the folders are doing, also without the internet.
        public void ShowComputer()
        {
            if (window == null || window.IsDisposed) window = new MainWindow(this);
            window.ShowState();
            window.Show();
            if (window.WindowState == FormWindowState.Minimized) window.WindowState = FormWindowState.Normal;
            window.Activate();
        }

        public void ShowWindowFromOutside()
        {
            screen.Post(delegate { ShowWindow(); }, null);
        }

        public void QuitFromOutside()
        {
            screen.Post(delegate { Quit(); }, null);
        }

        // Without a website there is nothing to do next to the clock.
        public void WindowClosed()
        {
            bool isOpen = (panel != null && !panel.IsDisposed) || (window != null && window.Visible);
            if (isOpen) return;
            if (Worker == null)
            {
                Quit();
                return;
            }
            if (hasSaidWhereItIs) return;
            hasSaidWhereItIs = true;
            icon.ShowBalloonTip(5000, App.Name, Texts.StillHere, ToolTipIcon.None);
        }

        public void UseLanguage(bool isBangla)
        {
            if (Settings.IsBangla == isBangla) return;
            Settings.IsBangla = isBangla;
            Settings.Save();
            Texts = new Texts(Settings.IsBangla);
            ShowTexts();
        }

        void ShowTexts()
        {
            open.Text = Texts.Open;
            openComputer.Text = Texts.ThisComputer;
            openComputer.Visible = HasPanel;
            openSite.Text = Texts.OpenSite;
            quit.Text = Texts.Quit;
            Refresh();
        }

        public void Refresh()
        {
            screen.Post(delegate { RefreshNow(); }, null);
        }

        void RefreshNow()
        {
            bool isBusy = (Worker != null && Worker.IsBusy) || StudioInstall.IsRunning;
            // Windows must not fall asleep halfway through a text.
            if (isBusy != isKeptAwake)
            {
                isKeptAwake = isBusy;
                SetThreadExecutionState(isBusy ? Continuous | SystemRequired : Continuous);
            }
            string state = Worker == null ? Texts.LinkTitle : Worker.IsConnected == false ? Texts.NotConnected : isBusy ? Texts.Working : Texts.Connected;
            // Windows takes no more than 63 letters.
            string hint = App.Name + ": " + state;
            icon.Text = hint.Length > 63 ? hint.Substring(0, 63) : hint;
            if (window != null && window.Visible) window.ShowState();
            if (panel != null && !panel.IsDisposed) panel.Tell();
        }

        public void OpenSite(string path)
        {
            using (Process.Start(new ProcessStartInfo(Settings.Site + path) { UseShellExecute = true })) { }
        }

        // ---- The website

        void StartWorker()
        {
            if (Settings.Token == null) return;
            Website = new Website(Settings.Site, Settings.Token);
            Worker worker = new Worker(Website, Studio, new SharedFiles(Settings), StudioInstall);
            Worker = worker;
            worker.Changed += Refresh;
            worker.Unlinked += delegate
            {
                screen.Post(delegate
                {
                    // Not when it was linked again in the meantime.
                    if (Worker == worker) Forget(true);
                }, null);
            };
            worker.Start();
        }

        // A page that opens anew does not have to show what went wrong on an earlier one.
        public void ForgetLinkProblem()
        {
            if (!IsLinking) LinkProblem = null;
        }

        // The code comes from the website, for the account that is signed in there.
        public async Task LinkAsync(string site, string code)
        {
            if (IsLinking) return;
            IsLinking = true;
            LinkProblem = null;
            RefreshNow();
            string token = null;
            try
            {
                token = await Task.Run(delegate { return Website.LinkAsync(site, code, Environment.MachineName); });
            }
            catch (LinkRefusedException refused)
            {
                LinkProblem = refused.Problem;
            }
            catch (Exception error)
            {
                Log.Write("Linking did not work", error);
                LinkProblem = "no-internet";
            }
            IsLinking = false;
            if (token != null) Linked(site, token);
            RefreshNow();
        }

        void Linked(string site, string token)
        {
            Website former = Website;
            if (Worker != null) Worker.Dispose();
            // Another account may belong to somebody else.
            if (Settings.Site != site || UserOf(Settings.Token) != UserOf(token)) Settings.Folders = new string[0];
            Settings.Site = site;
            Settings.Token = token;
            Settings.Save();
            WasUnlinked = false;
            StartWorker();
            if (panel != null && !panel.IsDisposed) panel.FollowSite();
            if (former != null) Leave(former);
        }

        static string UserOf(string token)
        {
            return token == null ? null : token.Split('.')[0];
        }

        // Without this, the account would go on showing a computer that never answers.
        public static async void Leave(Website website)
        {
            try
            {
                await Task.Run(new Func<Task>(website.UnlinkAsync));
            }
            catch (Exception error)
            {
                // The user can still disconnect it there.
                Log.Write("The website could not be told", error);
            }
        }

        // What a page of this website may know. The id is not a secret, the token is.
        public Dictionary<string, object> DescribeForPage(string site)
        {
            Dictionary<string, object> state = new Dictionary<string, object>();
            state["type"] = "state";
            bool isLinked = Settings.Token != null && Settings.Site == site;
            state["computerId"] = isLinked ? Settings.Token.Split('.')[1] : null;
            state["folders"] = isLinked ? new SharedFiles(Settings).Describe() : new List<Dictionary<string, object>>();
            state["isLinking"] = IsLinking;
            state["problem"] = LinkProblem;
            // Null when it is only being tried and not installed.
            state["startsWithWindows"] = IsPortable ? (bool?)null : Installation.StartsWithWindows;
            return state;
        }

        public void StartWithWindows(bool isOn)
        {
            if (!IsPortable) Installation.StartsWithWindows = isOn;
            Refresh();
        }

        public void Forget(bool byWebsite)
        {
            if (Worker != null) Worker.Dispose();
            Worker = null;
            Website = null;
            WasUnlinked = byWebsite;
            Settings.Token = null;
            // The next website may belong to somebody else.
            Settings.Folders = new string[0];
            Settings.Save();
            RefreshNow();
        }

        // ---- Shared folders

        // Only here, at the computer itself, can a folder be added.
        public void ChooseFolder(IWin32Window owner)
        {
            if (isChoosing || Worker == null || Settings.Folders.Length >= SharedFiles.MaxFolders) return;
            isChoosing = true;
            try
            {
                AskForFolder(owner);
            }
            finally
            {
                isChoosing = false;
            }
        }

        void AskForFolder(IWin32Window owner)
        {
            using (FolderBrowserDialog dialog = new FolderBrowserDialog { Description = Texts.FilesHint, ShowNewFolderButton = true })
            {
                if (dialog.ShowDialog(owner) != DialogResult.OK) return;
                string chosen = SharedFiles.Clean(dialog.SelectedPath);
                if (SharedFiles.IsTooMuch(chosen))
                {
                    MessageBox.Show(owner, Texts.TooMuch, App.Name, MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }
                if (Array.Exists(Settings.Folders, delegate(string other) { return other.Equals(chosen, StringComparison.OrdinalIgnoreCase); })) return;
                List<string> next = new List<string>(Settings.Folders);
                next.Add(chosen);
                Share(next.ToArray());
            }
        }

        public void StopSharing(string id)
        {
            Share(Array.FindAll(Settings.Folders, delegate(string other) { return SharedFiles.ToId(other) != id; }));
        }

        void Share(string[] folders)
        {
            Settings.Folders = folders;
            Settings.Save();
            if (Worker != null) Worker.LookAgain();
            // Later, because the button that was pressed may go away.
            Refresh();
        }

        void Quit()
        {
            if (Worker != null) Worker.Dispose();
            icon.Visible = false;
            if (window != null) window.CloseForGood();
            if (panel != null) panel.Dispose();
            ExitThread();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) icon.Dispose();
            base.Dispose(disposing);
        }
    }
}
