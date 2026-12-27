using System;
using System.Drawing;
using System.Windows.Forms;

namespace VoiceTtsHelper
{
    // This computer: the connection, VoiceStudio and the shared folders. The panel shows them too,
    // but this window also works without the internet.
    sealed class MainWindow : Form
    {
        const int WindowWidth = 420;

        readonly Tray tray;
        bool isClosingForGood;
        // What is wrong with what was typed.
        string problem;
        string shownFolders;

        // Scrolls when the screen is too small for all of it.
        readonly Panel view = new Panel { Dock = DockStyle.Fill, AutoScroll = true };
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
        readonly Card filesCard = new Card();
        readonly Line filesTitle = new Line();
        readonly Line filesHint = new Line { ForeColor = Look.Muted };
        readonly Column folders = new Column(8);
        readonly AppButton chooseFolder = new AppButton(false);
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
            filesCard.Controls.AddRange(new Control[] { filesTitle, filesHint, folders, new Row(null, chooseFolder) });
            linkedPage.Controls.AddRange(new Control[] { new Row(names, dot, names), doing, studio, filesCard, startWithWindows, new Row(null, openSite, unlink), newVersion, closeHint });

            page.Padding = new Padding(Look.Size(24), Look.Size(18), Look.Size(24), Look.Size(24));
            page.Controls.AddRange(new Control[] { new Row(appName, new Logo(), appName, language), linkPage, linkedPage });
            view.Controls.Add(page);
            Controls.Add(view);

            language.Click += delegate { tray.UseLanguage(!tray.Settings.IsBangla); };
            link.Click += delegate { Link(); };
            AcceptButton = link;
            studioButton.Click += delegate { UseStudioButton(); };
            chooseFolder.Click += delegate { tray.ChooseFolder(this); };
            openSite.Click += delegate
            {
                if (tray.HasPanel) tray.ShowWindow();
                else tray.OpenSite("/");
            };
            unlink.Click += delegate { Unlink(); };
            newVersion.Click += delegate { tray.OpenSite("/local/link"); };
            startWithWindows.Checked = !tray.IsPortable && Installation.StartsWithWindows;
            startWithWindows.CheckedChanged += delegate { tray.StartWithWindows(startWithWindows.Checked); };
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
            studioTitle.Font = filesTitle.Font = strong;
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
            FitScreen(width, height);
            // Where it was scrolled to.
            page.SetBounds(0, view.AutoScrollPosition.Y, width, height);
            page.ArrangeAll();
        }

        void FitScreen(int width, int height)
        {
            Rectangle screen = (Visible ? Screen.FromControl(this) : Screen.FromPoint(MousePosition)).WorkingArea;
            int room = screen.Height - SizeFromClientSize(Size.Empty).Height;
            Size size = height > room ? new Size(width + SystemInformation.VerticalScrollBarWidth, room) : new Size(width, height);
            if (ClientSize != size) ClientSize = size;
            // It grows downwards when a folder is added.
            if (Visible && WindowState == FormWindowState.Normal && Bottom > screen.Bottom) Top = Math.Max(screen.Top, screen.Bottom - Height);
        }

        void ShowLinkPage(Texts texts)
        {
            linkTitle.Text = texts.LinkTitle;
            linkHint.Text = texts.LinkHint;
            code.Box.AccessibleName = texts.Code;
            siteLabel.Text = texts.Site;
            site.Box.AccessibleName = texts.Site;
            link.Text = tray.IsLinking ? texts.Linking : texts.Link;
            link.Enabled = !tray.IsLinking;
            linkProblem.Text = problem ?? (tray.LinkProblem != null ? texts.Refusal(tray.LinkProblem) : tray.WasUnlinked ? texts.WasUnlinked : "");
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

            StudioInstall install = tray.StudioInstall;
            bool isMissing = power == Power.Missing;
            int? percent = install.Percent;
            studioState.Text = install.IsRunning ? (percent == null ? texts.Installing : texts.Downloading(percent.Value))
                : isMissing && install.HasFailed ? texts.StudioFailed
                : texts.Studio(power);
            Column.Show(studioBar, install.IsRunning && percent != null);
            studioBar.Percent = percent ?? 0;
            studioButton.IsPrimary = isMissing || power == Power.Setup;
            studioButton.Text = isMissing ? texts.DownloadStudio : texts.OpenStudio;
            Column.Show(studioButton.Parent, power != null && !install.IsRunning);

            filesTitle.Text = texts.FilesTitle;
            filesHint.Text = texts.FilesHint;
            ShowFolders(texts);
            chooseFolder.Text = texts.ChooseFolder;
            Column.Show(chooseFolder.Parent, tray.Settings.Folders.Length < SharedFiles.MaxFolders);

            startWithWindows.Text = texts.StartWithWindows;
            openSite.Text = tray.HasPanel ? texts.OpenPanel : texts.OpenSite;
            unlink.Text = texts.Unlink;
            newVersion.Text = texts.GetNewVersion;
            Column.Show(newVersion, worker.HasNewVersion);
            closeHint.Text = texts.CloseHint;
        }

        void ShowFolders(Texts texts)
        {
            string shown = texts.RemoveFolder + string.Join("|", tray.Settings.Folders);
            Column.Show(folders, tray.Settings.Folders.Length > 0);
            if (shown == shownFolders) return;
            shownFolders = shown;

            Control[] former = new Control[folders.Controls.Count];
            folders.Controls.CopyTo(former, 0);
            folders.Controls.Clear();
            foreach (Control row in former) row.Dispose();
            foreach (string folder in tray.Settings.Folders)
            {
                string path = folder;
                Line name = new Line { Text = path, IsPath = true };
                AppButton remove = new AppButton(false) { Text = texts.RemoveFolder, AccessibleName = texts.RemoveFolder + " " + path };
                remove.Click += delegate { tray.StopSharing(SharedFiles.ToId(path)); };
                folders.Controls.Add(new Row(name, name, remove));
            }
        }

        // ---- What its buttons do

        async void Link()
        {
            string address = Website.ReadAddress(site.Box.Text);
            problem = code.Box.Text.Trim().Length == 0 ? tray.Texts.NoCode : address == null ? tray.Texts.NoSite : null;
            if (problem == null) await tray.LinkAsync(address, code.Box.Text);
            if (tray.Worker != null) code.Box.Clear();
            if (!IsDisposed) ShowState();
        }

        void Unlink()
        {
            if (MessageBox.Show(this, tray.Texts.AskUnlink, App.Name, MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return;
            Website website = tray.Website;
            tray.Forget(false);
            if (website != null) Tray.Leave(website);
        }

        void UseStudioButton()
        {
            if (tray.Worker == null) return;
            if (tray.Worker.StudioPower == Power.Missing) tray.Worker.InstallStudio();
            else tray.Studio.OpenWindow();
            tray.Worker.LookAgain();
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
