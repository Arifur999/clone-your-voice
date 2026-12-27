using System;
using System.Drawing;
using System.Net.Http;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace VoiceTtsHelper
{
    sealed class MainWindow : Form
    {
        const int WindowWidth = 420;

        readonly Tray tray;
        bool isClosingForGood;
        bool isLinking;
        string problem;

        readonly Column page = new Column(18);
        readonly Line appName = new Line { Text = "Voice TTS" };
        readonly AppButton language = new AppButton(false);

        readonly Column linkPage = new Column(14);
        readonly Line linkTitle = new Line();
        readonly Line linkHint = new Line { ForeColor = Look.Muted };
        readonly AppField code = new AppField();
        readonly Line siteLabel = new Line();
        readonly AppField site = new AppField();
        readonly Line linkProblem = new Line { ForeColor = Look.Destructive };
        readonly AppButton link = new AppButton(true);

        readonly Column linkedPage = new Column(14);
        readonly Dot dot = new Dot();
        readonly Line connection = new Line();
        readonly Line siteName = new Line { ForeColor = Look.Muted };
        readonly Line doing = new Line();
        readonly Line studioTitle = new Line { Text = "VoiceStudio" };
        readonly Line studioState = new Line { ForeColor = Look.Muted };
        readonly Bar studioBar = new Bar();
        readonly AppButton studioButton = new AppButton(false);
        readonly CheckBox startWithWindows = new CheckBox { Cursor = Cursors.Hand };
        readonly AppButton openSite = new AppButton(false);
        readonly AppButton unlink = new AppButton(false);
        readonly Line newVersion = new Line { ForeColor = Look.Primary, Cursor = Cursors.Hand };
        readonly Line closeHint = new Line { ForeColor = Look.Muted };

        public MainWindow(Tray tray)
        {
            this.tray = tray;
            Text = App.Name;
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            AutoScaleMode = AutoScaleMode.None;
            BackColor = Color.White;
            ForeColor = Look.Foreground;
            FormBorderStyle = FormBorderStyle.FixedSingle;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;

            code.Box.CharacterCasing = CharacterCasing.Upper;
            code.Box.TextAlign = HorizontalAlignment.Center;
            code.Box.MaxLength = 20;
            code.ShowExample("ABCD-2345");
            site.Box.Text = tray.Settings.Site.Replace("https://", "");

            linkPage.Controls.AddRange(new Control[] { linkTitle, linkHint, code, siteLabel, site, linkProblem, link });

            Column names = new Column(2);
            names.Controls.AddRange(new Control[] { connection, siteName });
            Card studio = new Card();
            studio.Controls.AddRange(new Control[] { studioTitle, studioState, studioBar, new Row(null, studioButton) });
            linkedPage.Controls.AddRange(new Control[] { new Row(names, dot, names), doing, studio, startWithWindows, new Row(null, openSite, unlink), newVersion, closeHint });

            page.Padding = new Padding(Look.Size(24), Look.Size(18), Look.Size(24), Look.Size(24));
            page.Controls.AddRange(new Control[] { new Row(appName, new Logo(), appName, language), linkPage, linkedPage });
            Controls.Add(page);

            language.Click += delegate { tray.ChangeLanguage(); };
            link.Click += delegate { Link(); };
            AcceptButton = link;
            studioButton.Click += delegate { UseStudioButton(); };
            openSite.Click += delegate { tray.OpenSite("/"); };
            unlink.Click += delegate { Unlink(); };
            newVersion.Click += delegate { tray.OpenSite("/local"); };
            startWithWindows.Checked = !tray.IsPortable && Installation.StartsWithWindows;
            startWithWindows.CheckedChanged += delegate { Installation.StartsWithWindows = startWithWindows.Checked; };
            Column.Show(startWithWindows, !tray.IsPortable);
        }

        // ---- What is on it now

        public void ShowState()
        {
            Texts texts = tray.Texts;
            bool isBangla = tray.Settings.IsBangla;
            Font normal = Look.Text(isBangla, 14, FontStyle.Regular);
            Font strong = Look.Text(isBangla, 15, FontStyle.Bold);
            Font = normal;
            linkTitle.Font = Look.Text(isBangla, 18, FontStyle.Bold);
            appName.Font = strong;
            connection.Font = strong;
            studioTitle.Font = strong;
            siteLabel.Font = Look.Text(isBangla, 13, FontStyle.Regular);
            closeHint.Font = newVersion.Font = Look.Text(isBangla, 13, FontStyle.Regular);
            code.Box.Font = new Font("Consolas", Look.Size(24), FontStyle.Bold, GraphicsUnit.Pixel);
            language.Text = texts.OtherLanguage;
            // Each language is written in its own font.
            language.Font = Look.Text(!isBangla, 13, FontStyle.Regular);

            Worker worker = tray.Worker;
            Column.Show(linkPage, worker == null);
            Column.Show(linkedPage, worker != null);
            if (worker == null) ShowLinkPage(texts);
            else ShowLinkedPage(texts, worker);

            int width = Look.Size(WindowWidth);
            int height = page.GetPreferredSize(new Size(width, 0)).Height;
            page.SetBounds(0, 0, width, height);
            if (ClientSize != new Size(width, height)) ClientSize = new Size(width, height);
            LayoutAll(page);
        }

        static void LayoutAll(Control parent)
        {
            parent.PerformLayout();
            foreach (Control child in parent.Controls) LayoutAll(child);
            parent.Invalidate();
        }

        void ShowLinkPage(Texts texts)
        {
            linkTitle.Text = texts.LinkTitle;
            linkHint.Text = texts.LinkHint;
            code.Box.AccessibleName = texts.Code;
            siteLabel.Text = texts.Site;
            site.Box.AccessibleName = texts.Site;
            link.Text = isLinking ? texts.Linking : texts.Link;
            link.Enabled = !isLinking;
            linkProblem.Text = problem ?? (tray.WasUnlinked ? texts.WasUnlinked : "");
            Column.Show(linkProblem, linkProblem.Text.Length > 0);
        }

        void ShowLinkedPage(Texts texts, Worker worker)
        {
            bool isLost = worker.IsConnected == false;
            dot.ForeColor = worker.IsConnected == true ? Look.Primary : isLost ? Look.Destructive : Look.Border;
            connection.Text = worker.IsConnected == null ? texts.Connecting : isLost ? texts.NotConnected : texts.Connected;
            siteName.Text = tray.Settings.Site.Substring(tray.Settings.Site.IndexOf("://", StringComparison.Ordinal) + 3);

            string power = worker.StudioPower;
            doing.Text = isLost ? texts.TriesAgain : worker.IsBusy ? texts.Working : texts.Waiting;
            Column.Show(doing, isLost || worker.IsBusy || power == Power.On || power == Power.Off);

            StudioDownload download = tray.StudioDownload;
            bool isMissing = power == Power.Missing;
            studioState.Text = !isMissing ? texts.Studio(power)
                : download.IsRunning ? texts.Downloading(download.Percent)
                : download.IsOpened ? texts.StudioOpened
                : download.HasFailed ? texts.StudioFailed
                : texts.Studio(power);
            Column.Show(studioBar, isMissing && download.IsRunning);
            studioBar.Percent = download.Percent;
            studioButton.IsPrimary = isMissing;
            studioButton.Text = isMissing ? texts.DownloadStudio : texts.OpenStudio;
            Column.Show(studioButton.Parent, power != null && !download.IsRunning && !(isMissing && download.IsOpened));

            startWithWindows.Text = texts.StartWithWindows;
            openSite.Text = texts.OpenSite;
            unlink.Text = texts.Unlink;
            newVersion.Text = texts.GetNewVersion;
            Column.Show(newVersion, worker.HasNewVersion);
            closeHint.Text = texts.CloseHint;
        }

        // ---- What its buttons do

        async void Link()
        {
            Texts texts = tray.Texts;
            string address = Website.ReadAddress(site.Box.Text);
            problem = code.Box.Text.Trim().Length == 0 ? texts.NoCode : address == null ? texts.NoSite : null;
            isLinking = problem == null;
            ShowState();
            if (!isLinking) return;

            string token = null;
            try
            {
                string typed = code.Box.Text;
                token = await Task.Run(delegate { return Website.LinkAsync(address, typed, Environment.MachineName); });
            }
            catch (LinkRefusedException refused)
            {
                problem = tray.Texts.Refusal(refused.Problem);
            }
            catch (Exception error)
            {
                Log.Write("Linking did not work", error);
                problem = tray.Texts.NoInternet;
            }
            isLinking = false;
            if (token != null)
            {
                code.Box.Clear();
                tray.Linked(address, token);
            }
            ShowState();
        }

        async void Unlink()
        {
            if (MessageBox.Show(this, tray.Texts.AskUnlink, App.Name, MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return;
            Website website = tray.Website;
            tray.Forget(false);
            if (website == null) return;
            try
            {
                await Task.Run(new Func<Task>(website.UnlinkAsync));
            }
            catch (Exception error)
            {
                // The website shows that it does not answer, and the user can disconnect it there.
                Log.Write("The website could not be told", error);
            }
        }

        async void UseStudioButton()
        {
            if (tray.Worker != null && tray.Worker.StudioPower == Power.Missing) await tray.StudioDownload.RunAsync(tray.Website, tray.Refresh);
            else tray.Studio.OpenWindow();
            if (tray.Worker != null) tray.Worker.LookAgain();
        }

        // ---- Closing it

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!isClosingForGood && e.CloseReason != CloseReason.WindowsShutDown)
            {
                e.Cancel = true;
                Hide();
                tray.WindowClosed();
            }
            base.OnFormClosing(e);
        }

        public void CloseForGood()
        {
            isClosingForGood = true;
            Close();
        }
    }
}
