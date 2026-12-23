"""Capture a reviewed, self-contained page in an isolated WebView2 profile."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
DOTNET = Path(r"C:\Program Files\dotnet")
ASSEMBLIES = Path(r"C:\Program Files\Microsoft Office\root\Office16\ADDINS\Microsoft Power Query for Excel Integrated\bin")
BRIDGES = ("Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll")
NAMED_KEYS = {"Enter":13, "Space":32, "Tab":9, "Escape":27, "ArrowLeft":37,
              "ArrowUp":38, "ArrowRight":39, "ArrowDown":40, "Backspace":8}
HELP = """Use for a trusted, self-contained local HTML page inside the project. Requires
existing permission for an offline Windows WebView2 process and a private profile.
Run from the project root. Example:
  python -I studio/tools/preview/check.py index.html shot:start click:#go key:ArrowRight wait:500 shot:after
Actions (in order): click:CSS or tap:X,Y, key:Enter/Space/Tab/Escape/Backspace/ArrowLeft
etc. or one letter/digit, wait:MS, reload, shot:NAME. Quote CSS with spaces.
See README.md beside this script for scope, dependencies and evidence limits."""


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def target(root, raw):
    rel = Path(raw)
    if rel.anchor or '..' in rel.parts or ':' in raw or rel.suffix.lower() not in ('.htm','.html'):
        raise ValueError("Provide a relative HTML path inside the project")
    p = root / rel
    for child in (p, *p.parents):
        if child == root:
            break
        if child.is_symlink() or getattr(child.lstat(),"st_file_attributes",0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
            raise ValueError("Linked inputs are not supported")
    if not p.is_file() or p.stat().st_nlink != 1 or p.resolve() != p or not p.is_relative_to(root):
        raise ValueError("Expected one local page")
    return p


def parse(tokens, width, height):
    if not (320 <= width <= 2560 and 240 <= height <= 1600 and 1 <= len(tokens) <= 60):
        raise ValueError("Unsupported viewport or step count")
    actions, pictures, delay = [], set(), 0
    for token in tokens:
        op, _, arg = token.partition(":")
        if op == "shot" and re.fullmatch("[A-Za-z][A-Za-z0-9_-]{0,39}",arg) and arg.lower() not in pictures:
            if re.fullmatch("CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9]",arg.upper()):
                raise ValueError("Reserved file name")
            pictures.add(arg.lower())
        elif op == "key" and (arg in NAMED_KEYS or re.fullmatch("[a-zA-Z0-9]",arg)):
            arg = [arg, NAMED_KEYS.get(arg, ord(arg[0].upper()))]
        elif op == "click" and 0 < len(arg) <= 300:
            pass
        elif op == "tap" and re.fullmatch("[0-9]{1,4},[0-9]{1,4}",arg):
            arg = list(map(int,arg.split(",")))
            if arg[0] >= width or arg[1] >= height:
                raise ValueError("Point outside viewport")
        elif op == "wait" and re.fullmatch("[0-9]{1,5}",arg):
            arg = int(arg)
            delay += arg
        elif token != "reload":
            raise ValueError(f"Unknown, invalid or duplicate step {token!r}")
        actions.append([op,arg])
    if delay > 30000 or not 1 <= len(pictures) <= 12:
        raise ValueError("Limit total wait to 30s and use 1-12 unique shots")
    return actions


def version(parent):
    choices = [p for p in parent.iterdir() if re.fullmatch(r"10\.\d+\.\d+",p.name)]
    if not choices:
        raise ValueError("No installed .NET 10 "+parent.name)
    return max(choices, key=lambda p:tuple(map(int,p.name.split("."))))


def compile_host(work, env):
    csc = version(DOTNET/"sdk")/"Roslyn/bincore/csc.dll"
    refs = {}
    for pack in ("Microsoft.NETCore.App.Ref","Microsoft.WindowsDesktop.App.Ref"):
        for file in (version(DOTNET/"packs"/pack)/"ref/net10.0").glob("*.dll"):
            refs[file.name] = file
    for name in BRIDGES:
        # Local runtime binding only. No vendor binaries ship with this tool.
        shutil.copyfile(ASSEMBLIES/name, work/name)
        if name != "WebView2Loader.dll":
            refs[name] = work/name
    args = ["/nologo","/nostdlib+","/target:exe","/platform:x64","/out:Preview.dll"]
    args.extend('/reference:"'+str(p)+'"' for p in refs.values())
    args.append('"'+str(HERE/"Preview.cs")+'"')
    (work/"compile.rsp").write_text("\n".join(args),encoding="utf-8-sig")
    subprocess.run([DOTNET/"dotnet.exe",csc,"/noconfig","@compile.rsp"],
                   cwd=work, env=env, check=True, timeout=30)
    config = {"runtimeOptions":{"tfm":"net10.0","framework":{
        "name":"Microsoft.WindowsDesktop.App","version":"10.0.0"}}}
    (work/"Preview.runtimeconfig.json").write_text(json.dumps(config),encoding="utf8")


def run(args):
    root = Path.cwd().resolve()
    page = target(root, args.page)
    before = sha(page)
    steps = parse(args.actions, args.width, args.height)
    if sys.platform != "win32" or not (DOTNET/"dotnet.exe").is_file():
        raise ValueError("Requires Windows x64 with installed .NET 10, desktop pack and WebView2 assemblies")
    if any(k.upper().startswith("WEBVIEW2_") for k in os.environ):
        raise ValueError("WebView2 overrides detected. Check environment before testing.")
    parent = root/"evidence"
    parent.mkdir(exist_ok=True)
    if parent.resolve() != parent or parent.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT:
        raise ValueError("Use a local evidence directory")
    out = Path(tempfile.mkdtemp(dir=parent, prefix="preview-"))
    work = Path(tempfile.mkdtemp(dir=out, prefix="private-"))
    try:
        print(f"Private output {out.relative_to(root)}",flush=True)
        env = dict(os.environ, DOTNET_CLI_TELEMETRY_OPTOUT="1", DOTNET_CLI_HOME=str(work))
        compile_host(work,env)
        data = dict(page=str(page),width=args.width,height=args.height,steps=steps)
        (work/"plan.json").write_text(json.dumps(data),encoding="utf8")
        subprocess.run([DOTNET/"dotnet.exe","Preview.dll"],cwd=work,env=env,check=True,timeout=90)
        if sha(target(root,args.page)) != before:
            raise ValueError("Input changed during test")
        images = {}
        for action,value in steps:
            if action != "shot":
                continue
            png = out/(value+".png")
            header = png.read_bytes()[:24]
            if (header[:8]!=b"\x89PNG\r\n\x1a\n" or int.from_bytes(header[16:20],"big")!=args.width
                    or int.from_bytes(header[20:24],"big")!=args.height):
                raise ValueError("Unexpected screenshot dimensions")
            images[png.name] = sha(png)
        record = dict(page=args.page, sha256=before, viewport=[args.width,args.height],
                      actions=args.actions, images=images, runtime=(work/"runtime.txt").read_text(),
                      tool={f:sha(HERE/f) for f in ("check.py","Preview.cs")})
        with (out/"capture.json").open("x",encoding="utf8") as stream:
            json.dump(record,stream,indent=2)
        print("Captured",before,*images,"Inspect pictures before making any claim.")
    finally:
        # Delete only our disposable child. Never remove earlier evidence or project folders.
        for _ in range(12):
            try:
                if work.parent != out or work.resolve() != work or not work.is_relative_to(root):
                    break
                shutil.rmtree(work)
                break
            except OSError:
                time.sleep(.25)
        if work.exists():
            print("Private runtime residue. Do not distribute",work,file=sys.stderr)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=HELP,formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("page")
    parser.add_argument("actions",nargs="+")
    parser.add_argument("--width",type=int,default=1200)
    parser.add_argument("--height",type=int,default=800)
    try:
        run(parser.parse_args())
    except (OSError,ValueError,subprocess.SubprocessError) as e:
        sys.exit("No verified capture. "+str(e))
