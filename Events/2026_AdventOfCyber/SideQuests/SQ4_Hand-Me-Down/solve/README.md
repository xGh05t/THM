# SQ4 Hand-Me-Down - solve kit

Target: TBL-JUMP-01, 10.64.132.75. Recovered creds: `testuser` / `Timberline2026!`
RDP in with Remmina and share a local folder (mounts on the box as `\\tsclient\<name>`).

## 0. Recon
rustscan / nmap: only 22 (OpenSSH for Windows) and 3389 (RDP) open. Standalone box,
local accounts only. SSH rejects password auth (publickey only), so work over RDP.

## 1. Find the agent
Tray `TimberlineHealthTray.exe` runs in the user session. The real logic is the
SYSTEM service `TimberlineDHS`:
  svchost.exe -k TimberlineGroup
  -> C:\Program Files\Timberline Systems\Device Health\core\TimberlineHealthCore.dll
The `core` folder is not readable as `testuser`.

## 2. Leftovers the contractor left behind
  C:\ProgramData\Timberline Systems\Device Health\crashdumps\svchost.exe.4392.dmp  (full memory)
  C:\symCache\TimberlineHealthCore.pdb   (service symbols)
  C:\symCache\TimberlineHealthExt.pdb    (undocumented "support extension" symbols)
Copy them to the RDP share for offline analysis. Debugging Tools for Windows and
System Informer are already on the box under C:\Tools and the Windows Kits path.

## 3. User flag
See windbg.txt step 2. `!peb` on the dump -> TDHA_LICENCE_KEY=THM{cr4sh_dump5_n3v3r_f0rg3t}

## 4. The debug switch
`IsDebugLoggingEnabled` checks only that this file OPENS, nothing about its owner
or contents:
  C:\ProgramData\Timberline Systems\Device Health\logs\TDHADEBUG.log
The `logs` folder grants Users write (RX,WD). Create the file:
  type nul > "C:\ProgramData\Timberline Systems\Device Health\logs\TDHADEBUG.log"
The service relaunches the tray in support mode and loads TimberlineHealthExt.dll,
which opens the service (PROCESS_ALL_ACCESS, PID 2356) and leaves the handle in the
user-session tray.

## 5. Spawn SYSTEM (parent process spoofing)
Build on Kali:
  x86_64-w64-mingw32-gcc -municode -O2 -o spawn.exe spawn.c
Copy spawn.exe + read-flags.bat to the box. Get the support-mode tray PID and the
leaked handle value (System Informer Handles tab, or windbg.txt step 3), then:
  spawn.exe <TRAY_PID> <HANDLE_HEX> "cmd.exe /c C:\Users\Public\read-flags.bat"
spawn.exe duplicates the handle out of the tray and names the SYSTEM service as the
parent of a new process, which inherits the SYSTEM primary token.
  type C:\Users\Public\flag.txt  -> THM{4_d00r_k3pt_0p3n_f0r_y}

## Cleanup
Delete the TDHADEBUG.log to drop support mode. Remove spawn.exe, read-flags.bat,
out.txt and flag.txt from C:\Users\Public.
