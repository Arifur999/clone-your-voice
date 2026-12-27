using System;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.Versioning;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("Voice TTS")]
[assembly: AssemblyDescription("Voice TTS")]
[assembly: AssemblyProduct("Voice TTS")]
[assembly: AssemblyCopyright("MIT licence, github.com/Arifur999/clone-your-voice")]
// The website knows the newest one from src/lib/computer/helperVersion.ts.
[assembly: AssemblyVersion("1.1.0.0")]
[assembly: AssemblyFileVersion("1.1.0.0")]
// Without this Windows would give it the network rules of an old program.
[assembly: TargetFramework(".NETFramework,Version=v4.8", FrameworkDisplayName = ".NET Framework 4.8")]

namespace VoiceTtsHelper
{
    static class App
    {
        public const string Name = "Voice TTS";
        const string Id = "VoiceTtsHelper";

        public static Version Version
        {
            get { return Assembly.GetExecutingAssembly().GetName().Version; }
        }

        // Started normally it installs itself first. Other ways to start it:
        //   --background         without its window, when Windows starts
        //   --uninstall          from the list of programs in Windows
        //   --portable <folder>  keeps everything in that folder and installs nothing, for trying it
        [STAThread]
        static void Main(string[] arguments)
        {
            Embedded.Prepare();
            Run(arguments);
        }

        static void Run(string[] arguments)
        {
            string command = arguments.Length > 0 ? arguments[0] : "";
            string portable = command == "--portable" && arguments.Length > 1 ? Path.GetFullPath(arguments[1]) : null;
            string folder = portable ?? Installation.DataFolder;
            Log.Open(folder);
            AppDomain.CurrentDomain.UnhandledException += delegate(object sender, UnhandledExceptionEventArgs problem)
            {
                Exception error = problem.ExceptionObject as Exception;
                if (error != null) Log.Write("It stopped", error);
            };

            // The rest goes on without it, and nobody has to read a window full of code.
            Application.ThreadException += delegate(object sender, ThreadExceptionEventArgs problem) { Log.Write("Something in the window went wrong", problem.Exception); };

            // Two answers may be on their way while it asks for more work.
            ServicePointManager.DefaultConnectionLimit = 16;
            ServicePointManager.Expect100Continue = false;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            if (command == "--uninstall")
            {
                Installation.Uninstall(Settings.Load(folder));
                return;
            }
            if (portable == null && !Installation.IsInstalledHere)
            {
                Installation.InstallAndOpen();
                return;
            }

            string name = portable == null ? Id : Id + portable.ToLowerInvariant().GetHashCode();
            bool isFirst;
            using (EventWaitHandle show = new EventWaitHandle(false, EventResetMode.AutoReset, name + ".Show", out isFirst))
            {
                // It is already there, next to the clock.
                if (!isFirst)
                {
                    show.Set();
                    return;
                }
                using (EventWaitHandle quit = new EventWaitHandle(false, EventResetMode.AutoReset, Installation.QuitSignal(name)))
                using (Tray tray = new Tray(Settings.Load(folder), folder, portable != null))
                {
                    if (command != "--background") tray.ShowWindow();
                    Listen(show, tray.ShowWindowFromOutside);
                    Listen(quit, tray.QuitFromOutside);
                    Application.Run(tray);
                }
            }
        }

        static void Listen(EventWaitHandle signal, Action act)
        {
            ThreadPool.RegisterWaitForSingleObject(signal, delegate { act(); }, null, Timeout.Infinite, false);
        }

        public static string MainQuitSignal
        {
            get { return Installation.QuitSignal(Id); }
        }
    }
}
