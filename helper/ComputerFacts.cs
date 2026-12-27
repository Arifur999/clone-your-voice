using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using Microsoft.Win32;

namespace VoiceTtsHelper
{
    // What decides which voice models this computer can run.
    static class ComputerFacts
    {
        const double Gb = 1024.0 * 1024 * 1024;

        [StructLayout(LayoutKind.Sequential)]
        struct MemoryStatus
        {
            public uint Length;
            public uint Load;
            public ulong Total, Free, TotalPage, FreePage, TotalVirtual, FreeVirtual, FreeExtended;
        }

        [DllImport("kernel32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        static extern bool GlobalMemoryStatusEx(ref MemoryStatus status);

        public static Dictionary<string, object> Read()
        {
            Dictionary<string, object> facts = new Dictionary<string, object>();
            facts["system"] = "windows";
            facts["processor"] = Try(ReadProcessor);
            facts["threads"] = Environment.ProcessorCount;
            facts["memoryGb"] = Try(ReadMemory);
            facts["gpu"] = Try(ReadCard);
            // VoiceStudio keeps its models in the user's folder.
            facts["freeDiskGb"] = Try(delegate { return ToGb(new DriveInfo(Path.GetPathRoot(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile))).AvailableFreeSpace); });
            return facts;
        }

        static object Try(Func<object> read)
        {
            try
            {
                return read();
            }
            catch (Exception)
            {
                return null;
            }
        }

        static object ToGb(double bytes)
        {
            return Math.Round(bytes / Gb, 1);
        }

        static object ReadProcessor()
        {
            using (RegistryKey key = Registry.LocalMachine.OpenSubKey(@"HARDWARE\DESCRIPTION\System\CentralProcessor\0"))
            {
                return Regex.Replace(((string)key.GetValue("ProcessorNameString")).Trim(), @"\s+", " ");
            }
        }

        static object ReadMemory()
        {
            MemoryStatus status = new MemoryStatus { Length = (uint)Marshal.SizeOf(typeof(MemoryStatus)) };
            return GlobalMemoryStatusEx(ref status) ? ToGb(status.Total) : null;
        }

        // The registry has the real memory of a card. Windows' usual answer stops at 4 GB.
        static object ReadCard()
        {
            string best = null;
            long most = -1;
            using (RegistryKey cards = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}"))
            {
                foreach (string number in cards.GetSubKeyNames())
                {
                    if (!Regex.IsMatch(number, @"^\d+$")) continue;
                    using (RegistryKey card = cards.OpenSubKey(number))
                    {
                        string name = card.GetValue("DriverDesc") as string;
                        if (name == null) continue;
                        object size = card.GetValue("HardwareInformation.qwMemorySize");
                        long bytes = size is long ? (long)size : 0;
                        if (bytes <= most) continue;
                        most = bytes;
                        best = name;
                    }
                }
            }
            if (best == null) return null;
            Dictionary<string, object> found = new Dictionary<string, object>();
            found["name"] = best;
            found["memoryGb"] = most > 0 ? ToGb(most) : null;
            return found;
        }
    }
}
