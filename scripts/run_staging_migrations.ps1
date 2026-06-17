<#
PowerShell helper to run SQL migration files against a staging Azure SQL database.
Usage example:
  $env:DB_SERVER = 'my-staging-server.database.windows.net'
  $env:DB_NAME = 'mydb-staging'
  $env:DB_USER = 'deployuser'
  # Prefer using a secure method for password (Azure Key Vault / CI secret). You can pass as parameter or prompt.
  ./run_staging_migrations.ps1 -Password (Read-Host -AsSecureString)

This script runs each .sql file in `azure-functions/migrations/` in alphanumeric order.
It assumes `sqlcmd` is available in PATH.
#>

param(
  [Parameter(Mandatory=$false)]
  [string]$Server = $env:DB_SERVER,

  [Parameter(Mandatory=$false)]
  [string]$Database = $env:DB_NAME,

  [Parameter(Mandatory=$false)]
  [string]$User = $env:DB_USER,

  [Parameter(Mandatory=$false)]
  [System.Security.SecureString]$Password
)

if (-not $Server -or -not $Database -or -not $User) {
  Write-Error "Missing required environment variables. Set DB_SERVER, DB_NAME, DB_USER or pass params."
  exit 2
}

if (-not $Password) {
  Write-Host "Please enter the SQL password for $User@$Server"
  $Password = Read-Host -AsSecureString
}

# Convert secure string to plain (sqlcmd won't accept securestring). In CI prefer using integrated auth.
$BSTR = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($Password)
$PlainPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($BSTR)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($BSTR)

$migrationsPath = Join-Path $PSScriptRoot '..\azure-functions\migrations'
if (-not (Test-Path $migrationsPath)) {
  Write-Error "Migrations folder not found: $migrationsPath"
  exit 3
}

$files = Get-ChildItem -Path $migrationsPath -Filter '*.sql' | Sort-Object Name
if ($files.Count -eq 0) {
  Write-Host "No .sql files found in $migrationsPath"
  exit 0
}

Write-Host "Found $($files.Count) migration files. Running them in order..."
foreach ($f in $files) {
  Write-Host "--> Running $($f.Name)"
  $path = $f.FullName
  $cmd = "sqlcmd -S $Server -d $Database -U $User -P `"$PlainPassword`" -i `"$path`" -b"
  Write-Host $cmd
  $exit = cmd /c $cmd
  if ($LASTEXITCODE -ne 0) {
    Write-Error "Migration $($f.Name) failed with exit code $LASTEXITCODE"
    exit $LASTEXITCODE
  }
}

Write-Host "All migrations applied successfully."
