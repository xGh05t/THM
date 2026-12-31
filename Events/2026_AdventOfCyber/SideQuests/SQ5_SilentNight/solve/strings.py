import re, sys
for f in sys.argv[1:]:
    d = open(f, "rb").read()
    print("==", f.split("\\")[-1])
    for m in re.finditer(rb"[\x20-\x7e]{5,}", d):
        print(f"{m.start():#x}\tA\t{m.group().decode()}")
    for m in re.finditer(rb"(?:[\x20-\x7e]\x00){5,}", d):
        print(f"{m.start():#x}\tU\t{m.group().decode('utf-16le')}")
