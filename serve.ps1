$ErrorActionPreference = 'Stop'
$Port = 8080
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Url = "http://localhost:$Port/"

# ============================================================================
# Native Windows Win32 HID Bridge (C# P/Invoke into hid.dll, setupapi.dll, kernel32.dll)
# Allows Firefox / Safari / any browser to enumerate & talk to SteelSeries USB HID devices
# ============================================================================
$HidBridgeSource = @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Microsoft.Win32.SafeHandles;

public class HidDeviceInfo
{
    public string Path { get; set; }
    public int VendorId { get; set; }
    public int ProductId { get; set; }
    public int VersionNumber { get; set; }
    public string ProductName { get; set; }
    public string Manufacturer { get; set; }
    public int UsagePage { get; set; }
    public int Usage { get; set; }
    public int InputReportLength { get; set; }
    public int OutputReportLength { get; set; }
    public int FeatureReportLength { get; set; }
}

public static class ApexilityHidBridge
{
    private const uint DIGCF_PRESENT = 0x00000002;
    private const uint DIGCF_DEVICEINTERFACE = 0x00000010;
    private const uint GENERIC_READ = 0x80000000;
    private const uint GENERIC_WRITE = 0x40000000;
    private const uint FILE_SHARE_READ = 0x00000001;
    private const uint FILE_SHARE_WRITE = 0x00000002;
    private const uint OPEN_EXISTING = 3;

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

    private const uint FILE_FLAG_OVERLAPPED = 0x40000000;

    [StructLayout(LayoutKind.Sequential)]
    private struct OVERLAPPED
    {
        public IntPtr Internal;
        public IntPtr InternalHigh;
        public uint Offset;
        public uint OffsetHigh;
        public IntPtr hEvent;
    }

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
    private static extern bool HidD_SetFeature(SafeFileHandle hidDeviceObject, byte[] lpReportBuffer, uint reportBufferLength);

    [DllImport("hid.dll", SetLastError = true)]
    private static extern bool HidD_GetFeature(SafeFileHandle hidDeviceObject, byte[] lpReportBuffer, uint reportBufferLength);

    [DllImport("hid.dll", SetLastError = true)]
    private static extern bool HidD_SetOutputReport(SafeFileHandle hidDeviceObject, byte[] lpReportBuffer, uint reportBufferLength);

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
                if (!SetupDiEnumDeviceInterfaces(devInfo, IntPtr.Zero, ref hidGuid, index, ref ifData))
                    break;
                index++;

                uint reqSize = 0;
                SetupDiGetDeviceInterfaceDetail(devInfo, ref ifData, IntPtr.Zero, 0, out reqSize, IntPtr.Zero);
                if (reqSize == 0) continue;

                IntPtr detailBuf = Marshal.AllocHGlobal((int)reqSize);
                try
                {
                    Marshal.WriteInt32(detailBuf, IntPtr.Size == 8 ? 8 : 6);
                    if (!SetupDiGetDeviceInterfaceDetail(devInfo, ref ifData, detailBuf, reqSize, out reqSize, IntPtr.Zero))
                        continue;

                    string devicePath = Marshal.PtrToStringUni(IntPtr.Add(detailBuf, 4));
                    if (string.IsNullOrEmpty(devicePath)) continue;

                    // Open with 0 access first so we can query attributes even on locked keyboard interfaces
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
                                if (HidP_GetCaps(ppData, out caps) == 0x00110000) // HIDP_STATUS_SUCCESS
                                {
                                    usagePage = caps.UsagePage;
                                    usage = caps.Usage;
                                    inLen = caps.InputReportByteLength;
                                    outLen = caps.OutputReportByteLength;
                                    featLen = caps.FeatureReportByteLength;
                                }
                            }
                            finally
                            {
                                HidD_FreePreparsedData(ppData);
                            }
                        }

                        results.Add(new HidDeviceInfo
                        {
                            Path = devicePath,
                            VendorId = attrs.VendorID,
                            ProductId = attrs.ProductID,
                            VersionNumber = attrs.VersionNumber,
                            ProductName = prodSb.ToString(),
                            Manufacturer = mfgSb.ToString(),
                            UsagePage = usagePage,
                            Usage = usage,
                            InputReportLength = inLen,
                            OutputReportLength = outLen,
                            FeatureReportLength = featLen
                        });
                    }
                }
                finally
                {
                    Marshal.FreeHGlobal(detailBuf);
                }
            }
        }
        finally
        {
            SetupDiDestroyDeviceInfoList(devInfo);
        }

        return results;
    }

    private static readonly object RgbLock = new object();
    private static Thread RgbThread = null;
    private static volatile bool RgbRunning = false;

    public static void StopRgbAnimation()
    {
        Thread toJoin = null;
        lock (RgbLock)
        {
            RgbRunning = false;
            toJoin = RgbThread;
            RgbThread = null;
        }
        if (toJoin != null && toJoin.IsAlive)
        {
            toJoin.Join(400);
        }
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

                            if (!HidD_SetFeature(handle, report, (uint)report.Length))
                            {
                                break;
                            }
                            Thread.Sleep(40); // ~25 FPS smooth native animation
                        }
                    }
                }
                catch { }
            });
            RgbThread.IsBackground = true;
            RgbThread.Start();
        }
    }

    public static byte[] ReadFullProfile(string devicePath, byte slot, int totalLength)
    {
        using (var handle = CreateFile(devicePath, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, 0, IntPtr.Zero))
        {
            if (handle.IsInvalid)
            {
                int err = Marshal.GetLastWin32Error();
                throw new Exception("Could not open HID interface (Win32 error " + err + "). Close SteelSeries GG if running.");
            }
            byte[] full = new byte[totalLength];
            byte[] req = new byte[513];
            byte[] resp = new byte[513];

            // Note: 0x83 GetFeature places 0x83 at resp[1] (overwriting the first byte of each requested offset),
            // and returns the remaining 499 bytes of flash data cleanly in resp[2..500].
            // By requesting offset = (off == 0 ? 0 : off - 1), every single byte full[1..totalLength-1] is read cleanly!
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
                {
                    throw new Exception("ReadFullProfile SetFeature failed @" + reqOff + " (Win32 error " + Marshal.GetLastWin32Error() + ").");
                }
                System.Threading.Thread.Sleep(12);
                Array.Clear(resp, 0, resp.Length);
                resp[0] = 0x00;
                if (!HidD_GetFeature(handle, resp, (uint)resp.Length))
                {
                    throw new Exception("ReadFullProfile GetFeature failed @" + reqOff + " (Win32 error " + Marshal.GetLastWin32Error() + ").");
                }

                if (off == 0)
                {
                    full[0] = 0x00;
                    Array.Copy(resp, 2, full, 1, copyLen);
                    off = 1 + copyLen; // 500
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
            {
                int err = Marshal.GetLastWin32Error();
                throw new Exception("Could not open HID interface (Win32 error " + err + ").");
            }
            byte[] req = new byte[513];
            req[0] = 0x00;
            req[1] = 0x83; // Read onboard profile chunk
            req[2] = 0x01;
            req[3] = slot; // 0x80 = Config 1
            req[4] = (byte)(length & 0xFF);
            req[5] = (byte)((length >> 8) & 0xFF);
            req[6] = (byte)(offset & 0xFF);
            req[7] = (byte)((offset >> 8) & 0xFF);
            if (!HidD_SetFeature(handle, req, (uint)req.Length))
            {
                throw new Exception("HidD_SetFeature(0x83) failed (Win32 error " + Marshal.GetLastWin32Error() + ").");
            }
            System.Threading.Thread.Sleep(15);
            byte[] resp = new byte[513];
            resp[0] = 0x00;
            if (!HidD_GetFeature(handle, resp, (uint)resp.Length))
            {
                throw new Exception("HidD_GetFeature failed (Win32 error " + Marshal.GetLastWin32Error() + ").");
            }
            return resp;
        }
    }

    public static string SendBatch(string devicePath, byte[] reportIds, byte[][] payloads, bool[] useFeatures, int[] targetLengths, bool[] readReplies, int[] delaysMs)
    {
        using (var handle = CreateFile(devicePath, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, FILE_FLAG_OVERLAPPED, IntPtr.Zero))
        {
            if (handle.IsInvalid)
            {
                int err = Marshal.GetLastWin32Error();
                throw new Exception("Could not open HID interface (Win32 error " + err + "). Close SteelSeries GG if running.");
            }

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
                    {
                        int err = Marshal.GetLastWin32Error();
                        throw new Exception("Batch[" + p + "] HidD_SetFeature failed (Win32 error " + err + ").");
                    }
                }
                else
                {
                    if (!HidD_SetOutputReport(handle, report, (uint)report.Length))
                    {
                        int err = Marshal.GetLastWin32Error();
                        throw new Exception("Batch[" + p + "] HidD_SetOutputReport failed (Win32 error " + err + ").");
                    }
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
                            uint wait = WaitForSingleObject(ev, 350);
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
                        if (ok && readBytes > 0)
                        {
                            log.Append("[" + p + " RX:");
                            int max = (int)Math.Min(readBytes, 10u);
                            for (int i = 0; i < max; i++) log.Append(" " + inBuf[i].ToString("X2"));
                            log.Append("] ");
                        }
                    }
                    finally
                    {
                        if (ev != IntPtr.Zero) CloseHandle(ev);
                    }
                }

                if (delaysMs[p] > 0)
                {
                    System.Threading.Thread.Sleep(delaysMs[p]);
                }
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
            {
                int err = Marshal.GetLastWin32Error();
                throw new Exception("Could not open HID interface (Win32 error " + err + "). Close SteelSeries GG if running.");
            }

            int bufLen = Math.Max(targetLength, payload.Length + 1);
            byte[] report = new byte[bufLen];
            report[0] = reportId;
            Array.Copy(payload, 0, report, 1, Math.Min(payload.Length, bufLen - 1));

            string status;
            if (useFeature)
            {
                if (!HidD_SetFeature(handle, report, (uint)report.Length))
                {
                    int err = Marshal.GetLastWin32Error();
                    throw new Exception("HidD_SetFeature failed (Win32 error " + err + "). Try switching transport to OutputReport.");
                }
                status = "FeatureReport sent (" + report.Length + " bytes)";
            }
            else
            {
                if (HidD_SetOutputReport(handle, report, (uint)report.Length))
                {
                    status = "SetOutputReport sent (" + report.Length + " bytes)";
                }
                else
                {
                    uint written = 0;
                    if (!WriteFile(handle, report, (uint)report.Length, out written, IntPtr.Zero))
                    {
                        int err = Marshal.GetLastWin32Error();
                        throw new Exception("SetOutputReport/WriteFile failed (Win32 error " + err + ").");
                    }
                    status = "WriteFile OutputReport sent (" + written + " bytes)";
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
                        uint wait = WaitForSingleObject(ev, 350);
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
                    if (ok && readBytes > 0)
                    {
                        var sb = new StringBuilder();
                        int max = (int)Math.Min(readBytes, 16u);
                        for (int i = 0; i < max; i++)
                        {
                            if (i > 0) sb.Append(' ');
                            sb.Append(inBuf[i].ToString("X2"));
                        }
                        status += " | RX: " + sb.ToString();
                    }
                    else
                    {
                        status += " | RX: (timeout)";
                    }
                }
                finally
                {
                    if (ev != IntPtr.Zero) CloseHandle(ev);
                }
            }

            return status;
        }
    }
}
"@

Add-Type -TypeDefinition $HidBridgeSource -Language CSharp

$MimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.mjs'  = 'application/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.svg'  = 'image/svg+xml'
    '.png'  = 'image/png'
    '.jpg'  = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.ico'  = 'image/x-icon'
}

function Send-JsonResponse {
    param(
        [System.Net.HttpListenerResponse]$Response,
        [int]$StatusCode,
        $Object
    )
    $Response.StatusCode = $StatusCode
    $Response.ContentType = 'application/json; charset=utf-8'
    $Response.Headers.Add('Cache-Control', 'no-store')
    $Json = $Object | ConvertTo-Json -Depth 6 -Compress
    $Bytes = [System.Text.Encoding]::UTF8.GetBytes($Json)
    $Response.ContentLength64 = $Bytes.Length
    $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Url)
$Listener.Start()

Write-Host ""
Write-Host "  ======================================================" -ForegroundColor DarkYellow
Write-Host "   APEXILITY + LOCAL HID BRIDGE (Firefox / Any Browser)" -ForegroundColor Cyan
Write-Host "  ======================================================" -ForegroundColor DarkYellow
Write-Host "   Web App:    $Url" -ForegroundColor Green
Write-Host "   Bridge API: ${Url}api/bridge/status" -ForegroundColor Gray
Write-Host "   Press Ctrl+C to stop." -ForegroundColor DarkGray
Write-Host ""

Start-Process $Url

try {
    while ($Listener.IsListening) {
        $Context = $Listener.GetContext()
        $Request = $Context.Request
        $Response = $Context.Response

        # Allow cross-origin calls (so hosted pages can also talk to localhost bridge like OpenMouse)
        $Response.Headers.Add('Access-Control-Allow-Origin', '*')
        $Response.Headers.Add('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        $Response.Headers.Add('Access-Control-Allow-Headers', 'Content-Type')

        if ($Request.HttpMethod -eq 'OPTIONS') {
            $Response.StatusCode = 204
            $Response.OutputStream.Close()
            continue
        }

        $Path = $Request.Url.AbsolutePath

        try {
            # ---- Bridge Health / Info ----
            if ($Path -eq '/api/bridge/status' -and $Request.HttpMethod -eq 'GET') {
                Send-JsonResponse -Response $Response -StatusCode 200 -Object @{
                    ok       = $true
                    name     = 'Apexility Local HID Bridge'
                    version  = '1.0.0'
                    platform = 'windows-win32-hid'
                }
            }
            # ---- Enumerate SteelSeries USB HID Devices ----
            elseif ($Path -eq '/api/hid/devices' -and $Request.HttpMethod -eq 'GET') {
                $vidParam = $Request.QueryString['vid']
                $vid = if ($vidParam) { [int]$vidParam } else { 0x1038 }
                $devices = [ApexilityHidBridge]::EnumerateDevices($vid)
                $mapped = @()
                foreach ($d in $devices) {
                    $mapped += @{
                        path                = $d.Path
                        vendorId            = $d.VendorId
                        productId           = $d.ProductId
                        versionNumber       = $d.VersionNumber
                        productName         = $d.ProductName
                        manufacturer        = $d.Manufacturer
                        usagePage           = $d.UsagePage
                        usage               = $d.Usage
                        inputReportLength   = $d.InputReportLength
                        outputReportLength  = $d.OutputReportLength
                        featureReportLength = $d.FeatureReportLength
                    }
                }
                Send-JsonResponse -Response $Response -StatusCode 200 -Object @{
                    ok      = $true
                    count   = $mapped.Count
                    devices = $mapped
                }
            }
            # ---- Native Background RGB Animation Stream (keeps running when tabbed out / browser closed!) ----
            elseif ($Path -eq '/api/rgb/stream' -and $Request.HttpMethod -eq 'POST') {
                $Reader = New-Object System.IO.StreamReader($Request.InputStream, $Request.ContentEncoding)
                $BodyText = $Reader.ReadToEnd()
                $Reader.Close()
                $Payload = $BodyText | ConvertFrom-Json
                if (-not $Payload.path) { throw "Missing HID device path." }

                $n = $Payload.keys.Count
                $hids = New-Object byte[] $n
                $cols = New-Object double[] $n
                for ($i = 0; $i -lt $n; $i++) {
                    $hids[$i] = [byte]$Payload.keys[$i].hid
                    $cols[$i] = [double]$Payload.keys[$i].col
                }
                if ($null -ne $Payload.r) { $pr = [byte]$Payload.r } else { $pr = [byte]255 }
                if ($null -ne $Payload.g) { $pg = [byte]$Payload.g } else { $pg = [byte]85 }
                if ($null -ne $Payload.b) { $pb = [byte]$Payload.b } else { $pb = [byte]0 }
                if ($null -ne $Payload.brightness) { $br = [int]$Payload.brightness } else { $br = 100 }
                if ($null -ne $Payload.speed) { $sp = [int]$Payload.speed } else { $sp = 50 }

                [ApexilityHidBridge]::StartRgbAnimation($Payload.path, [string]$Payload.mode, $br, $sp, $pr, $pg, $pb, $hids, $cols)
                Send-JsonResponse -Response $Response -StatusCode 200 -Object @{
                    ok      = $true
                    message = "Native bridge RGB stream started ($($Payload.mode) @ 25 FPS)"
                }
            }
            elseif ($Path -eq '/api/rgb/stop' -and $Request.HttpMethod -eq 'POST') {
                [ApexilityHidBridge]::StopRgbAnimation()
                Send-JsonResponse -Response $Response -StatusCode 200 -Object @{
                    ok      = $true
                    message = "Native bridge RGB stream stopped"
                }
            }
            # ---- Read Full 11,500B Onboard Profile on 1 Handle (Read-Modify-Write) ----
            elseif ($Path -eq '/api/hid/read-profile' -and $Request.HttpMethod -eq 'POST') {
                $Reader = New-Object System.IO.StreamReader($Request.InputStream, $Request.ContentEncoding)
                $BodyText = $Reader.ReadToEnd()
                $Reader.Close()
                $Payload = $BodyText | ConvertFrom-Json
                if (-not $Payload.path) { throw "Missing HID device path." }
                $slot = if ($null -ne $Payload.slot) { [byte]$Payload.slot } else { [byte]0x80 }
                $totalLen = if ($null -ne $Payload.length) { [int]$Payload.length } else { 11500 }
                $full = [ApexilityHidBridge]::ReadFullProfile($Payload.path, $slot, $totalLen)
                Send-JsonResponse -Response $Response -StatusCode 200 -Object @{
                    ok     = $true
                    base64 = [Convert]::ToBase64String($full)
                    length = $full.Length
                }
            }
            # ---- Read Onboard Profile Flash Chunk (0x83 + HidD_GetFeature) ----
            elseif ($Path -eq '/api/hid/read-chunk' -and $Request.HttpMethod -eq 'POST') {
                $Reader = New-Object System.IO.StreamReader($Request.InputStream, $Request.ContentEncoding)
                $BodyText = $Reader.ReadToEnd()
                $Reader.Close()
                $Payload = $BodyText | ConvertFrom-Json
                if (-not $Payload.path) { throw "Missing HID device path." }
                $slot = if ($null -ne $Payload.slot) { [byte]$Payload.slot } else { [byte]0x80 }
                $offset = if ($null -ne $Payload.offset) { [uint16]$Payload.offset } else { [uint16]1000 }
                $length = if ($null -ne $Payload.length) { [uint16]$Payload.length } else { [uint16]500 }
                $resp = [ApexilityHidBridge]::ReadFlashChunk($Payload.path, $slot, $offset, $length)
                Send-JsonResponse -Response $Response -StatusCode 200 -Object @{
                    ok    = $true
                    bytes = [int[]]$resp
                }
            }
            # ---- Send Atomic Single-Handle HID Batch ----
            elseif ($Path -eq '/api/hid/batch' -and $Request.HttpMethod -eq 'POST') {
                $Reader = New-Object System.IO.StreamReader($Request.InputStream, $Request.ContentEncoding)
                $BodyText = $Reader.ReadToEnd()
                $Reader.Close()

                $Payload = $BodyText | ConvertFrom-Json
                if (-not $Payload.path) { throw "Missing HID device path." }

                $n = $Payload.frames.Count
                $rIds = New-Object byte[] $n
                $pays = New-Object 'byte[][]' $n
                $feats = New-Object bool[] $n
                $lens = New-Object int[] $n
                $reads = New-Object bool[] $n
                $delays = New-Object int[] $n

                for ($i = 0; $i -lt $n; $i++) {
                    $f = $Payload.frames[$i]
                    if ($null -ne $f.reportId) { $rIds[$i] = [byte]$f.reportId } else { $rIds[$i] = [byte]0 }
                    $bArr = New-Object byte[] ($f.bytes.Count)
                    for ($j = 0; $j -lt $f.bytes.Count; $j++) { $bArr[$j] = [byte]$f.bytes[$j] }
                    $pays[$i] = $bArr
                    $feats[$i] = ($f.mode -ne 'output')
                    if ($null -ne $f.reportLength) { $lens[$i] = [int]$f.reportLength } else { $lens[$i] = 65 }
                    $reads[$i] = ($f.readReply -eq $true)
                    if ($null -ne $f.delayMs) { $delays[$i] = [int]$f.delayMs } else { $delays[$i] = 0 }
                }

                $msg = [ApexilityHidBridge]::SendBatch($Payload.path, $rIds, $pays, $feats, $lens, $reads, $delays)
                Send-JsonResponse -Response $Response -StatusCode 200 -Object @{
                    ok      = $true
                    message = $msg
                }
            }
            # ---- Send HID Report ----
            elseif ($Path -eq '/api/hid/send' -and $Request.HttpMethod -eq 'POST') {
                $Reader = New-Object System.IO.StreamReader($Request.InputStream, $Request.ContentEncoding)
                $BodyText = $Reader.ReadToEnd()
                $Reader.Close()

                $Payload = $BodyText | ConvertFrom-Json
                if (-not $Payload.path) {
                    throw "Missing HID device path."
                }

                $ByteList = New-Object byte[] ($Payload.bytes.Count)
                for ($i = 0; $i -lt $Payload.bytes.Count; $i++) {
                    $ByteList[$i] = [byte]$Payload.bytes[$i]
                }

                $useFeature = ($Payload.mode -ne 'output')
                if ($null -ne $Payload.reportId) { $reportId = [byte]$Payload.reportId } else { $reportId = [byte]0 }
                if ($null -ne $Payload.reportLength) { $targetLen = [int]$Payload.reportLength } else { $targetLen = 65 }

                $readReply = ($Payload.readReply -eq $true)
                $msg = [ApexilityHidBridge]::SendReport($Payload.path, $reportId, $ByteList, $useFeature, $targetLen, $readReply)
                Send-JsonResponse -Response $Response -StatusCode 200 -Object @{
                    ok      = $true
                    message = $msg
                }
            }
            # ---- Static Web App Files ----
            else {
                $RelPath = [Uri]::UnescapeDataString($Path.TrimStart('/'))
                if ([string]::IsNullOrWhiteSpace($RelPath)) { $RelPath = 'index.html' }

                $FullPath = Join-Path $Root ($RelPath -replace '/', '\')
                $FullPath = [System.IO.Path]::GetFullPath($FullPath)

                if ($FullPath.StartsWith($Root, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $FullPath -PathType Leaf)) {
                    $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
                    $Response.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { 'application/octet-stream' }
                    $Response.Headers.Add('Cache-Control', 'no-cache')
                    $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
                    $Response.ContentLength64 = $Bytes.Length
                    $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
                } else {
                    $Response.StatusCode = 404
                    $NotFound = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $RelPath")
                    $Response.ContentLength64 = $NotFound.Length
                    $Response.OutputStream.Write($NotFound, 0, $NotFound.Length)
                }
            }
        } catch {
            Send-JsonResponse -Response $Response -StatusCode 500 -Object @{
                ok    = $false
                error = $_.Exception.Message
            }
        }

        $Response.OutputStream.Close()
    }
} finally {
    $Listener.Stop()
    $Listener.Close()
}
