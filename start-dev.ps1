Write-Host "Menjalankan Not Financial Advice (Go Backend + Next.js Frontend)..." -ForegroundColor Green

$backendJob = Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; .\nfa-server.exe" -PassThru
Start-Sleep -Seconds 2
$frontendJob = Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; npm run dev" -PassThru

Write-Host "Backend API berjalan di: http://localhost:8080" -ForegroundColor Cyan
Write-Host "Frontend Web berjalan di: http://localhost:3000" -ForegroundColor Cyan
Write-Host "Akun Demo: demo@notfinancialadvice.id / Demo1234!" -ForegroundColor Yellow
