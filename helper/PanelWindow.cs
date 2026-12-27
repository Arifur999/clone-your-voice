using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace VoiceTtsHelper
{
    // The website in a window of its own, so the app and the website always have the same panel.
    // What only this computer can do, the page asks for with a message (src/lib/desktop/bridge.ts).
    sealed class PanelWindow : Form
    {
        readonly Tray tray;
        readonly string folder;
        readonly WebView2 view = new WebView2 { Dock = DockStyle.Fill };
        readonly Column lostPage = new Column(14);
        readonly Line lostTitle = new Line();
        readonly Line lostHint = new Line { ForeColor = Look.Muted };
        readonly AppButton tryAgain = new AppButton(true);
        // Tries by itself as well, for when the internet comes back.
        readonly Timer retry = new Timer { Interval = 10000 };
        // The website that is open. It is another one after linking with an address of one's own.
        string site;
        string told;

        public PanelWindow(Tray tray, string folder)
        {
            this.tray = tray;
            this.folder = folder;
            Text = App.Name;
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            AutoScaleMode = AutoScaleMode.None;
            BackColor = Color.White;
            StartPosition = FormStartPosition.CenterScreen;
            Rectangle screen = Screen.PrimaryScreen.WorkingArea;
            Size = new Size(Math.Min(Look.Size(1360), screen.Width), Math.Min(Look.Size(860), screen.Height));
            MinimumSize = new Size(Math.Min(Look.Size(400), screen.Width), Math.Min(Look.Size(560), screen.Height));

            lostPage.Controls.AddRange(new Control[] { lostTitle, lostHint, new Row(null, tryAgain) });
            lostPage.Visible = false;
            tryAgain.Click += delegate { GoTo(tray.Settings.Site); };
            retry.Tick += delegate { GoTo(tray.Settings.Site); };
            Controls.Add(lostPage);
            Controls.Add(view);
        }

        // False on a computer without the part of Windows that shows websites. Windows 11 has it.
        public static bool IsAvailable(string folder)
        {
            try
            {
                CoreWebView2Environment.SetLoaderDllFolderPath(Embedded.SaveLoader(folder));
                return !string.IsNullOrEmpty(CoreWebView2Environment.GetAvailableBrowserVersionString());
            }
            catch (Exception error)
            {
                Log.Write("Windows cannot show a website in the app", error);
                return false;
            }
        }

        protected override async void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            try
            {
                CoreWebView2Environment environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(folder, "panel"), null);
                await view.EnsureCoreWebView2Async(environment);
            }
            catch (Exception error)
            {
                if (IsDisposed) return;
                Log.Write("The panel could not be opened", error);
                tray.PanelFailed();
                return;
            }
            if (IsDisposed) return;
            CoreWebView2 page = view.CoreWebView2;
            page.Settings.AreDevToolsEnabled = false;
            page.Settings.AreHostObjectsAllowed = false;
            page.Settings.IsStatusBarEnabled = false;
            page.NavigationStarting += StayOnWebsite;
            page.NavigationCompleted += ShowWhetherItCame;
            page.NewWindowRequested += OpenOutside;
            page.WebMessageReceived += Receive;
            page.ProcessFailed += Recover;
            GoTo(tray.Settings.Site);
        }

        void GoTo(string address)
        {
            site = address;
            told = null;
            retry.Stop();
            if (view.CoreWebView2 != null) view.CoreWebView2.Navigate(site + "/");
        }

        // ---- Only the website itself

        bool IsWebsite(string address)
        {
            Uri uri;
            return Uri.TryCreate(address, UriKind.Absolute, out uri) && uri.GetLeftPart(UriPartial.Authority).Equals(site, StringComparison.OrdinalIgnoreCase);
        }

        void StayOnWebsite(object sender, CoreWebView2NavigationStartingEventArgs e)
        {
            if (IsWebsite(e.Uri)) return;
            e.Cancel = true;
            if (e.IsUserInitiated || e.IsRedirected) OpenInBrowser(e.Uri);
        }

        void OpenOutside(object sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            e.Handled = true;
            if (e.IsUserInitiated) OpenInBrowser(e.Uri);
        }

        static void OpenInBrowser(string address)
        {
            Uri uri;
            if (!Uri.TryCreate(address, UriKind.Absolute, out uri) || (uri.Scheme != "https" && uri.Scheme != "http")) return;
            using (Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true })) { }
        }

        void ShowWhetherItCame(object sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            // A link that was opened in the browser instead, or another click in the meantime.
            if (e.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled || e.WebErrorStatus == CoreWebView2WebErrorStatus.ConnectionAborted) return;
            // A page that says what is wrong has a number. Only without one is there no website.
            bool isLost = !e.IsSuccess && e.HttpStatusCode == 0;
            if (isLost) Log.Write("The panel did not come: " + e.WebErrorStatus);
            view.Visible = !isLost;
            lostPage.Visible = isLost;
            retry.Enabled = isLost;
            ShowTexts();
        }

        void Recover(object sender, CoreWebView2ProcessFailedEventArgs e)
        {
            Log.Write("The panel stopped: " + e.ProcessFailedKind);
            if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) BeginInvoke(new Action(tray.ReopenPanel));
            else if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) view.CoreWebView2.Reload();
        }

        public void ShowTexts()
        {
            bool isBangla = tray.Settings.IsBangla;
            lostTitle.Font = Look.Text(isBangla, 18, FontStyle.Bold);
            lostHint.Font = tryAgain.Font = Look.Text(isBangla, 14, FontStyle.Regular);
            lostTitle.Text = tray.Texts.NotConnected;
            lostHint.Text = tray.Texts.PanelLost;
            tryAgain.Text = tray.Texts.TryAgain;
            PlaceLostPage();
        }

        void PlaceLostPage()
        {
            int width = Math.Min(Look.Size(420), ClientSize.Width - Look.Size(40));
            int height = lostPage.GetPreferredSize(new Size(width, 0)).Height;
            lostPage.SetBounds((ClientSize.Width - width) / 2, Math.Max(0, (ClientSize.Height - height) / 2), width, height);
            lostPage.ArrangeAll();
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            if (lostPage.Visible) PlaceLostPage();
        }

        // ---- Messages

        void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (!IsWebsite(e.Source)) return;
            Dictionary<string, object> message;
            try
            {
                message = Json.ReadObject(e.WebMessageAsJson);
            }
            catch (Exception)
            {
                return;
            }
            // Later, because a window that asks something must not open while the page waits here.
            BeginInvoke(new Action(delegate { Obey(message); }));
        }

        async void Obey(Dictionary<string, object> message)
        {
            switch (Json.Text(message, "type"))
            {
                case "hello":
                    told = null;
                    tray.ForgetLinkProblem();
                    break;
                case "look":
                    if (tray.Worker != null) tray.Worker.LookAgain();
                    break;
                case "language":
                    tray.UseLanguage(Json.Text(message, "language") == "bn");
                    break;
                case "link":
                    await tray.LinkAsync(site, Json.Text(message, "code") ?? "");
                    break;
                case "choose-folder":
                    tray.ChooseFolder(this);
                    break;
                case "remove-folder":
                    tray.StopSharing(Json.Text(message, "id"));
                    break;
                case "start-with-windows":
                    tray.StartWithWindows(Json.Flag(message, "isOn"));
                    break;
            }
            if (!IsDisposed) Tell();
        }

        // The page only hears what changed.
        public void Tell()
        {
            if (view.CoreWebView2 == null || !IsWebsite(view.CoreWebView2.Source)) return;
            string state = Json.Write(tray.DescribeForPage(site));
            if (state == told) return;
            told = state;
            view.CoreWebView2.PostWebMessageAsJson(state);
        }

        // After linking with another website.
        public void FollowSite()
        {
            if (site != null && site != tray.Settings.Site) GoTo(tray.Settings.Site);
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            base.OnFormClosed(e);
            retry.Dispose();
            // It takes much memory, and opens again in a second.
            Dispose();
            if (e.CloseReason == CloseReason.UserClosing) tray.WindowClosed();
        }
    }
}
