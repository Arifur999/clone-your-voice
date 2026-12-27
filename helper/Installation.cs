using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace VoiceTtsHelper
{
    // Puts the program in a folder of its own, for this Windows user only, and takes it away again.
    static class Installation
    {
        // What it was called at first. Its folders and its place in Windows keep that name, so a new
        // version still finds the settings of an old one.
        const string FirstName = "Voice TTS Helper";
        const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
        const string UninstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\VoiceTtsHelper";
        static readonly TimeSpan QuitTimeout = TimeSpan.FromSeconds(10);

        static readonly string LocalFolder = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        static readonly string ProgramFolder = Path.Combine(LocalFolder, "Programs", FirstName);
        static readonly string Program = Path.Combine(ProgramFolder, FirstName + ".exe");
        static readonly string StartMenu = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
        static readonly string Shortcut = Path.Combine(StartMenu, App.Name + ".lnk");
        static readonly string FirstShortcut = Path.Combine(StartMenu, FirstName + ".lnk");

        public static readonly string DataFolder = Path.Combine(LocalFolder, FirstName);

        static string ThisProgram
        {
            get { return Assembly.GetExecutingAssembly().Location; }
        }

        public static bool IsInstalledHere
        {
            get { return string.Equals(ThisProgram, Program, StringComparison.OrdinalIgnoreCase); }
        }

        public static string QuitSignal(string name)
        {
            return name + ".Quit";
        }

        public static void InstallAndOpen()
        {
            try
            {
                QuitRunning();
                Directory.CreateDirectory(ProgramFolder);
                CopyProgram();
                WriteUninstallEntry();
                WriteShortcut();
                using (Process.Start(new ProcessStartInfo(Program) { UseShellExecute = false })) { }
            }
            catch (Exception error)
            {
                Log.Write("It could not be installed", error);
                Texts texts = new Texts(Settings.Load(DataFolder).IsBangla);
                MessageBox.Show(texts.NotInstalled + Environment.NewLine + Environment.NewLine + error.Message, App.Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        // An older one that is still running keeps its file locked.
        static void QuitRunning()
        {
            EventWaitHandle quit;
            if (EventWaitHandle.TryOpenExisting(App.MainQuitSignal, out quit))
            {
                using (quit) quit.Set();
            }
            foreach (Process other in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(Program)))
            {
                using (other)
                {
                    if (other.Id != Process.GetCurrentProcess().Id && IsProgram(other)) other.WaitForExit((int)QuitTimeout.TotalMilliseconds);
                }
            }
        }

        static bool IsProgram(Process process)
        {
            try
            {
                return string.Equals(process.MainModule.FileName, Program, StringComparison.OrdinalIgnoreCase);
            }
            catch (Exception)
            {
                return false;
            }
        }

        static void CopyProgram()
        {
            for (int tries = 1; ; tries += 1)
            {
                try
                {
                    // Written anew, so Windows does not see it as a file from the internet every time.
                    File.WriteAllBytes(Program, File.ReadAllBytes(ThisProgram));
                    return;
                }
                catch (IOException)
                {
                    if (tries == 10) throw;
                    Thread.Sleep(500);
                }
            }
        }

        static void WriteUninstallEntry()
        {
            using (RegistryKey key = Registry.CurrentUser.CreateSubKey(UninstallKey))
            {
                key.SetValue("DisplayName", App.Name);
                key.SetValue("DisplayVersion", App.Version.ToString(3));
                key.SetValue("DisplayIcon", Program);
                key.SetValue("Publisher", "Voice TTS");
                key.SetValue("InstallLocation", ProgramFolder);
                key.SetValue("UninstallString", "\"" + Program + "\" --uninstall");
                key.SetValue("NoModify", 1);
                key.SetValue("NoRepair", 1);
            }
        }

        static void WriteShortcut()
        {
            try
            {
                File.Delete(FirstShortcut);
                Type shellType = Type.GetTypeFromProgID("WScript.Shell");
                object shell = Activator.CreateInstance(shellType);
                object link = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { Shortcut });
                link.GetType().InvokeMember("TargetPath", BindingFlags.SetProperty, null, link, new object[] { Program });
                link.GetType().InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, link, new object[] { ProgramFolder });
                link.GetType().InvokeMember("Save", BindingFlags.InvokeMethod, null, link, null);
            }
            catch (Exception error)
            {
                // Some companies turn this part of Windows off. It works without a shortcut too.
                Log.Write("The shortcut could not be made", error);
            }
        }

        public static bool StartsWithWindows
        {
            get
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(RunKey)) return key != null && key.GetValue(FirstName) != null;
            }
            set
            {
                using (RegistryKey key = Registry.CurrentUser.CreateSubKey(RunKey))
                {
                    if (value) key.SetValue(FirstName, "\"" + Program + "\" --background");
                    else key.DeleteValue(FirstName, false);
                }
            }
        }

        // The part of Windows that shows the panel lets go of its files a moment after the app closed.
        static void DeleteData()
        {
            for (int tries = 1; Directory.Exists(DataFolder); tries += 1)
            {
                try
                {
                    Directory.Delete(DataFolder, true);
                }
                catch (Exception)
                {
                    if (tries == 20) return;
                    Thread.Sleep(500);
                }
            }
        }

        public static void Uninstall(Settings settings)
        {
            Texts texts = new Texts(settings.IsBangla);
            if (MessageBox.Show(texts.AskUninstall, App.Name, MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return;
            QuitRunning();
            if (settings.Token != null)
            {
                try
                {
                    new Website(settings.Site, settings.Token).UnlinkAsync().Wait();
                }
                catch (Exception error)
                {
                    // The website shows that it does not answer, and the user can disconnect it there.
                    Log.Write("The website could not be told", error);
                }
            }
            StartsWithWindows = false;
            File.Delete(Shortcut);
            DeleteData();
            Registry.CurrentUser.DeleteSubKeyTree(UninstallKey, false);
            // A program cannot delete itself while it runs, so Windows does it a moment later.
            string later = "/c ping -n 4 127.0.0.1 >nul & del \"" + Program + "\" & rmdir \"" + ProgramFolder + "\"";
            using (Process.Start(new ProcessStartInfo("cmd.exe", later) { UseShellExecute = false, CreateNoWindow = true, WorkingDirectory = LocalFolder })) { }
        }
    }
}
