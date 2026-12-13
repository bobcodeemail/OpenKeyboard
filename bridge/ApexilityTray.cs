using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Win32.SafeHandles;

namespace OpenKeyboard
{
    public class HidDeviceInfo
    {
        public string path;
        public int vendorId;
        public int productId;
        public int versionNumber;
        public string productName;
        public string manufacturer;
        public int usagePage;
        public int usage;
        public int inputReportLength;
        public int outputReportLength;
        public int featureReportLength;
    }

    public static class NativeHid
    {
        private const uint DIGCF_PRESENT = 0x00000002;
        private const uint DIGCF_DEVICEINTERFACE = 0x00000010;
        private const uint GENERIC_READ = 0x80000000;
        private const uint GENERIC_WRITE = 0x40000000;
        private const uint FILE_SHARE_READ = 0x00000001;
        private const uint FILE_SHARE_WRITE = 0x00000002;
        private const uint OPEN_EXISTING = 3;
        private const uint FILE_FLAG_OVERLAPPED = 0x40000000;

        [StructLayout(LayoutKind.Sequential)]
        private struct SP_DEVICE_INTERFACE_DATA
        {
            public uint cbSize;
            public Guid InterfaceClassGuid;
            public uint Flags;
            public IntPtr Reserved;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct HIDD_ATTRIBUTES
        {
            public uint Size;
            public ushort VendorID;
            public ushort ProductID;
            public ushort VersionNumber;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct HIDP_CAPS
        {
            public ushort Usage;
            public ushort UsagePage;
            public ushort InputReportByteLength;
            public ushort OutputReportByteLength;
            public ushort FeatureReportByteLength;
            [MarshalAs(UnmanagedType.ByValArray, SizeConst = 17)]
            public ushort[] Reserved;
            public ushort NumberLinkCollectionNodes;
            public ushort NumberInputButtonCaps;
            public ushort NumberInputValueCaps;
            public ushort NumberInputDataIndices;
            public ushort NumberOutputButtonCaps;
            public ushort NumberOutputValueCaps;
            public ushort NumberOutputDataIndices;
            public ushort NumberFeatureButtonCaps;
            public ushort NumberFeatureValueCaps;
            public ushort NumberFeatureDataIndices;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct OVERLAPPED
        {
            public IntPtr Internal;
            public IntPtr InternalHigh;
            public uint Offset;
            public uint OffsetHigh;
            public IntPtr hEvent;
        }

        [DllImport("hid.dll", SetLastError = true)]
        private static extern void HidD_GetHidGuid(out Guid hidGuid);

        [DllImport("setupapi.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern IntPtr SetupDiGetClassDevs(ref Guid classGuid, IntPtr enumerator, IntPtr hwndParent, uint flags);

        [DllImport("setupapi.dll", SetLastError = true)]
        private static extern bool SetupDiEnumDeviceInterfaces(IntPtr deviceInfoSet, IntPtr deviceInfoData, ref Guid interfaceClassGuid, uint memberIndex, ref SP_DEVICE_INTERFACE_DATA deviceInterfaceData);

        [DllImport("setupapi.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool SetupDiGetDeviceInterfaceDetail(IntPtr deviceInfoSet, ref SP_DEVICE_INTERFACE_DATA deviceInterfaceData, IntPtr deviceInterfaceDetailData, uint deviceInterfaceDetailDataSize, out uint requiredSize, IntPtr deviceInfoData);

        [DllImport("setupapi.dll", SetLastError = true)]
        private static extern bool SetupDiDestroyDeviceInfoList(IntPtr deviceInfoSet);

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern SafeFileHandle CreateFile(string lpFileName, uint dwDesiredAccess, uint dwShareMode, IntPtr lpSecurityAttributes, uint dwCreationDisposition, uint dwFlagsAndAttributes, IntPtr hTemplateFile);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool WriteFile(SafeFileHandle hFile, byte[] lpBuffer, uint nNumberOfBytesToWrite, out uint lpNumberOfBytesWritten, IntPtr lpOverlapped);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool WriteFile(SafeFileHandle hFile, byte[] lpBuffer, uint nNumberOfBytesToWrite, out uint lpNumberOfBytesWritten, ref OVERLAPPED lpOverlapped);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool ReadFile(SafeFileHandle hFile, byte[] lpBuffer, uint nNumberOfBytesToRead, out uint lpNumberOfBytesRead, ref OVERLAPPED lpOverlapped);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool GetOverlappedResult(SafeFileHandle hFile, ref OVERLAPPED lpOverlapped, out uint lpNumberOfBytesTransferred, bool bWait);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool CancelIo(SafeFileHandle hFile);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr CreateEvent(IntPtr lpEventAttributes, bool bManualReset, bool bInitialState, string lpName);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern uint WaitForSingleObject(IntPtr hHandle, uint dwMilliseconds);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool CloseHandle(IntPtr hObject);

        [DllImport("hid.dll", SetLastError = true)]
        private static extern bool HidD_GetAttributes(SafeFileHandle hidDeviceObject, ref HIDD_ATTRIBUTES attributes);

        [DllImport("hid.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool HidD_GetProductString(SafeFileHandle hidDeviceObject, StringBuilder buffer, uint bufferLength);

        [DllImport("hid.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool HidD_GetManufacturerString(SafeFileHandle hidDeviceObject, StringBuilder buffer, uint bufferLength);

        [DllImport("hid.dll", SetLastError = true)]
        private static extern bool HidD_GetPreparsedData(SafeFileHandle hidDeviceObject, out IntPtr preparsedData);

        [DllImport("hid.dll", SetLastError = true)]
        private static extern bool HidD_FreePreparsedData(IntPtr preparsedData);

        [DllImport("hid.dll", SetLastError = true)]
        private static extern int HidP_GetCaps(IntPtr preparsedData, out HIDP_CAPS capabilities);

        [DllImport("hid.dll", SetLastError = true)]
        private static extern bool HidD_SetFeature(SafeFileHandle hidDeviceObject, byte[] lpReportBuffer, uint reportBufferLength);

        [DllImport("hid.dll", SetLastError = true)]
        private static extern bool HidD_GetFeature(SafeFileHandle hidDeviceObject, byte[] lpReportBuffer, uint reportBufferLength);

        [DllImport("hid.dll", SetLastError = true)]
        private static extern bool HidD_SetOutputReport(SafeFileHandle hidDeviceObject, byte[] lpReportBuffer, uint reportBufferLength);

        [DllImport("user32.dll")]
        private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

        private const uint KEYEVENTF_KEYUP = 0x0002;

        private static readonly object GKeyLock = new object();
        private static Thread GKeyThread = null;
        private static volatile bool GKeyRunning = false;
        private static string GKeyDevicePath = "";
        public static volatile int LastGKeyMask = 0;
        public static int[] GKeyBindings = new int[] { 0x0068, 0x0069, 0x006A, 0x006B, 0x006C, 0x006D }; // F13..F18

        private static string GetGKeyConfigPath()
        {
            string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "OpenKeyboard");
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
            return Path.Combine(dir, "corsair_gkeys.json");
        }

        public static void LoadGKeyBindings()
        {
            try
            {
                string p = GetGKeyConfigPath();
                if (!File.Exists(p)) return;
                var ser = new JavaScriptSerializer();
                var arr = ser.Deserialize<int[]>(File.ReadAllText(p, Encoding.UTF8));
                if (arr != null && arr.Length == 6)
                {
                    lock (GKeyLock) { Array.Copy(arr, GKeyBindings, 6); }
                }
            }
            catch { }
        }

        public static void SaveGKeyBindings(int[] nextBindings)
        {
            if (nextBindings == null || nextBindings.Length != 6) return;
            lock (GKeyLock) { Array.Copy(nextBindings, GKeyBindings, 6); }
            try
            {
                var ser = new JavaScriptSerializer();
                File.WriteAllText(GetGKeyConfigPath(), ser.Serialize(nextBindings), Encoding.UTF8);
            }
            catch { }
        }

        private static byte QmkKeycodeToWinVk(int kc)
        {
            if (kc >= 0x04 && kc <= 0x1D) return (byte)('A' + (kc - 0x04));
            if (kc >= 0x1E && kc <= 0x26) return (byte)('1' + (kc - 0x1E));
            if (kc == 0x27) return (byte)'0';
            if (kc == 0x28) return 0x0D; // Enter
            if (kc == 0x29) return 0x1B; // Escape
            if (kc == 0x2A) return 0x08; // Backspace
            if (kc == 0x2B) return 0x09; // Tab
            if (kc == 0x2C) return 0x20; // Space
            if (kc == 0x2D) return 0xBD; // -
            if (kc == 0x2E) return 0xBB; // =
            if (kc == 0x2F) return 0xDB; // [
            if (kc == 0x30) return 0xDD; // ]
            if (kc == 0x31) return 0xDC; // \
            if (kc == 0x33) return 0xBA; // ;
            if (kc == 0x34) return 0xDE; // '
            if (kc == 0x35) return 0xC0; // `
            if (kc == 0x36) return 0xBC; // ,
            if (kc == 0x37) return 0xBE; // .
            if (kc == 0x38) return 0xBF; // /
            if (kc == 0x39) return 0x14; // CapsLock
            if (kc >= 0x3A && kc <= 0x45) return (byte)(0x70 + (kc - 0x3A)); // F1..F12
            if (kc >= 0x68 && kc <= 0x73) return (byte)(0x7C + (kc - 0x68)); // F13..F24
            if (kc == 0x46) return 0x2C; // PrintScreen
            if (kc == 0x47) return 0x91; // ScrollLock
            if (kc == 0x48) return 0x13; // Pause
            if (kc == 0x49) return 0x2D; // Insert
            if (kc == 0x4A) return 0x24; // Home
            if (kc == 0x4B) return 0x21; // PageUp
            if (kc == 0x4C) return 0x2E; // Delete
            if (kc == 0x4D) return 0x23; // End
            if (kc == 0x4E) return 0x22; // PageDown
            if (kc == 0x4F) return 0x27; // Right
            if (kc == 0x50) return 0x25; // Left
            if (kc == 0x51) return 0x28; // Down
            if (kc == 0x52) return 0x26; // Up
            if (kc == 0x7F || kc == 0xA8) return 0xAD; // Mute
            if (kc == 0x80 || kc == 0xA9) return 0xAF; // VolUp
            if (kc == 0x81 || kc == 0xAA) return 0xAE; // VolDown
            if (kc == 0xAE) return 0xB3; // Play/Pause
            if (kc == 0xAB) return 0xB0; // Next Track
            if (kc == 0xAC) return 0xB1; // Prev Track
            if (kc == 0xE0) return 0xA2; // LCtrl
            if (kc == 0xE1) return 0xA0; // LShift
            if (kc == 0xE2) return 0xA4; // LAlt
            if (kc == 0xE3) return 0x5B; // LWin
            if (kc == 0xE4) return 0xA3; // RCtrl
            if (kc == 0xE5) return 0xA1; // RShift
            if (kc == 0xE6) return 0xA5; // RAlt
            if (kc == 0xE7) return 0x5C; // RWin
            return 0;
        }

        public static void StopGKeyListener()
        {
            Thread toJoin = null;
            lock (GKeyLock)
            {
                GKeyRunning = false;
                GKeyDevicePath = "";
                toJoin = GKeyThread;
                GKeyThread = null;
            }
            if (toJoin != null && toJoin.IsAlive) toJoin.Join(350);
            LastGKeyMask = 0;
        }

        public static void StartCorsairGKeyListener(string devicePath)
        {
            if (string.IsNullOrEmpty(devicePath)) return;
            lock (GKeyLock)
            {
                if (GKeyRunning && string.Equals(GKeyDevicePath, devicePath, StringComparison.OrdinalIgnoreCase))
                    return;
            }
            StopGKeyListener();
            LoadGKeyBindings();

            lock (GKeyLock)
            {
                GKeyRunning = true;
                GKeyDevicePath = devicePath;
                GKeyThread = new Thread(() =>
                {
                    int prevMask = 0;
                    byte[] inBuf = new byte[65];
                    try
                    {
                        using (var handle = CreateFile(devicePath, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, FILE_FLAG_OVERLAPPED, IntPtr.Zero))
                        {
                            if (handle.IsInvalid) return;
                            IntPtr ev = CreateEvent(IntPtr.Zero, true, false, null);
                            try
                            {
                                while (GKeyRunning)
                                {
                                    Array.Clear(inBuf, 0, inBuf.Length);
                                    var ov = new OVERLAPPED();
                                    ov.hEvent = ev;
                                    uint readBytes = 0;
                                    bool ok = ReadFile(handle, inBuf, (uint)inBuf.Length, out readBytes, ref ov);
                                    if (!ok)
                                    {
                                        uint wait = WaitForSingleObject(ev, 200);
                                        if (wait == 0)
                                        {
                                            GetOverlappedResult(handle, ref ov, out readBytes, false);
                                            ok = true;
                                        }
                                        else
                                        {
                                            CancelIo(handle);
                                        }
                                    }
                                    if (!ok || readBytes < 18) continue;

                                    int off = (inBuf[0] == 0x03) ? 1 : (inBuf[0] == 0x00 && inBuf[1] == 0x03 ? 2 : -1);
                                    if (off < 0 || off + 15 >= readBytes) continue;

                                    int mask = inBuf[off + 15] & 0x3F;
                                    LastGKeyMask = mask;
                                    int changed = mask ^ prevMask;
                                    if (changed != 0)
                                    {
                                        for (int g = 0; g < 6; g++)
                                        {
                                            int bit = 1 << g;
                                            if ((changed & bit) == 0) continue;
                                            int kc;
                                            lock (GKeyLock) { kc = GKeyBindings[g]; }
                                            byte vk = QmkKeycodeToWinVk(kc);
                                            if (vk == 0) continue;
                                            bool down = (mask & bit) != 0;
                                            keybd_event(vk, 0, down ? 0u : KEYEVENTF_KEYUP, UIntPtr.Zero);
                                        }
                                        prevMask = mask;
                                    }
                                }
                            }
                            finally { if (ev != IntPtr.Zero) CloseHandle(ev); }
                        }
                    }
                    catch { }
                });
                GKeyThread.IsBackground = true;
                GKeyThread.Start();
            }
        }

        private static readonly object RgbLock = new object();
        private static Thread RgbThread = null;
        private static volatile bool RgbRunning = false;
        public static volatile string ActiveRgbMode = "Idle";
        public static volatile string LastDeviceName = "Waiting for browser...";
        public static event Action StatusChanged;

        private static void NotifyStatus()
        {
            var cb = StatusChanged;
            if (cb != null) cb();
        }

        public static void StopRgbAnimation()
        {
            Thread toJoin = null;
            lock (RgbLock)
            {
                RgbRunning = false;
                toJoin = RgbThread;
                RgbThread = null;
            }
            if (toJoin != null && toJoin.IsAlive) toJoin.Join(400);
            ActiveRgbMode = "Idle";
            NotifyStatus();
        }

        private static void HslToRgb(double h, double s, double l, out byte r, out byte g, out byte b)
        {
            h = ((h % 360.0) + 360.0) % 360.0;
            double c = (1.0 - Math.Abs(2.0 * l - 1.0)) * s;
            double x = c * (1.0 - Math.Abs((h / 60.0) % 2.0 - 1.0));
            double m = l - c / 2.0;
            double r1 = 0, g1 = 0, b1 = 0;
            if (h < 60) { r1 = c; g1 = x; }
            else if (h < 120) { r1 = x; g1 = c; }
            else if (h < 180) { g1 = c; b1 = x; }
            else if (h < 240) { g1 = x; b1 = c; }
            else if (h < 300) { r1 = x; b1 = c; }
            else { r1 = c; b1 = x; }
            r = (byte)Math.Max(0, Math.Min(255, (int)Math.Round((r1 + m) * 255.0)));
            g = (byte)Math.Max(0, Math.Min(255, (int)Math.Round((g1 + m) * 255.0)));
            b = (byte)Math.Max(0, Math.Min(255, (int)Math.Round((b1 + m) * 255.0)));
        }

        public static void StartRgbAnimation(string devicePath, string mode, int brightness, int speed, byte pr, byte pg, byte pb, byte[] hidCodes, double[] colPositions)
        {
            StopRgbAnimation();
            double bright = Math.Max(0, Math.Min(100, brightness)) / 100.0;
            double spd = Math.Max(10, Math.Min(100, speed));
            int count = Math.Min(hidCodes.Length, 120);

            lock (RgbLock)
            {
                RgbRunning = true;
                ActiveRgbMode = mode + " (25 FPS)";
                NotifyStatus();

                RgbThread = new Thread(() =>
                {
                    double phase = 0.0;
                    byte[] report = new byte[513];
                    try
                    {
                        using (var handle = CreateFile(devicePath, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, 0, IntPtr.Zero))
                        {
                            if (handle.IsInvalid) return;
                            while (RgbRunning)
                            {
                                Array.Clear(report, 0, report.Length);
                                report[0] = 0x00;
                                report[1] = 0x40;
                                report[2] = (byte)count;
                                phase += 0.035 + spd * 0.0018;

                                for (int i = 0; i < count; i++)
                                {
                                    byte r = pr, g = pg, b = pb;
                                    double col = colPositions[i];
                                    if (mode == "wave")
                                    {
                                        HslToRgb(col * 22.0 + phase * 45.0, 0.95, 0.54, out r, out g, out b);
                                    }
                                    else if (mode == "breathe")
                                    {
                                        double pulse = 0.20 + 0.80 * (0.5 + 0.5 * Math.Sin(phase * 1.8));
                                        r = (byte)(pr * pulse);
                                        g = (byte)(pg * pulse);
                                        b = (byte)(pb * pulse);
                                    }
                                    else if (mode == "orange_pulse")
                                    {
                                        double wave = 0.25 + 0.75 * (0.5 + 0.5 * Math.Sin(phase * 2.2 - col * 0.45));
                                        r = (byte)(255 * wave);
                                        g = (byte)(85 * wave);
                                        b = 0;
                                    }
                                    int off = 3 + i * 4;
                                    report[off] = hidCodes[i];
                                    report[off + 1] = (byte)Math.Max(0, Math.Min(255, (int)Math.Round(r * bright)));
                                    report[off + 2] = (byte)Math.Max(0, Math.Min(255, (int)Math.Round(g * bright)));
                                    report[off + 3] = (byte)Math.Max(0, Math.Min(255, (int)Math.Round(b * bright)));
                                }

                                if (!HidD_SetFeature(handle, report, (uint)report.Length)) break;
                                Thread.Sleep(40);
                            }
                        }
                    }
                    catch { }
                    finally
                    {
                        if (!RgbRunning) { ActiveRgbMode = "Idle"; NotifyStatus(); }
                    }
                });
                RgbThread.IsBackground = true;
                RgbThread.Start();
            }
        }

        private static bool WriteOutput65(SafeFileHandle handle, byte[] pkt65)
        {
            uint written = 0;
            if (WriteFile(handle, pkt65, (uint)pkt65.Length, out written, IntPtr.Zero)) return true;
            return HidD_SetOutputReport(handle, pkt65, (uint)pkt65.Length);
        }

        public static void StartCorsairRgbAnimation(string devicePath, int pid, string mode, int brightness, int speed, byte pr, byte pg, byte pb, byte sr, byte sg, byte sb, int[] ledIndices, double[] colPositions)
        {
            StopRgbAnimation();
            double bright = Math.Max(0, Math.Min(100, brightness)) / 100.0;
            double spd = Math.Max(10, Math.Min(100, speed));
            int count = ledIndices.Length;
            int tailLen = (pid == 0x1B2D || pid == 0x1B82 || pid == 0x1B11) ? 48 : 24;

            lock (RgbLock)
            {
                RgbRunning = true;
                ActiveRgbMode = mode + " (Corsair 22 FPS)";
                NotifyStatus();

                RgbThread = new Thread(() =>
                {
                    double phase = 0.0;
                    byte[] red = new byte[168];
                    byte[] grn = new byte[168];
                    byte[] blu = new byte[168];
                    byte[] pkt = new byte[65];
                    try
                    {
                        using (var handle = CreateFile(devicePath, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, 0, IntPtr.Zero))
                        {
                            if (handle.IsInvalid) return;
                            while (RgbRunning)
                            {
                                Array.Clear(red, 0, 168);
                                Array.Clear(grn, 0, 168);
                                Array.Clear(blu, 0, 168);
                                phase += 0.038 + spd * 0.0020;

                                for (int i = 0; i < count; i++)
                                {
                                    int idx = ledIndices[i];
                                    if (idx < 0 || idx >= 168) continue;
                                    double col = colPositions[i];
                                    byte r = pr, g = pg, b = pb;
                                    if (mode == "wave")
                                    {
                                        HslToRgb(col * 18.0 + phase * 45.0, 0.95, 0.54, out r, out g, out b);
                                    }
                                    else if (mode == "breathe")
                                    {
                                        double pulse = 0.16 + 0.84 * (0.5 + 0.5 * Math.Sin(phase * 1.8));
                                        r = (byte)(pr * pulse);
                                        g = (byte)(pg * pulse);
                                        b = (byte)(pb * pulse);
                                    }
                                    else if (mode == "cyberpunk")
                                    {
                                        if (col >= 8.0) { r = sr; g = sg; b = sb; }
                                    }
                                    else if (mode == "orange_pulse")
                                    {
                                        double wave = 0.20 + 0.80 * (0.5 + 0.5 * Math.Sin(phase * 2.2 - col * 0.42));
                                        r = (byte)(255 * wave);
                                        g = (byte)(85 * wave);
                                        b = 0;
                                    }
                                    red[idx] = (byte)Math.Max(0, Math.Min(255, (int)Math.Round(r * bright)));
                                    grn[idx] = (byte)Math.Max(0, Math.Min(255, (int)Math.Round(g * bright)));
                                    blu[idx] = (byte)Math.Max(0, Math.Min(255, (int)Math.Round(b * bright)));
                                }

                                byte[][] chans = new byte[][] { red, grn, blu };
                                for (int ch = 0; ch < 3 && RgbRunning; ch++)
                                {
                                    byte[] arr = chans[ch];
                                    // Stream chunk 1 (0..59)
                                    Array.Clear(pkt, 0, 65);
                                    pkt[1] = 0x7F; pkt[2] = 1; pkt[3] = 60;
                                    Array.Copy(arr, 0, pkt, 5, 60);
                                    if (!WriteOutput65(handle, pkt)) { RgbRunning = false; break; }

                                    // Stream chunk 2 (60..119)
                                    Array.Clear(pkt, 0, 65);
                                    pkt[1] = 0x7F; pkt[2] = 2; pkt[3] = 60;
                                    Array.Copy(arr, 60, pkt, 5, 60);
                                    if (!WriteOutput65(handle, pkt)) { RgbRunning = false; break; }

                                    // Stream chunk 3 (120..120+tailLen-1)
                                    Array.Clear(pkt, 0, 65);
                                    pkt[1] = 0x7F; pkt[2] = 3; pkt[3] = (byte)tailLen;
                                    Array.Copy(arr, 120, pkt, 5, tailLen);
                                    if (!WriteOutput65(handle, pkt)) { RgbRunning = false; break; }

                                    // Submit channel (07 28 ch+1 03 finish)
                                    Array.Clear(pkt, 0, 65);
                                    pkt[1] = 0x07; pkt[2] = 0x28; pkt[3] = (byte)(ch + 1); pkt[4] = 3; pkt[5] = (byte)(ch == 2 ? 2 : 1);
                                    if (!WriteOutput65(handle, pkt)) { RgbRunning = false; break; }
                                }

                                Thread.Sleep(45);
                            }
                        }
                    }
                    catch { }
                    finally
                    {
                        if (!RgbRunning) { ActiveRgbMode = "Idle"; NotifyStatus(); }
                    }
                });
                RgbThread.IsBackground = true;
                RgbThread.Start();
            }
        }

        public static List<HidDeviceInfo> EnumerateDevices(int filterVendorId)
        {
            var results = new List<HidDeviceInfo>();
            Guid hidGuid;
            HidD_GetHidGuid(out hidGuid);

            IntPtr devInfo = SetupDiGetClassDevs(ref hidGuid, IntPtr.Zero, IntPtr.Zero, DIGCF_PRESENT | DIGCF_DEVICEINTERFACE);
            if (devInfo == new IntPtr(-1)) return results;

            try
            {
                uint index = 0;
                while (true)
                {
                    var ifData = new SP_DEVICE_INTERFACE_DATA();
                    ifData.cbSize = (uint)Marshal.SizeOf(typeof(SP_DEVICE_INTERFACE_DATA));
                    if (!SetupDiEnumDeviceInterfaces(devInfo, IntPtr.Zero, ref hidGuid, index, ref ifData)) break;
                    index++;

                    uint reqSize = 0;
                    SetupDiGetDeviceInterfaceDetail(devInfo, ref ifData, IntPtr.Zero, 0, out reqSize, IntPtr.Zero);
                    if (reqSize == 0) continue;

                    IntPtr detailBuf = Marshal.AllocHGlobal((int)reqSize);
                    try
                    {
                        Marshal.WriteInt32(detailBuf, IntPtr.Size == 8 ? 8 : 6);
                        if (!SetupDiGetDeviceInterfaceDetail(devInfo, ref ifData, detailBuf, reqSize, out reqSize, IntPtr.Zero)) continue;

                        string devicePath = Marshal.PtrToStringUni(IntPtr.Add(detailBuf, 4));
                        if (string.IsNullOrEmpty(devicePath)) continue;

                        using (var handle = CreateFile(devicePath, 0, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, 0, IntPtr.Zero))
                        {
                            if (handle.IsInvalid) continue;
                            var attrs = new HIDD_ATTRIBUTES();
                            attrs.Size = (uint)Marshal.SizeOf(typeof(HIDD_ATTRIBUTES));
                            if (!HidD_GetAttributes(handle, ref attrs)) continue;
                            if (filterVendorId > 0 && attrs.VendorID != filterVendorId) continue;

                            var prodSb = new StringBuilder(256);
                            var mfgSb = new StringBuilder(256);
                            HidD_GetProductString(handle, prodSb, (uint)(prodSb.Capacity * 2));
                            HidD_GetManufacturerString(handle, mfgSb, (uint)(mfgSb.Capacity * 2));

                            int usagePage = 0, usage = 0, inLen = 0, outLen = 0, featLen = 0;
                            IntPtr ppData;
                            if (HidD_GetPreparsedData(handle, out ppData))
                            {
                                try
                                {
                                    HIDP_CAPS caps;
                                    if (HidP_GetCaps(ppData, out caps) == 0x00110000)
                                    {
                                        usagePage = caps.UsagePage;
                                        usage = caps.Usage;
                                        inLen = caps.InputReportByteLength;
                                        outLen = caps.OutputReportByteLength;
                                        featLen = caps.FeatureReportByteLength;
                                    }
                                }
                                finally { HidD_FreePreparsedData(ppData); }
                            }

                            var info = new HidDeviceInfo
                            {
                                path = devicePath,
                                vendorId = attrs.VendorID,
                                productId = attrs.ProductID,
                                versionNumber = attrs.VersionNumber,
                                productName = prodSb.ToString(),
                                manufacturer = mfgSb.ToString(),
                                usagePage = usagePage,
                                usage = usage,
                                inputReportLength = inLen,
                                outputReportLength = outLen,
                                featureReportLength = featLen
                            };
                            results.Add(info);
                            if ((usagePage == 0xFFC0 || usagePage == 0xFFC2 || usagePage == 0xFFFF || usagePage == 0xFF60 || usagePage == 0xFF54) && !string.IsNullOrEmpty(info.productName))
                            {
                                LastDeviceName = info.productName;
                                NotifyStatus();
                            }
                        }
                    }
                    finally { Marshal.FreeHGlobal(detailBuf); }
                }
            }
            finally { SetupDiDestroyDeviceInfoList(devInfo); }

            return results;
        }

        public static byte[] ReadFullProfile(string devicePath, byte slot, int totalLength)
        {
            StopRgbAnimation();
            using (var handle = CreateFile(devicePath, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, 0, IntPtr.Zero))
            {
                if (handle.IsInvalid)
                    throw new Exception("Could not open HID interface (Win32 error " + Marshal.GetLastWin32Error() + "). Close any other keyboard software if running.");

                byte[] full = new byte[totalLength];
                byte[] req = new byte[513];
                byte[] resp = new byte[513];
                int off = 0;
                while (off < totalLength)
                {
                    int reqOff = (off == 0) ? 0 : (off - 1);
                    int copyLen = Math.Min(499, totalLength - (off == 0 ? 1 : off));
                    int reqLen = Math.Min(500, totalLength - reqOff);

                    Array.Clear(req, 0, req.Length);
                    req[0] = 0x00;
                    req[1] = 0x83;
                    req[2] = 0x01;
                    req[3] = slot;
                    req[4] = (byte)(reqLen & 0xFF);
                    req[5] = (byte)((reqLen >> 8) & 0xFF);
                    req[6] = (byte)(reqOff & 0xFF);
                    req[7] = (byte)((reqOff >> 8) & 0xFF);

                    if (!HidD_SetFeature(handle, req, (uint)req.Length))
                        throw new Exception("ReadFullProfile SetFeature failed @" + reqOff + " (Win32 error " + Marshal.GetLastWin32Error() + ").");
                    Thread.Sleep(20);
                    Array.Clear(resp, 0, resp.Length);
                    resp[0] = 0x00;
                    if (!HidD_GetFeature(handle, resp, (uint)resp.Length))
                        throw new Exception("ReadFullProfile GetFeature failed @" + reqOff + " (Win32 error " + Marshal.GetLastWin32Error() + ").");

                    if (off == 0)
                    {
                        full[0] = 0x00;
                        Array.Copy(resp, 2, full, 1, copyLen);
                        off = 1 + copyLen;
                    }
                    else
                    {
                        Array.Copy(resp, 2, full, off, copyLen);
                        off += copyLen;
                    }
                }
                return full;
            }
        }

        public static byte[] ReadFlashChunk(string devicePath, byte slot, ushort offset, ushort length)
        {
            using (var handle = CreateFile(devicePath, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, 0, IntPtr.Zero))
            {
                if (handle.IsInvalid)
                    throw new Exception("Could not open HID interface (Win32 error " + Marshal.GetLastWin32Error() + ").");
                byte[] req = new byte[513];
                req[0] = 0x00;
                req[1] = 0x83;
                req[2] = 0x01;
                req[3] = slot;
                req[4] = (byte)(length & 0xFF);
                req[5] = (byte)((length >> 8) & 0xFF);
                req[6] = (byte)(offset & 0xFF);
                req[7] = (byte)((offset >> 8) & 0xFF);
                if (!HidD_SetFeature(handle, req, (uint)req.Length))
                    throw new Exception("HidD_SetFeature(0x83) failed (Win32 error " + Marshal.GetLastWin32Error() + ").");
                Thread.Sleep(15);
                byte[] resp = new byte[513];
                resp[0] = 0x00;
                if (!HidD_GetFeature(handle, resp, (uint)resp.Length))
                    throw new Exception("HidD_GetFeature failed (Win32 error " + Marshal.GetLastWin32Error() + ").");
                return resp;
            }
        }

        public static string SendBatch(string devicePath, byte[] reportIds, byte[][] payloads, bool[] useFeatures, int[] targetLengths, bool[] readReplies, int[] delaysMs)
        {
            using (var handle = CreateFile(devicePath, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, FILE_FLAG_OVERLAPPED, IntPtr.Zero))
            {
                if (handle.IsInvalid)
                    throw new Exception("Could not open HID interface (Win32 error " + Marshal.GetLastWin32Error() + "). Close any other keyboard software if running.");

                var log = new StringBuilder();
                for (int p = 0; p < payloads.Length; p++)
                {
                    byte[] payload = payloads[p];
                    int bufLen = Math.Max(targetLengths[p], payload.Length + 1);
                    byte[] report = new byte[bufLen];
                    report[0] = reportIds[p];
                    Array.Copy(payload, 0, report, 1, Math.Min(payload.Length, bufLen - 1));

                    if (useFeatures[p])
                    {
                        if (!HidD_SetFeature(handle, report, (uint)report.Length))
                            throw new Exception("Batch[" + p + "] HidD_SetFeature failed (Win32 error " + Marshal.GetLastWin32Error() + ").");
                    }
                    else
                    {
                        if (!HidD_SetOutputReport(handle, report, (uint)report.Length))
                            throw new Exception("Batch[" + p + "] HidD_SetOutputReport failed (Win32 error " + Marshal.GetLastWin32Error() + ").");
                    }

                    if (readReplies[p])
                    {
                        byte[] inBuf = new byte[65];
                        IntPtr ev = CreateEvent(IntPtr.Zero, true, false, null);
                        try
                        {
                            var ov = new OVERLAPPED();
                            ov.hEvent = ev;
                            uint readBytes = 0;
                            bool ok = ReadFile(handle, inBuf, (uint)inBuf.Length, out readBytes, ref ov);
                            if (!ok)
                            {
                                if (WaitForSingleObject(ev, 350) == 0)
                                {
                                    GetOverlappedResult(handle, ref ov, out readBytes, false);
                                    ok = true;
                                }
                                else CancelIo(handle);
                            }
                            if (ok && readBytes > 0)
                            {
                                log.Append("[" + p + " RX:");
                                int max = (int)Math.Min(readBytes, 10u);
                                for (int i = 0; i < max; i++) log.Append(" " + inBuf[i].ToString("X2"));
                                log.Append("] ");
                            }
                        }
                        finally { if (ev != IntPtr.Zero) CloseHandle(ev); }
                    }

                    if (delaysMs[p] > 0) Thread.Sleep(delaysMs[p]);
                }
                return "Batch sent (" + payloads.Length + " frames on 1 handle) " + log.ToString();
            }
        }

        public static string SendReport(string devicePath, byte reportId, byte[] payload, bool useFeature, int targetLength, bool readReply)
        {
            uint flags = readReply ? FILE_FLAG_OVERLAPPED : 0u;
            using (var handle = CreateFile(devicePath, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, flags, IntPtr.Zero))
            {
                if (handle.IsInvalid)
                    throw new Exception("Could not open HID interface (Win32 error " + Marshal.GetLastWin32Error() + "). Close any other keyboard software if running.");

                int bufLen = Math.Max(targetLength, payload.Length + 1);
                byte[] report = new byte[bufLen];
                report[0] = reportId;
                Array.Copy(payload, 0, report, 1, Math.Min(payload.Length, bufLen - 1));

                string status;
                if (useFeature)
                {
                    if (!HidD_SetFeature(handle, report, (uint)report.Length))
                        throw new Exception("HidD_SetFeature failed (Win32 error " + Marshal.GetLastWin32Error() + ").");
                    status = "FeatureReport sent (" + report.Length + " bytes)";
                }
                else
                {
                    if (HidD_SetOutputReport(handle, report, (uint)report.Length))
                        status = "SetOutputReport sent (" + report.Length + " bytes)";
                    else if (!readReply)
                    {
                        uint written = 0;
                        if (!WriteFile(handle, report, (uint)report.Length, out written, IntPtr.Zero))
                            throw new Exception("SetOutputReport/WriteFile failed (Win32 error " + Marshal.GetLastWin32Error() + ").");
                        status = "WriteFile OutputReport sent (" + written + " bytes)";
                    }
                    else
                    {
                        IntPtr wev = CreateEvent(IntPtr.Zero, true, false, null);
                        try
                        {
                            var wov = new OVERLAPPED();
                            wov.hEvent = wev;
                            uint written = 0;
                            bool wok = WriteFile(handle, report, (uint)report.Length, out written, ref wov);
                            if (!wok)
                            {
                                if (WaitForSingleObject(wev, 350) == 0)
                                {
                                    GetOverlappedResult(handle, ref wov, out written, false);
                                    wok = true;
                                }
                                else CancelIo(handle);
                            }
                            if (!wok)
                                throw new Exception("Overlapped WriteFile failed (Win32 error " + Marshal.GetLastWin32Error() + ").");
                            status = "WriteFile OutputReport sent (" + written + " bytes)";
                        }
                        finally { if (wev != IntPtr.Zero) CloseHandle(wev); }
                    }
                }

                if (readReply)
                {
                    byte[] inBuf = new byte[65];
                    IntPtr ev = CreateEvent(IntPtr.Zero, true, false, null);
                    try
                    {
                        var ov = new OVERLAPPED();
                        ov.hEvent = ev;
                        uint readBytes = 0;
                        bool ok = ReadFile(handle, inBuf, (uint)inBuf.Length, out readBytes, ref ov);
                        if (!ok)
                        {
                            if (WaitForSingleObject(ev, 350) == 0)
                            {
                                GetOverlappedResult(handle, ref ov, out readBytes, false);
                                ok = true;
                            }
                            else CancelIo(handle);
                        }
                        if (ok && readBytes > 0)
                        {
                            var sb = new StringBuilder();
                            int max = (int)Math.Min(readBytes, 32u);
                            for (int i = 0; i < max; i++) { if (i > 0) sb.Append(' '); sb.Append(inBuf[i].ToString("X2")); }
                            status += " | RX: " + sb.ToString();
                        }
                        else status += " | RX: (timeout)";
                    }
                    finally { if (ev != IntPtr.Zero) CloseHandle(ev); }
                }
                return status;
            }
        }
    }

    public class BridgeServer
    {
        private readonly HttpListener _listener = new HttpListener();
        private readonly string _root;
        private readonly JavaScriptSerializer _json = new JavaScriptSerializer { MaxJsonLength = 8 * 1024 * 1024 };
        private Thread _thread;
        public readonly string Url;

        private static readonly Dictionary<string, string> MimeTypes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            { ".html", "text/html; charset=utf-8" },
            { ".css", "text/css; charset=utf-8" },
            { ".js", "application/javascript; charset=utf-8" },
            { ".mjs", "application/javascript; charset=utf-8" },
            { ".json", "application/json; charset=utf-8" },
            { ".svg", "image/svg+xml" },
            { ".png", "image/png" },
            { ".jpg", "image/jpeg" },
            { ".jpeg", "image/jpeg" },
            { ".ico", "image/x-icon" }
        };

        public BridgeServer(string root, int port)
        {
            _root = Path.GetFullPath(root);
            Url = "http://localhost:" + port + "/";
            _listener.Prefixes.Add(Url);
        }

        public void Start()
        {
            _listener.Start();
            _thread = new Thread(ListenLoop) { IsBackground = true };
            _thread.Start();
        }

        public void Stop()
        {
            NativeHid.StopRgbAnimation();
            NativeHid.StopGKeyListener();
            try { _listener.Stop(); _listener.Close(); } catch { }
        }

        private void SendJson(HttpListenerResponse resp, int status, object obj)
        {
            resp.StatusCode = status;
            resp.ContentType = "application/json; charset=utf-8";
            resp.Headers.Add("Cache-Control", "no-store");
            byte[] data = Encoding.UTF8.GetBytes(_json.Serialize(obj));
            resp.ContentLength64 = data.Length;
            resp.OutputStream.Write(data, 0, data.Length);
        }

        private Dictionary<string, object> ReadJsonBody(HttpListenerRequest req)
        {
            using (var sr = new StreamReader(req.InputStream, req.ContentEncoding ?? Encoding.UTF8))
            {
                return _json.Deserialize<Dictionary<string, object>>(sr.ReadToEnd());
            }
        }

        private static byte[] ToByteArray(object obj)
        {
            var list = obj as ArrayList;
            if (list == null) return new byte[0];
            byte[] res = new byte[list.Count];
            for (int i = 0; i < list.Count; i++) res[i] = Convert.ToByte(list[i]);
            return res;
        }

        private void ListenLoop()
        {
            while (_listener.IsListening)
            {
                HttpListenerContext ctx = null;
                try { ctx = _listener.GetContext(); }
                catch { break; }
                ThreadPool.QueueUserWorkItem(_ => HandleContext(ctx));
            }
        }

        private void HandleContext(HttpListenerContext ctx)
        {
            var req = ctx.Request;
            var resp = ctx.Response;
            try
            {
                resp.Headers.Add("Access-Control-Allow-Origin", "*");
                resp.Headers.Add("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
                resp.Headers.Add("Access-Control-Allow-Headers", "Content-Type");
                resp.Headers.Add("Access-Control-Allow-Private-Network", "true");

                if (req.HttpMethod == "OPTIONS")
                {
                    resp.StatusCode = 204;
                    return;
                }

                string path = req.Url.AbsolutePath;

                if (path == "/api/bridge/status" && req.HttpMethod == "GET")
                {
                    SendJson(resp, 200, new
                    {
                        ok = true,
                        name = "OpenKeyboard Tray HID Bridge",
                        version = TrayPopupForm.CurrentVersion,
                        platform = "windows-win32-tray"
                    });
                }
                else if (path == "/api/bridge/update" && req.HttpMethod == "POST")
                {
                    var body = ReadJsonBody(req);
                    string dlUrl = (body != null && body.ContainsKey("downloadUrl") && !string.IsNullOrEmpty(Convert.ToString(body["downloadUrl"])))
                        ? Convert.ToString(body["downloadUrl"])
                        : TrayPopupForm.DefaultDownloadUrl;
                    SendJson(resp, 200, new { ok = true, message = "Downloading and installing update..." });
                    ThreadPool.QueueUserWorkItem(_ =>
                    {
                        try
                        {
                            TrayPopupForm.DownloadAndInstallUpdate(dlUrl, Program.RequestExit);
                        }
                        catch { }
                    });
                }
                else if (path == "/api/hid/devices" && req.HttpMethod == "GET")
                {
                    // vid=0 returns all USB HID devices so OpenKeyboard can auto-detect SteelSeries, VIA/Vial (0xFF60), Keychron, Wooting, etc.
                    int vid = 0;
                    if (!string.IsNullOrEmpty(req.QueryString["vid"])) int.TryParse(req.QueryString["vid"], out vid);
                    var devs = NativeHid.EnumerateDevices(vid);
                    SendJson(resp, 200, new { ok = true, count = devs.Count, devices = devs });
                }
                else if (path == "/api/hid/send" && req.HttpMethod == "POST")
                {
                    var body = ReadJsonBody(req);
                    string devPath = Convert.ToString(body["path"]);
                    byte rId = body.ContainsKey("reportId") && body["reportId"] != null ? Convert.ToByte(body["reportId"]) : (byte)0;
                    bool useFeat = !body.ContainsKey("mode") || Convert.ToString(body["mode"]) != "output";
                    int rLen = body.ContainsKey("reportLength") && body["reportLength"] != null ? Convert.ToInt32(body["reportLength"]) : 65;
                    bool readRep = body.ContainsKey("readReply") && Convert.ToBoolean(body["readReply"]);
                    byte[] bytes = ToByteArray(body["bytes"]);
                    string msg = NativeHid.SendReport(devPath, rId, bytes, useFeat, rLen, readRep);
                    SendJson(resp, 200, new { ok = true, message = msg });
                }
                else if (path == "/api/hid/batch" && req.HttpMethod == "POST")
                {
                    var body = ReadJsonBody(req);
                    string devPath = Convert.ToString(body["path"]);
                    var frames = body["frames"] as ArrayList;
                    int n = frames.Count;
                    byte[] rIds = new byte[n];
                    byte[][] pays = new byte[n][];
                    bool[] feats = new bool[n];
                    int[] lens = new int[n];
                    bool[] reads = new bool[n];
                    int[] delays = new int[n];
                    for (int i = 0; i < n; i++)
                    {
                        var f = frames[i] as Dictionary<string, object>;
                        rIds[i] = f.ContainsKey("reportId") && f["reportId"] != null ? Convert.ToByte(f["reportId"]) : (byte)0;
                        pays[i] = ToByteArray(f["bytes"]);
                        feats[i] = !f.ContainsKey("mode") || Convert.ToString(f["mode"]) != "output";
                        lens[i] = f.ContainsKey("reportLength") && f["reportLength"] != null ? Convert.ToInt32(f["reportLength"]) : 65;
                        reads[i] = f.ContainsKey("readReply") && Convert.ToBoolean(f["readReply"]);
                        delays[i] = f.ContainsKey("delayMs") && f["delayMs"] != null ? Convert.ToInt32(f["delayMs"]) : 0;
                    }
                    string msg = NativeHid.SendBatch(devPath, rIds, pays, feats, lens, reads, delays);
                    SendJson(resp, 200, new { ok = true, message = msg });
                }
                else if (path == "/api/hid/read-chunk" && req.HttpMethod == "POST")
                {
                    var body = ReadJsonBody(req);
                    string devPath = Convert.ToString(body["path"]);
                    byte slot = body.ContainsKey("slot") && body["slot"] != null ? Convert.ToByte(body["slot"]) : (byte)0x80;
                    ushort off = body.ContainsKey("offset") && body["offset"] != null ? Convert.ToUInt16(body["offset"]) : (ushort)1000;
                    ushort len = body.ContainsKey("length") && body["length"] != null ? Convert.ToUInt16(body["length"]) : (ushort)500;
                    byte[] respBytes = NativeHid.ReadFlashChunk(devPath, slot, off, len);
                    int[] ints = new int[respBytes.Length];
                    for (int i = 0; i < respBytes.Length; i++) ints[i] = respBytes[i];
                    SendJson(resp, 200, new { ok = true, bytes = ints });
                }
                else if (path == "/api/hid/read-profile" && req.HttpMethod == "POST")
                {
                    var body = ReadJsonBody(req);
                    string devPath = Convert.ToString(body["path"]);
                    byte slot = body.ContainsKey("slot") && body["slot"] != null ? Convert.ToByte(body["slot"]) : (byte)0x80;
                    int len = body.ContainsKey("length") && body["length"] != null ? Convert.ToInt32(body["length"]) : 11500;
                    byte[] full = NativeHid.ReadFullProfile(devPath, slot, len);
                    SendJson(resp, 200, new { ok = true, base64 = Convert.ToBase64String(full), length = full.Length });
                }
                else if (path == "/api/rgb/stream" && req.HttpMethod == "POST")
                {
                    var body = ReadJsonBody(req);
                    string devPath = Convert.ToString(body["path"]);
                    string drv = body.ContainsKey("driver") ? Convert.ToString(body["driver"]) : "steelseries";
                    int pid = body.ContainsKey("pid") ? Convert.ToInt32(body["pid"]) : 0x1B2D;
                    string mode = Convert.ToString(body["mode"]);
                    int br = body.ContainsKey("brightness") ? Convert.ToInt32(body["brightness"]) : 100;
                    int sp = body.ContainsKey("speed") ? Convert.ToInt32(body["speed"]) : 50;
                    byte pr = body.ContainsKey("r") ? Convert.ToByte(body["r"]) : (byte)255;
                    byte pg = body.ContainsKey("g") ? Convert.ToByte(body["g"]) : (byte)85;
                    byte pb = body.ContainsKey("b") ? Convert.ToByte(body["b"]) : (byte)0;
                    byte sr = body.ContainsKey("sr") ? Convert.ToByte(body["sr"]) : (byte)0;
                    byte sg = body.ContainsKey("sg") ? Convert.ToByte(body["sg"]) : (byte)210;
                    byte sb = body.ContainsKey("sb") ? Convert.ToByte(body["sb"]) : (byte)255;
                    var keys = body["keys"] as ArrayList;
                    if (string.Equals(drv, "corsair", StringComparison.OrdinalIgnoreCase))
                    {
                        int[] leds = new int[keys.Count];
                        double[] cols = new double[keys.Count];
                        for (int i = 0; i < keys.Count; i++)
                        {
                            var k = keys[i] as Dictionary<string, object>;
                            leds[i] = Convert.ToInt32(k["led"]);
                            cols[i] = Convert.ToDouble(k["col"]);
                        }
                        NativeHid.StartCorsairRgbAnimation(devPath, pid, mode, br, sp, pr, pg, pb, sr, sg, sb, leds, cols);
                        SendJson(resp, 200, new { ok = true, message = "Native Corsair 24-bit RGB stream started (" + mode + " @ 22 FPS)" });
                    }
                    else
                    {
                        byte[] hids = new byte[keys.Count];
                        double[] cols = new double[keys.Count];
                        for (int i = 0; i < keys.Count; i++)
                        {
                            var k = keys[i] as Dictionary<string, object>;
                            hids[i] = Convert.ToByte(k["hid"]);
                            cols[i] = Convert.ToDouble(k["col"]);
                        }
                        NativeHid.StartRgbAnimation(devPath, mode, br, sp, pr, pg, pb, hids, cols);
                        SendJson(resp, 200, new { ok = true, message = "Native tray RGB stream started (" + mode + " @ 25 FPS)" });
                    }
                }
                else if (path == "/api/corsair/gkeys" && req.HttpMethod == "GET")
                {
                    int[] copy = new int[6];
                    Array.Copy(NativeHid.GKeyBindings, copy, 6);
                    SendJson(resp, 200, new { ok = true, mask = NativeHid.LastGKeyMask, bindings = copy });
                }
                else if (path == "/api/corsair/gkeys" && req.HttpMethod == "POST")
                {
                    var body = ReadJsonBody(req);
                    if (body.ContainsKey("bindings") && body["bindings"] is ArrayList)
                    {
                        var list = body["bindings"] as ArrayList;
                        if (list.Count == 6)
                        {
                            int[] next = new int[6];
                            for (int i = 0; i < 6; i++) next[i] = Convert.ToInt32(list[i]);
                            NativeHid.SaveGKeyBindings(next);
                        }
                    }
                    if (body.ContainsKey("path"))
                    {
                        string devPath = Convert.ToString(body["path"]);
                        if (!string.IsNullOrEmpty(devPath)) NativeHid.StartCorsairGKeyListener(devPath);
                    }
                    SendJson(resp, 200, new { ok = true, message = "Corsair G1-G6 listener & keybindings active." });
                }
                else if (path == "/api/rgb/stop" && req.HttpMethod == "POST")
                {
                    NativeHid.StopRgbAnimation();
                    SendJson(resp, 200, new { ok = true, message = "RGB stream stopped" });
                }
                else
                {
                    string rel = Uri.UnescapeDataString(path.TrimStart('/'));
                    if (string.IsNullOrWhiteSpace(rel)) rel = "index.html";
                    string full = Path.GetFullPath(Path.Combine(_root, rel.Replace('/', '\\')));
                    byte[] bytes = null;

                    // 1. Dev mode: serve from local disk if present alongside exe
                    if (full.StartsWith(_root, StringComparison.OrdinalIgnoreCase) && File.Exists(full))
                    {
                        bytes = File.ReadAllBytes(full);
                    }
                    else
                    {
                        // 2. Standalone single-EXE mode: serve embedded web assets directly from assembly resources!
                        string resName = "web." + rel.Replace('/', '.').Replace('\\', '.');
                        using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(resName))
                        {
                            if (stream != null)
                            {
                                using (var ms = new MemoryStream())
                                {
                                    stream.CopyTo(ms);
                                    bytes = ms.ToArray();
                                }
                            }
                        }
                    }

                    if (bytes != null)
                    {
                        string ext = Path.GetExtension(rel);
                        string mime;
                        resp.ContentType = MimeTypes.TryGetValue(ext, out mime) ? mime : "application/octet-stream";
                        resp.Headers.Add("Cache-Control", "no-cache");
                        resp.ContentLength64 = bytes.Length;
                        resp.OutputStream.Write(bytes, 0, bytes.Length);
                    }
                    else
                    {
                        resp.StatusCode = 404;
                        byte[] nf = Encoding.UTF8.GetBytes("404 Not Found: " + rel);
                        resp.ContentLength64 = nf.Length;
                        resp.OutputStream.Write(nf, 0, nf.Length);
                    }
                }
            }
            catch (Exception ex)
            {
                try { SendJson(resp, 500, new { ok = false, error = ex.Message }); } catch { }
            }
            finally
            {
                try { resp.OutputStream.Close(); } catch { }
            }
        }
    }

    public class RoundedButton : Control
    {
        public Color FillColor { get; set; }
        public Color FillColor2 { get; set; }
        public Color HoverColor { get; set; }
        public Color BorderColor { get; set; }
        public int CornerRadius { get; set; }
        private bool _hover;
        private bool _down;

        public RoundedButton()
        {
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
            Cursor = Cursors.Hand;
            CornerRadius = 10;
            FillColor = Color.FromArgb(30, 35, 46);
            FillColor2 = Color.Empty;
            HoverColor = Color.FromArgb(40, 46, 60);
            BorderColor = Color.FromArgb(56, 64, 80);
        }

        protected override void OnMouseEnter(EventArgs e) { _hover = true; Invalidate(); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { _hover = false; _down = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnMouseDown(MouseEventArgs e) { if (e.Button == MouseButtons.Left) { _down = true; Invalidate(); } base.OnMouseDown(e); }
        protected override void OnMouseUp(MouseEventArgs e) { _down = false; Invalidate(); base.OnMouseUp(e); }

        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;

            var rect = new Rectangle(0, 0, Width - 1, Height - 1);
            using (var path = CreateRoundRect(rect, CornerRadius))
            {
                if (!FillColor2.IsEmpty)
                {
                    Color c1 = _hover ? ControlPaint.Light(FillColor, 0.08f) : FillColor;
                    Color c2 = _hover ? ControlPaint.Light(FillColor2, 0.08f) : FillColor2;
                    if (_down) { c1 = ControlPaint.Dark(FillColor, 0.06f); c2 = ControlPaint.Dark(FillColor2, 0.06f); }
                    using (var br = new LinearGradientBrush(rect, c1, c2, 15f))
                        g.FillPath(br, path);
                }
                else
                {
                    Color bg = _down ? ControlPaint.Dark(HoverColor, 0.05f) : (_hover ? HoverColor : FillColor);
                    using (var br = new SolidBrush(bg))
                        g.FillPath(br, path);
                }

                if (BorderColor != Color.Transparent)
                {
                    using (var pen = new Pen(_hover ? Color.FromArgb(90, 102, 126) : BorderColor, 1f))
                        g.DrawPath(pen, path);
                }
            }

            TextRenderer.DrawText(g, Text, Font, rect, ForeColor, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis);
        }

        public static GraphicsPath CreateRoundRect(Rectangle r, int radius)
        {
            int d = radius * 2;
            var p = new GraphicsPath();
            p.AddArc(r.X, r.Y, d, d, 180, 90);
            p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure();
            return p;
        }
    }

    public class TrayPopupForm : Form
    {
        private readonly string _url;
        private readonly Action _onExit;
        private readonly Label _lblDevice;
        private readonly Label _lblRgb;
        private readonly CheckBox _chkStartup;

        private const string StartupRegKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
        private const string AppName = "OpenKeyboard";
        public const string CurrentVersion = "0.9.8";
        public const string WebAppUrl = "https://openkeyboard.app/";
        private const string VersionManifestUrl = "https://raw.githubusercontent.com/bobcodeemail/OpenKeyboard/main/version.json";
        private const string LatestReleaseApi = "https://api.github.com/repos/bobcodeemail/OpenKeyboard/releases/latest";
        public const string DefaultDownloadUrl = "https://github.com/bobcodeemail/OpenKeyboard/releases/latest/download/OpenKeyboard-Bridge.exe";
        private const string ReleasesPageUrl = "https://github.com/bobcodeemail/OpenKeyboard/releases/latest";
        private const int WM_ACTIVATE = 0x0006;
        private const int DWMWA_WINDOW_CORNER_PREFERENCE = 33;
        private const int DWMWCP_ROUND = 2;
        private readonly RoundedButton _btnCheckUpdate;

        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        public TrayPopupForm(string url, Action onExit)
        {
            _url = url;
            _onExit = onExit;

            AutoScaleMode = AutoScaleMode.None;
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            TopMost = true;
            StartPosition = FormStartPosition.Manual;
            Size = new Size(332, 316);
            BackColor = Color.FromArgb(14, 17, 23);
            ForeColor = Color.FromArgb(243, 245, 248);
            Font = new Font("Segoe UI", 9.2f, FontStyle.Regular);
            DoubleBuffered = true;
            KeyPreview = true;

            // Header title + subtitle
            var lblTitle = new Label
            {
                Text = "OpenKeyboard Bridge",
                Font = new Font("Segoe UI Semibold", 12.2f, FontStyle.Bold),
                ForeColor = Color.White,
                BackColor = Color.Transparent,
                Location = new Point(20, 18),
                AutoSize = true
            };
            var lblSub = new Label
            {
                Text = "Local USB HID helper · v" + CurrentVersion,
                Font = new Font("Segoe UI", 8.2f),
                ForeColor = Color.FromArgb(138, 150, 170),
                BackColor = Color.Transparent,
                Location = new Point(21, 41),
                AutoSize = true
            };
            Controls.Add(lblTitle);
            Controls.Add(lblSub);

            // Clean 2-column key-value status rows inside the rounded status card (y = 70..158)
            var lblKey1 = new Label { Text = "Bridge", Font = new Font("Segoe UI", 8.4f), ForeColor = Color.FromArgb(138, 150, 170), BackColor = Color.Transparent, Location = new Point(34, 82), AutoSize = true };
            var lblKey2 = new Label { Text = "Keyboard", Font = new Font("Segoe UI", 8.4f), ForeColor = Color.FromArgb(138, 150, 170), BackColor = Color.Transparent, Location = new Point(34, 106), AutoSize = true };
            var lblKey3 = new Label { Text = "Lighting", Font = new Font("Segoe UI", 8.4f), ForeColor = Color.FromArgb(138, 150, 170), BackColor = Color.Transparent, Location = new Point(34, 130), AutoSize = true };

            var lblUrl = new Label
            {
                Text = _url.Replace("http://", "").TrimEnd('/'),
                Font = new Font("Consolas", 8.4f),
                ForeColor = Color.FromArgb(196, 206, 222),
                BackColor = Color.Transparent,
                Location = new Point(108, 82),
                Size = new Size(190, 18),
                TextAlign = ContentAlignment.MiddleRight
            };
            _lblDevice = new Label
            {
                Text = "Scanning...",
                Font = new Font("Segoe UI Semibold", 8.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(240, 244, 250),
                BackColor = Color.Transparent,
                Location = new Point(108, 105),
                Size = new Size(190, 18),
                TextAlign = ContentAlignment.MiddleRight,
                AutoEllipsis = true
            };
            _lblRgb = new Label
            {
                Text = "Idle",
                Font = new Font("Segoe UI Semibold", 8.5f),
                ForeColor = Color.FromArgb(56, 214, 255),
                BackColor = Color.Transparent,
                Location = new Point(108, 129),
                Size = new Size(190, 18),
                TextAlign = ContentAlignment.MiddleRight,
                AutoEllipsis = true
            };
            Controls.AddRange(new Control[] { lblKey1, lblKey2, lblKey3, lblUrl, _lblDevice, _lblRgb });

            // Primary Orange CTA
            var btnOpen = new RoundedButton
            {
                Text = "Open OpenKeyboard",
                Location = new Point(20, 174),
                Size = new Size(292, 38),
                CornerRadius = 10,
                FillColor = Color.FromArgb(255, 107, 26),
                FillColor2 = Color.FromArgb(255, 68, 0),
                BorderColor = Color.Transparent,
                ForeColor = Color.FromArgb(12, 14, 18),
                Font = new Font("Segoe UI Semibold", 9.4f, FontStyle.Bold)
            };
            btnOpen.Click += (s, e) => { OpenBrowser(); Hide(); };
            Controls.Add(btnOpen);

            // Clean 2-column secondary actions
            var btnStopRgb = new RoundedButton
            {
                Text = "Stop RGB FX",
                Location = new Point(20, 222),
                Size = new Size(141, 32),
                CornerRadius = 9,
                FillColor = Color.FromArgb(24, 29, 40),
                HoverColor = Color.FromArgb(34, 41, 56),
                BorderColor = Color.FromArgb(48, 56, 74),
                ForeColor = Color.FromArgb(222, 228, 238),
                Font = new Font("Segoe UI", 8.6f, FontStyle.Regular)
            };
            btnStopRgb.Click += (s, e) => { NativeHid.StopRgbAnimation(); RefreshStatus(); };
            Controls.Add(btnStopRgb);

            _btnCheckUpdate = new RoundedButton
            {
                Text = "Check Updates",
                Location = new Point(171, 222),
                Size = new Size(141, 32),
                CornerRadius = 9,
                FillColor = Color.FromArgb(24, 29, 40),
                HoverColor = Color.FromArgb(34, 41, 56),
                BorderColor = Color.FromArgb(48, 56, 74),
                ForeColor = Color.FromArgb(222, 228, 238),
                Font = new Font("Segoe UI", 8.6f, FontStyle.Regular)
            };
            _btnCheckUpdate.Click += (s, e) => CheckForUpdates();
            Controls.Add(_btnCheckUpdate);

            // Footer row: Start with Windows on left, clean Exit button on right
            _chkStartup = new CheckBox
            {
                Text = "Start with Windows",
                Location = new Point(22, 274),
                AutoSize = true,
                BackColor = Color.Transparent,
                ForeColor = Color.FromArgb(148, 160, 180),
                Font = new Font("Segoe UI", 8.4f),
                Checked = IsStartupEnabled()
            };
            _chkStartup.CheckedChanged += (s, e) => SetStartup(_chkStartup.Checked);
            Controls.Add(_chkStartup);

            var btnExit = new RoundedButton
            {
                Text = "Exit Bridge",
                Location = new Point(226, 269),
                Size = new Size(86, 28),
                CornerRadius = 8,
                FillColor = Color.FromArgb(46, 22, 27),
                HoverColor = Color.FromArgb(68, 28, 36),
                BorderColor = Color.FromArgb(98, 40, 48),
                ForeColor = Color.FromArgb(254, 182, 182),
                Font = new Font("Segoe UI", 8.3f, FontStyle.Regular)
            };
            btnExit.Click += (s, e) => { _onExit(); };
            Controls.Add(btnExit);

            KeyDown += (s, e) => { if (e.KeyCode == Keys.Escape) Hide(); };
            Deactivate += (s, e) => Hide();

            NativeHid.StatusChanged += () =>
            {
                if (IsHandleCreated && !IsDisposed)
                {
                    try { BeginInvoke((Action)RefreshStatus); } catch { }
                }
            };
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            try
            {
                // Native Windows 11 rounded corners + soft drop shadow
                int pref = DWMWCP_ROUND;
                DwmSetWindowAttribute(Handle, DWMWA_WINDOW_CORNER_PREFERENCE, ref pref, sizeof(int));
            }
            catch { }
        }

        protected override void WndProc(ref Message m)
        {
            // Reliable dismiss whenever user clicks anywhere outside the popup
            if (m.Msg == WM_ACTIVATE && ((int)m.WParam & 0xFFFF) == 0)
            {
                Hide();
            }
            base.WndProc(ref m);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;

            // Soft dark vertical slate gradient (OpenMouse-inspired)
            var full = new Rectangle(0, 0, Width, Height);
            using (var bgBrush = new LinearGradientBrush(full, Color.FromArgb(20, 24, 34), Color.FromArgb(11, 13, 18), 115f))
                g.FillRectangle(bgBrush, full);

            // Subtle warm ambient glow at top-left
            using (var glowPath = new GraphicsPath())
            {
                glowPath.AddEllipse(-60, -70, 260, 180);
                using (var pgb = new PathGradientBrush(glowPath))
                {
                    pgb.CenterColor = Color.FromArgb(36, 255, 92, 16);
                    pgb.SurroundColors = new[] { Color.FromArgb(0, 255, 92, 16) };
                    g.FillPath(pgb, glowPath);
                }
            }

            // Live green "ONLINE" pill badge at top-right
            var pillRect = new Rectangle(Width - 92, 22, 72, 22);
            using (var pillPath = RoundedButton.CreateRoundRect(pillRect, 11))
            {
                using (var br = new SolidBrush(Color.FromArgb(28, 34, 211, 122)))
                    g.FillPath(br, pillPath);
                using (var pen = new Pen(Color.FromArgb(90, 34, 211, 122), 1f))
                    g.DrawPath(pen, pillPath);
            }
            using (var dotBr = new SolidBrush(Color.FromArgb(34, 211, 122)))
                g.FillEllipse(dotBr, pillRect.X + 9, pillRect.Y + 7, 7, 7);
            TextRenderer.DrawText(g, "ONLINE", new Font("Consolas", 7.6f, FontStyle.Bold), new Rectangle(pillRect.X + 18, pillRect.Y, 50, pillRect.Height), Color.FromArgb(52, 232, 146), TextFormatFlags.VerticalCenter | TextFormatFlags.Left);

            // Soft glass status card
            var cardRect = new Rectangle(20, 70, Width - 40, 88);
            using (var cardPath = RoundedButton.CreateRoundRect(cardRect, 12))
            {
                using (var br = new LinearGradientBrush(cardRect, Color.FromArgb(24, 29, 40), Color.FromArgb(18, 22, 31), 90f))
                    g.FillPath(br, cardPath);
                using (var pen = new Pen(Color.FromArgb(44, 52, 70), 1f))
                    g.DrawPath(pen, cardPath);
            }

            // Subtle horizontal footer divider
            using (var divPen = new Pen(Color.FromArgb(34, 40, 54), 1f))
                g.DrawLine(divPen, 20, 262, Width - 20, 262);

            // Crisp outer border
            using (var borderPen = new Pen(Color.FromArgb(54, 62, 80), 1f))
                g.DrawRectangle(borderPen, 0, 0, Width - 1, Height - 1);
        }

        public void OpenBrowser()
        {
            try { Process.Start(new ProcessStartInfo(WebAppUrl) { UseShellExecute = true }); } catch { }
        }

        private static bool IsNewerVersion(string latestTag, string current)
        {
            try
            {
                var vLatest = new Version(latestTag.Trim().TrimStart('v', 'V'));
                var vCur = new Version(current.Trim().TrimStart('v', 'V'));
                return vLatest > vCur;
            }
            catch { return false; }
        }

        public static void DownloadAndInstallUpdate(string downloadUrl, Action requestExit)
        {
            ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; // TLS 1.2
            string currentExe = Application.ExecutablePath;
            string newExe = currentExe + ".new";
            string batPath = Path.Combine(Path.GetTempPath(), "openkeyboard_selfupdate.cmd");

            using (var wc = new WebClient())
            {
                wc.Headers.Add("User-Agent", "OpenKeyboard/" + CurrentVersion);
                wc.DownloadFile(downloadUrl, newExe);
            }

            // Sanity-check PE header ("MZ") and file size (>200 KB) before replacing
            var fi = new FileInfo(newExe);
            if (!fi.Exists || fi.Length < 200 * 1024)
                throw new Exception("Downloaded update file was incomplete or invalid.");
            using (var fs = File.OpenRead(newExe))
            {
                if (fs.ReadByte() != 'M' || fs.ReadByte() != 'Z')
                    throw new Exception("Downloaded file is not a valid Windows executable.");
            }

            string script =
                "@echo off\r\n" +
                "ping 127.0.0.1 -n 3 >nul\r\n" +
                ":retry\r\n" +
                "move /Y \"" + newExe + "\" \"" + currentExe + "\" >nul 2>&1\r\n" +
                "if errorlevel 1 (\r\n" +
                "  ping 127.0.0.1 -n 2 >nul\r\n" +
                "  goto retry\r\n" +
                ")\r\n" +
                "start \"\" \"" + currentExe + "\"\r\n" +
                "del \"%~f0\" >nul 2>&1\r\n";

            File.WriteAllText(batPath, script, Encoding.ASCII);

            var psi = new ProcessStartInfo("cmd.exe", "/c \"" + batPath + "\"")
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden
            };
            Process.Start(psi);

            if (requestExit != null) requestExit();
        }

        public void CheckForUpdates()
        {
            _btnCheckUpdate.Text = "Checking GitHub...";
            _btnCheckUpdate.Enabled = false;

            ThreadPool.QueueUserWorkItem(_ =>
            {
                try
                {
                    ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; // TLS 1.2
                    var ser = new JavaScriptSerializer();
                    string tag = "";
                    string downloadUrl = DefaultDownloadUrl;

                    // Try raw version.json first to avoid unauthenticated GitHub API HTTP 403 rate limits
                    try
                    {
                        var mReq = (HttpWebRequest)WebRequest.Create(VersionManifestUrl + "?t=" + DateTime.UtcNow.Ticks);
                        mReq.UserAgent = "OpenKeyboard/" + CurrentVersion;
                        mReq.Timeout = 6000;
                        using (var mResp = (HttpWebResponse)mReq.GetResponse())
                        using (var mSr = new StreamReader(mResp.GetResponseStream()))
                        {
                            var mData = ser.Deserialize<Dictionary<string, object>>(mSr.ReadToEnd());
                            if (mData != null)
                            {
                                if (mData.ContainsKey("tag")) tag = Convert.ToString(mData["tag"]);
                                else if (mData.ContainsKey("version")) tag = Convert.ToString(mData["version"]);
                                if (mData.ContainsKey("downloadUrl")) downloadUrl = Convert.ToString(mData["downloadUrl"]);
                            }
                        }
                    }
                    catch { }

                    if (string.IsNullOrEmpty(tag))
                    {
                        var req = (HttpWebRequest)WebRequest.Create(LatestReleaseApi);
                        req.UserAgent = "OpenKeyboard/" + CurrentVersion;
                        req.Timeout = 6000;

                        string body;
                        using (var resp = (HttpWebResponse)req.GetResponse())
                        using (var sr = new StreamReader(resp.GetResponseStream()))
                            body = sr.ReadToEnd();

                        var data = ser.Deserialize<Dictionary<string, object>>(body);
                        tag = data.ContainsKey("tag_name") ? Convert.ToString(data["tag_name"]) : "";
                    }

                    BeginInvoke((Action)(() =>
                    {
                        _btnCheckUpdate.Enabled = true;
                        if (IsNewerVersion(tag, CurrentVersion))
                        {
                            _btnCheckUpdate.Text = "Installing " + tag + "...";
                            var ans = MessageBox.Show(
                                "A new version of OpenKeyboard (" + tag + ") is available!\n\nYou are currently running v" + CurrentVersion + ".\nDownload and install automatically now?",
                                "OpenKeyboard Update Available",
                                MessageBoxButtons.YesNo,
                                MessageBoxIcon.Information
                            );
                            if (ans == DialogResult.Yes)
                            {
                                _btnCheckUpdate.Enabled = false;
                                ThreadPool.QueueUserWorkItem(__ =>
                                {
                                    try
                                    {
                                        DownloadAndInstallUpdate(downloadUrl, () =>
                                        {
                                            BeginInvoke((Action)(() => _onExit()));
                                        });
                                    }
                                    catch (Exception uex)
                                    {
                                        BeginInvoke((Action)(() =>
                                        {
                                            _btnCheckUpdate.Enabled = true;
                                            _btnCheckUpdate.Text = "Check for Updates";
                                            MessageBox.Show("Auto-update failed:\n\n" + uex.Message, "OpenKeyboard", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                                        }));
                                    }
                                });
                            }
                            else
                            {
                                _btnCheckUpdate.Text = "Update Ready (" + tag + ")";
                            }
                        }
                        else
                        {
                            _btnCheckUpdate.Text = "Up to Date (v" + CurrentVersion + ")";
                            MessageBox.Show("You're already on the latest version (v" + CurrentVersion + ").", "OpenKeyboard", MessageBoxButtons.OK, MessageBoxIcon.Information);
                        }
                    }));
                }
                catch (Exception ex)
                {
                    BeginInvoke((Action)(() =>
                    {
                        _btnCheckUpdate.Enabled = true;
                        _btnCheckUpdate.Text = "Check for Updates";
                        MessageBox.Show("Could not check GitHub for updates.\n\n" + ex.Message, "OpenKeyboard", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    }));
                }
            });
        }

        public void RefreshStatus()
        {
            _lblDevice.Text = NativeHid.LastDeviceName;
            _lblRgb.Text = NativeHid.ActiveRgbMode;
        }

        public void ShowNearTray()
        {
            RefreshStatus();
            var screen = Screen.FromPoint(Cursor.Position);
            var wa = screen.WorkingArea;
            var bounds = screen.Bounds;
            // Always reserve taskbar height (56px) even when WorkingArea.Bottom equals Bounds.Bottom
            int bottomLimit = Math.Min(wa.Bottom, bounds.Bottom - 56);
            int x = wa.Right - Width - 12;
            int y = bottomLimit - Height - 12;
            if (x < wa.Left + 8) x = wa.Left + 8;
            if (y < wa.Top + 8) y = wa.Top + 8;
            Location = new Point(x, y);
            TopMost = true;
            Show();
            // Re-apply after Show() in case Windows adjusted bounds on first display
            Location = new Point(x, y);
            BringToFront();
            SetForegroundWindow(Handle);
            Activate();
        }

        private static bool IsStartupEnabled()
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(StartupRegKey, false))
                    return key != null && key.GetValue(AppName) != null;
            }
            catch { return false; }
        }

        private static void SetStartup(bool enable)
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(StartupRegKey, true))
                {
                    if (key == null) return;
                    if (enable) key.SetValue(AppName, "\"" + Application.ExecutablePath + "\" --minimized");
                    else key.DeleteValue(AppName, false);
                }
            }
            catch { }
        }
    }

    static class Program
    {
        public static Action RequestExit;

        private static Icon CreateAppIcon()
        {
            try
            {
                var exeIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                if (exeIcon != null) return exeIcon;
            }
            catch { }

            using (var bmp = new Bitmap(32, 32))
            using (var g = Graphics.FromImage(bmp))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                using (var path = new GraphicsPath())
                {
                    int r = 7;
                    path.AddArc(1, 1, r * 2, r * 2, 180, 90);
                    path.AddArc(31 - r * 2, 1, r * 2, r * 2, 270, 90);
                    path.AddArc(31 - r * 2, 31 - r * 2, r * 2, r * 2, 0, 90);
                    path.AddArc(1, 31 - r * 2, r * 2, r * 2, 90, 90);
                    path.CloseFigure();
                    using (var brush = new LinearGradientBrush(new Rectangle(0, 0, 32, 32), Color.FromArgb(255, 110, 26), Color.FromArgb(255, 58, 0), 45f))
                        g.FillPath(brush, path);
                }
                using (var pen = new Pen(Color.FromArgb(11, 12, 14), 3.2f) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round })
                {
                    g.DrawLines(pen, new[] { new PointF(9.5f, 23f), new PointF(16f, 8.5f), new PointF(22.5f, 23f) });
                    g.DrawLine(pen, new PointF(11.8f, 18.2f), new PointF(20.2f, 18.2f));
                }
                return Icon.FromHandle(bmp.GetHicon());
            }
        }

        [STAThread]
        static void Main(string[] args)
        {
            bool createdNew;
            using (var mutex = new Mutex(true, "OpenKeyboard_Local_HID_Bridge_SingleInstance", out createdNew))
            {
                if (!createdNew)
                {
                    // Already running in the tray — just open the live website!
                    try { Process.Start(new ProcessStartInfo(TrayPopupForm.WebAppUrl) { UseShellExecute = true }); } catch { }
                    return;
                }

                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);

                string exeDir = AppDomain.CurrentDomain.BaseDirectory;
                var server = new BridgeServer(exeDir, 8080);
                try
                {
                    server.Start();
                }
                catch (Exception ex)
                {
                    MessageBox.Show("Could not start OpenKeyboard on http://localhost:8080/.\n\n" + ex.Message, "OpenKeyboard", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    return;
                }

                // Background initial device scan for tray label (all supported USB brands)
                ThreadPool.QueueUserWorkItem(_ => { try { NativeHid.EnumerateDevices(0); } catch { } });

                NotifyIcon tray = null;
                TrayPopupForm popup = null;

                Action exitApp = () =>
                {
                    if (popup != null) { try { popup.Close(); } catch { } }
                    if (tray != null) { tray.Visible = false; tray.Dispose(); }
                    server.Stop();
                    Application.Exit();
                };
                RequestExit = () =>
                {
                    if (popup != null && popup.IsHandleCreated)
                    {
                        try { popup.BeginInvoke(exitApp); return; } catch { }
                    }
                    exitApp();
                };

                popup = new TrayPopupForm(server.Url, exitApp);

                var menu = new ContextMenuStrip();
                menu.Items.Add("Open OpenKeyboard Web UI", null, (s, e) => popup.OpenBrowser());
                menu.Items.Add("Show Tray Panel", null, (s, e) => popup.ShowNearTray());
                menu.Items.Add("Check for Updates", null, (s, e) => popup.CheckForUpdates());
                menu.Items.Add("Stop RGB Animation", null, (s, e) => NativeHid.StopRgbAnimation());
                menu.Items.Add(new ToolStripSeparator());
                menu.Items.Add("Exit OpenKeyboard", null, (s, e) => exitApp());

                tray = new NotifyIcon
                {
                    Icon = CreateAppIcon(),
                    Text = "OpenKeyboard — Universal HID Bridge (localhost:8080)",
                    Visible = true,
                    ContextMenuStrip = menu
                };

                tray.MouseClick += (s, e) =>
                {
                    if (e.Button == MouseButtons.Left)
                    {
                        if (popup.Visible) popup.Hide();
                        else popup.ShowNearTray();
                    }
                };

                // Show compact tray panel cleanly above the taskbar when launched manually; stay silent when auto-started with --minimized
                bool startMinimized = false;
                if (args != null)
                {
                    foreach (var a in args)
                        if (string.Equals(a, "--minimized", StringComparison.OrdinalIgnoreCase)) startMinimized = true;
                }
                if (!startMinimized)
                {
                    popup.ShowNearTray();
                }

                Application.Run();
            }
        }
    }
}
