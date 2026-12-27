using System;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace VoiceTtsHelper
{
    // The helper itself: an icon next to the clock, a window that can be closed, and the worker.
    sealed class Tray : ApplicationContext
    {
        const uint Continuous = 0x80000000;
        const uint SystemRequired = 0x00000001;

        [DllImport("kernel32.dll")]
        static extern uint SetThreadExecutionState(uint state);

        readonly SynchronizationContext screen;
        readonly NotifyIcon icon;
        readonly ToolStripMenuItem open = new ToolStripMenuItem();
        readonly ToolStripMenuItem openSite = new ToolStripMenuItem();
        readonly ToolStripMenuItem quit = new ToolStripMenuItem();
        MainWindow window;
        bool hasSaidWhereItIs;
        bool isKeptAwake;

        public readonly Settings Settings;
        public readonly bool IsPortable;
        public readonly Studio Studio;
        public readonly StudioDownload StudioDownload;
        public Texts Texts { get; private set; }
        public Website Website { get; private set; }
        // Null when no website is linked.
        public Worker Worker { get; private set; }
        public bool WasUnlinked { get; private set; }

        public Tray(Settings settings, string folder, bool isPortable)
        {
            Settings = settings;
            IsPortable = isPortable;
            Texts = new Texts(settings.IsBangla);
            Studio = new Studio(settings.StudioPath, settings.StudioPort);
            StudioDownload = new StudioDownload(folder);
            screen = new WindowsFormsSynchronizationContext();

            open.Click += delegate { ShowWindow(); };
            openSite.Click += delegate { OpenSite("/"); };
            quit.Click += delegate { Quit(); };
            ContextMenuStrip menu = new ContextMenuStrip();
            menu.Items.AddRange(new ToolStripItem[] { open, openSite, new ToolStripSeparator(), quit });
            icon = new NotifyIcon { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath), ContextMenuStrip = menu, Visible = true };
            icon.MouseClick += delegate(object sender, MouseEventArgs e)
            {
                if (e.Button == MouseButtons.Left) ShowWindow();
            };
            icon.BalloonTipClicked += delegate { ShowWindow(); };

            StartWorker();
            ShowTexts();
        }

        // ---- The window

        public void ShowWindow()
        {
            if (window == null) window = new MainWindow(this);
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
            if (Worker == null)
            {
                Quit();
                return;
            }
            if (hasSaidWhereItIs) return;
            hasSaidWhereItIs = true;
            icon.ShowBalloonTip(5000, App.Name, Texts.StillHere, ToolTipIcon.None);
        }

        public void ChangeLanguage()
        {
            Settings.IsBangla = !Settings.IsBangla;
            Settings.Save();
            Texts = new Texts(Settings.IsBangla);
            ShowTexts();
        }

        void ShowTexts()
        {
            open.Text = Texts.Open;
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
            bool isBusy = Worker != null && Worker.IsBusy;
            // Windows must not fall asleep halfway through a text.
            if (isBusy != isKeptAwake)
            {
                isKeptAwake = isBusy;
                SetThreadExecutionState(isBusy ? Continuous | SystemRequired : Continuous);
            }
            if (Worker != null && Worker.StudioPower != null && Worker.StudioPower != Power.Missing) StudioDownload.CleanUp();
            string state = Worker == null ? Texts.LinkTitle : Worker.IsConnected == false ? Texts.NotConnected : isBusy ? Texts.Working : Texts.Connected;
            // Windows takes no more than 63 letters.
            string hint = App.Name + ": " + state;
            icon.Text = hint.Length > 63 ? hint.Substring(0, 63) : hint;
            if (window != null && window.Visible) window.ShowState();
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
            Worker = new Worker(Website, Studio);
            Worker.Changed += Refresh;
            Worker.Unlinked += delegate { screen.Post(delegate { Forget(true); }, null); };
            Worker.Start();
        }

        public void Linked(string site, string token)
        {
            Settings.Site = site;
            Settings.Token = token;
            Settings.Save();
            WasUnlinked = false;
            StartWorker();
            Refresh();
        }

        public void Forget(bool byWebsite)
        {
            if (Worker != null) Worker.Dispose();
            Worker = null;
            Website = null;
            WasUnlinked = byWebsite;
            Settings.Token = null;
            Settings.Save();
            RefreshNow();
        }

        void Quit()
        {
            if (Worker != null) Worker.Dispose();
            icon.Visible = false;
            if (window != null) window.CloseForGood();
            ExitThread();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) icon.Dispose();
            base.Dispose(disposing);
        }
    }
}
