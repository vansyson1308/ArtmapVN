# R17 — Windows OSRM builder dependency repair (2027-01-02)

R16 workflow 53260693284 Linux succeeded, including two clean unpack smokes
and the real browser. Windows job 164940176196 failed before graph extraction:
osrm-extract.exe terminated with -1073741515 (0xC0000135, DLL not found).
The pinned official OSRM Windows archive (56d98d…aa76) contains no DLLs.
PE import inspection established that extract needs bz2.dll and tbb12.dll,
partition/customize need tbb12.dll. The upstream tagged source
d3e0a354350b3e370e9124d43bcf6e22e85cf11c conanfile.py uses bzip2/1.0.8
and onetbb/2021.12.0. Official oneTBB x64 VC14 redistributables and stock
bzip2 source archives were retrieved and SHA-256 pinned. Every named TBB
import of the five CLI tools using it was found in the exact TBB DLL.
The DLLs are exclusively CI builder inputs, not packaged user runtime assets.
Build bzip2 with MSVC and use its stock export list; verify all four CLI
executables can start with --version before graph generation. Run all
existing native Windows graph, clean ZIP, Unicode path, real browser and
cleanup gates. This is a diagnosed missing dependency repair, not a Windows
pass; R15 loopback readiness is also still unproven on Windows.

Local checks: all 11 named bzip2 imports are listed by the stock export
definition, all 91 TBB import occurrences across five EXEs match the official
DLL, 37/37 Node unit tests pass and production build succeeds. No Windows
execution on Linux is implied by static PE inspection.
