# Simple PowerShell HTTP Server
# Serves static files on http://localhost:8000

$port = 8000
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")

try {
    $listener.Start()
    Write-Host "Server started at http://localhost:$port/" -ForegroundColor Green
    Write-Host "Press Ctrl+C to stop the server." -ForegroundColor Yellow
} catch {
    Write-Error "Failed to start listener: $_"
    exit
}

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".gif"  = "image/gif"
    ".mp3"  = "audio/mpeg"
    ".mp4"  = "video/mp4"
    ".wav"  = "audio/wav"
    ".ico"  = "image/x-icon"
}

$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Definition
if ([string]::IsNullOrEmpty($scriptPath)) {
    $scriptPath = Get-Location
}

while ($listener.IsListening) {
    try {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        $urlPath = $request.Url.LocalPath
        if ($urlPath -eq "/") {
            $urlPath = "/index.html"
        }

        # Decode URL coding
        $decodedPath = [System.Web.HttpUtility]::UrlDecode($urlPath)
        $filePath = Join-Path $scriptPath $decodedPath

        if (Test-Path $filePath -PathType Leaf) {
            $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
            $mime = $mimeTypes[$ext]
            if ($null -eq $mime) {
                $mime = "application/octet-stream"
            }

            $response.ContentType = $mime
            $response.StatusCode = 200

            # Set CORS header
            $response.Headers.Add("Access-Control-Allow-Origin", "*")

            # Read file bytes
            $bytes = [System.IO.File]::ReadAllBytes($filePath)
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
        } else {
            # Return 404
            $response.StatusCode = 404
            $response.ContentType = "text/plain; charset=utf-8"
            $msg = "404 Not Found: $urlPath"
            $bytes = [System.Text.Encoding]::UTF8.GetBytes($msg)
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
            Write-Host "404 Not Found: $urlPath" -ForegroundColor Red
        }
        $response.Close()
    } catch {
        if ($listener.IsListening) {
            Write-Host "Error processing request: $_" -ForegroundColor Red
        }
    }
}
