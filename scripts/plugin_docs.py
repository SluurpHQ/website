"""The official plugins' docs, read from the registry at each plugin's newest release, as pages of /docs.

    python scripts/plugin_docs.py                         # from the registry checkout beside the site, ../sluurp-plugins
    python scripts/plugin_docs.py --registry github       # from GitHub: SluurpHQ/plugins
    python scripts/plugin_docs.py --tar /tmp/plugin-docs.tar.gz  # also packed, for deploy.sh

Every plugin keeps its docs in its own folder, `docs/*.md` with front matter (title, description, section, order)
and its pictures beside them. Sealed (commercial) plugins publish theirs in the same public registry, so one place
holds them all. Each page is checked against the registry's index (its SHA-256), written to routes/docs/ (its
pictures to docs-img/plugins/<plugin>/), and listed in routes/docs/.gitignore: they are not committed here. The
sidebar, /llms-full.txt and the docs search read them as any page. What was fetched is kept in a cache, so a run
while the registry is unreachable writes the last good copy.
"""
import argparse, hashlib, io, json, os, pathlib, re, sys, tarfile, urllib.request

HERE = pathlib.Path(__file__).resolve().parent.parent
REPO = "SluurpHQ/plugins"
CACHE = pathlib.Path(os.environ.get("SLUURP_DOCS_CACHE") or pathlib.Path.home() / ".cache" / "sluurp-plugin-docs")
MARK = "# Written by scripts/plugin_docs.py: the plugins' docs, read from their registry. Not committed.\n"


def version_key(v):
    core, _, pre = v.partition("-")
    return (tuple(int(x) for x in core.split(".")), pre == "", pre)


def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "sluurp-website"}), timeout=20) as r:
        return r.read()


def reader(registry):
    """The registry's index and a way to read a plugin's file at a version."""
    if registry != "github":
        root = pathlib.Path(registry)
        return json.loads((root / "index.json").read_text(encoding="utf8")), lambda name, version, path: (root / name / path).read_bytes()
    index = json.loads(fetch(f"https://raw.githubusercontent.com/{REPO}/HEAD/index.json"))
    return index, lambda name, version, path: fetch(f"https://raw.githubusercontent.com/{REPO}/{name}@{version}/{name}/{path}")


def collect(registry):
    """Every plugin's docs at its newest release: {plugin: (version, {path: bytes})}, from the cache when unreachable."""
    try:
        index, read = reader(registry)
    except OSError as e:
        print(f"the registry could not be read ({e}): using the last good copy", file=sys.stderr)
        return from_cache()
    out = {}
    for name, entry in sorted(index.get("plugins", {}).items()):
        versions = sorted(entry.get("versions", {}), key=version_key)
        if not versions:
            continue
        version = versions[-1]
        files = {p: h for p, h in entry["versions"][version].get("files", {}).items() if p.startswith("docs/")}
        if not any(p.endswith(".md") for p in files):
            continue
        cached = CACHE / f"{name}@{version}"
        got = {}
        try:
            for path, want in files.items():
                body = read(name, version, path)
                if hashlib.sha256(body).hexdigest() != want:
                    raise ValueError(f"{name}@{version}: {path} is not the file the index lists")
                got[path] = body
        except (OSError, ValueError) as e:
            print(f"{name}: {e}; using the last good copy", file=sys.stderr)
            got = read_cache(name)
            if got is None:
                continue
            version, got = got
        else:
            for path, body in got.items():
                (cached / path).parent.mkdir(parents=True, exist_ok=True)
                (cached / path).write_bytes(body)
        out[name] = (version, got)
    return out


def collect_pro(root, have):
    """The commercial plugins' docs from their own checkout, for those the registry gave none: {plugin: (version, files)}."""
    out = {}
    if not root.is_dir():
        return out
    for meta in sorted(root.glob("*/plugin.json")):
        name = meta.parent.name
        docs = meta.parent / "docs"
        if name in have or not any(docs.glob("*.md")):
            continue
        version = json.loads(meta.read_text(encoding="utf8")).get("version", "0.0.0")
        out[name] = (version, {f"docs/{f.relative_to(docs).as_posix()}": f.read_bytes() for f in docs.rglob("*") if f.is_file()})
    return out


def read_cache(name):
    kept = sorted((d for d in CACHE.glob(f"{name}@*") if d.is_dir()), key=lambda d: version_key(d.name.split("@", 1)[1]))
    if not kept:
        return None
    d = kept[-1]
    return d.name.split("@", 1)[1], {str(f.relative_to(d)).replace("\\", "/"): f.read_bytes() for f in d.rglob("*") if f.is_file()}


def from_cache():
    names = {d.name.split("@", 1)[0] for d in CACHE.glob("*@*") if d.is_dir()} if CACHE.exists() else set()
    return {n: c for n in sorted(names) if (c := read_cache(n))}


def write(docs):
    """The pages into routes/docs/ and their pictures into docs-img/plugins/: what was written, by path."""
    pages_dir, img_dir = HERE / "routes" / "docs", HERE / "docs-img" / "plugins"
    ignore = pages_dir / ".gitignore"
    # The previous run's pages go first: a page a plugin dropped is not left behind.
    if ignore.exists():
        for line in ignore.read_text(encoding="utf8").splitlines():
            if line and not line.startswith("#") and line != ".gitignore":
                (pages_dir / line).unlink(missing_ok=True)
    committed = {p.name for p in pages_dir.glob("*.md")}
    written, names = [], []
    for plugin, (version, files) in docs.items():
        for path, body in sorted(files.items()):
            rel = path[len("docs/"):]
            if path.endswith(".md"):
                if "/" in rel:
                    continue
                if rel in committed:
                    print(f"{plugin}: routes/docs/{rel} is the website's own page; the plugin's is left out", file=sys.stderr)
                    continue
                # One kind of line end, as the site's own pages have: a page from a Windows checkout comes with \r\n.
                text = body.decode("utf8").replace("\r\n", "\n")
                # Its pictures, beside it in the plugin, are at /docs-img/plugins/<plugin>/ here.
                text = re.sub(r"(!\[[^\]]*\]\()(?!https?:|/|data:)([^)\s]+)\)", lambda m: f"{m.group(1)}/docs-img/plugins/{plugin}/{m.group(2)})", text)
                (pages_dir / rel).write_text(text, encoding="utf8", newline="\n")
                names.append(rel)
                written.append((f"routes/docs/{rel}", text.encode("utf8")))
            else:
                to = img_dir / plugin / rel
                to.parent.mkdir(parents=True, exist_ok=True)
                to.write_bytes(body)
                written.append((f"docs-img/plugins/{plugin}/{rel}", body))
        print(f"{plugin}@{version}: {sum(1 for p in files if p.endswith('.md'))} page(s)")
    ignore.write_text(MARK + ".gitignore\n" + "".join(f"{n}\n" for n in sorted(names)), encoding="utf8", newline="\n")
    img_dir.mkdir(parents=True, exist_ok=True)
    (img_dir / ".gitignore").write_text(MARK + "*\n", encoding="utf8", newline="\n")
    return written


def pack(written, to):
    with tarfile.open(to, "w:gz") as tar:
        for path, body in written:
            info = tarfile.TarInfo(f"website/{path}")
            info.size = len(body)
            tar.addfile(info, io.BytesIO(body))


def main():
    a = argparse.ArgumentParser(description="The plugins' docs, as pages of /docs")
    a.add_argument("--registry", default=str(HERE.parent / "sluurp-plugins"), help="a registry checkout, or github for SluurpHQ/plugins")
    a.add_argument("--tar", help="also pack what was written, under website/, for deploy.sh")
    a.add_argument("--pro", default=str(HERE.parent / "sluurp-plugins-pro"), help="the commercial plugins' checkout, whose docs their sealed releases do not carry yet")
    a = a.parse_args()
    docs = collect(a.registry)
    docs.update(collect_pro(pathlib.Path(a.pro), docs))
    written = write(docs)
    if a.tar:
        pack(written, a.tar)


if __name__ == "__main__":
    main()
