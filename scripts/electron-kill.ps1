param(
    [Parameter(Mandatory = $true)]
    [ValidateRange(1, 2147483647)]
    [int]$ProcessId
)

& taskkill.exe /PID $ProcessId /T /F
exit $LASTEXITCODE
