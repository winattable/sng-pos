# SNG POS — Local Windows RAW ESC/POS Print Bridge (Zero Dependencies)
# Listens on http://127.0.0.1:9101/ and sends raw ESC/POS bytes straight to POS-58
# using winspool.drv (pDataType = "RAW"), bypassing Chrome & Windows GDI 3276mm blank-roll bugs.

param(
    [int]$Port = 9101,
    [string]$DefaultPrinter = "POS-58"
)

$ErrorActionPreference = "Stop"

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public class RawPrinterHelper {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public class DOCINFOA {
        [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
    }

    [DllImport("winspool.drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
    public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);

    [DllImport("winspool.drv", EntryPoint = "ClosePrinter", SetLastError = true)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);

    [DllImport("winspool.drv", EntryPoint = "EndDocPrinter", SetLastError = true)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "StartPagePrinter", SetLastError = true)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "EndPagePrinter", SetLastError = true)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "WritePrinter", SetLastError = true)]
    public static extern bool WritePrinter(IntPtr hPrinter, byte[] pBytes, int dwCount, out int dwWritten);

    public static bool SendBytesToPrinter(string printerName, byte[] bytes, string docName) {
        IntPtr hPrinter;
        if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) {
            throw new Exception("OpenPrinter failed for '" + printerName + "' (Win32 error " + Marshal.GetLastWin32Error() + ")");
        }
        try {
            DOCINFOA di = new DOCINFOA { pDocName = docName, pDataType = "RAW" };
            if (!StartDocPrinter(hPrinter, 1, di)) {
                throw new Exception("StartDocPrinter failed (Win32 error " + Marshal.GetLastWin32Error() + ")");
            }
            try {
                if (!StartPagePrinter(hPrinter)) {
                    throw new Exception("StartPagePrinter failed (Win32 error " + Marshal.GetLastWin32Error() + ")");
                }
                try {
                    int written = 0;
                    if (!WritePrinter(hPrinter, bytes, bytes.Length, out written)) {
                        throw new Exception("WritePrinter failed (Win32 error " + Marshal.GetLastWin32Error() + ")");
                    }
                    return written == bytes.Length;
                } finally {
                    EndPagePrinter(hPrinter);
                }
            } finally {
                EndDocPrinter(hPrinter);
            }
        } finally {
            ClosePrinter(hPrinter);
        }
    }
}
"@

$listener = New-Object System.Net.HttpListener
$prefix = "http://127.0.0.1:$Port/"
$listener.Prefixes.Add($prefix)
$listener.Start()
Write-Host "SNG RAW Print Bridge listening at $prefix (default printer: $DefaultPrinter)"

function Send-Json {
    param($Response, [int]$StatusCode, [object]$Payload)
    $json = $Payload | ConvertTo-Json -Compress -Depth 4
    $buf = [System.Text.Encoding]::UTF8.GetBytes($json)
    $Response.StatusCode = $StatusCode
    $Response.ContentType = "application/json; charset=utf-8"
    $Response.ContentLength64 = $buf.Length
    $Response.OutputStream.Write($buf, 0, $buf.Length)
    $Response.OutputStream.Close()
}

try {
    while ($listener.IsListening) {
        $ctx = $listener.GetContext()
        $req = $ctx.Request
        $res = $ctx.Response

        $origin = $req.Headers["Origin"]
        if ($origin -and (
            $origin -match '^http://(127\.0\.0\.1|localhost)(:\d+)?$' -or
            $origin -match '^https?://sng\.unaux\.com$' -or
            $origin -match '^https://winattable\.github\.io$' -or
            $origin -match '^https://(app|admin)\.sngpos\.in$'
        )) {
            $res.Headers.Add("Access-Control-Allow-Origin", $origin)
        } else {
            $res.Headers.Add("Access-Control-Allow-Origin", "*")
        }
        $res.Headers.Add("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        $res.Headers.Add("Access-Control-Allow-Headers", "Content-Type")
        $res.Headers.Add("Access-Control-Allow-Private-Network", "true")

        if ($req.HttpMethod -eq "OPTIONS") {
            $res.StatusCode = 204
            $res.OutputStream.Close()
            continue
        }

        $path = $req.Url.AbsolutePath.TrimEnd('/')
        if ($req.HttpMethod -eq "GET" -and ($path -eq "" -or $path -eq "/health")) {
            $printers = @(Get-Printer -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
            $active = if ($printers -contains $DefaultPrinter) { $DefaultPrinter } elseif ($printers.Count -gt 0) { $printers[0] } else { "" }
            Send-Json $res 200 @{ ok = $true; printer = $active; printers = $printers }
            continue
        }

        if ($req.HttpMethod -eq "POST" -and $path -eq "/print-raw") {
            try {
                $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
                $bodyText = $reader.ReadToEnd()
                $reader.Close()
                $body = $bodyText | ConvertFrom-Json
                $printerName = if ($body.printer) { [string]$body.printer } else { $DefaultPrinter }
                $docName = if ($body.docName) { [string]$body.docName } else { "SNG POS Receipt" }
                $bytes = [System.Convert]::FromBase64String([string]$body.dataBase64)
                $sent = [RawPrinterHelper]::SendBytesToPrinter($printerName, $bytes, $docName)
                Send-Json $res 200 @{ ok = $sent; printer = $printerName; bytes = $bytes.Length }
            } catch {
                Send-Json $res 500 @{ ok = $false; error = $_.Exception.Message }
            }
            continue
        }

        Send-Json $res 404 @{ ok = $false; error = "Not found: $path" }
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
