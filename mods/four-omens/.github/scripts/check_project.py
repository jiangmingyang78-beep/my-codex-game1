"""Validate a Four Omens checkout, including the data-only first installment."""
import argparse
import json
import re
import wave
from pathlib import Path
from xml.etree import ElementTree

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
CORE = ROOT / "[C#] ChineseDivination"
PACK = ROOT / "[CP] ChineseDivination"
TOKEN = re.compile(r"{{\s*(\w+)\s*}}")
I18N = re.compile(r"{{i18n:\s*([\w.-]+)\s*}}")


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def read(path):
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"), object_pairs_hook=unique_keys)
    except ValueError as error:
        raise ValueError(f"{path}: {error}") from error


def require(condition, message):
    if not condition:
        raise ValueError(message)


def translations(folder):
    base = read(folder / "i18n/default.json")
    english = read(folder / "i18n/en.json")
    require(base.keys() == english.keys(), f"{folder.name}: translation keys differ")
    for key, value in base.items():
        require(value.strip() and english[key].strip(), f"Empty: {key}")
        require(sorted(TOKEN.findall(value)) == sorted(TOKEN.findall(english[key])),
                f"Different interpolation fields: {key}")
    return base


def get_patches(path):
    for patch in read(path)["Changes"]:
        if patch["Action"] == "Include":
            yield from get_patches(PACK / patch["FromFile"])
        else:
            yield patch


def check_pack():
    locale = translations(PACK)
    patches = list(get_patches(PACK / "content.json"))
    textures = {}
    buildings = {}
    cues = {}
    for patch in patches:
        target = patch["Target"]
        for key in I18N.findall(json.dumps(patch)):
            require(key in locale, f"Unknown translation: {key}")
        if patch["Action"] == "Load":
            textures[target] = PACK / patch["FromFile"]
        elif target == "Data/Buildings":
            for key, building in patch["Entries"].items():
                require(key not in buildings, f"Duplicate building {key}")
                buildings[key] = building
        elif target == "Data/AudioChanges":
            cues.update(patch["Entries"])
    require(len(buildings) == 12 and len(textures) == 13, "Expected twelve structures and an icon")
    for instrument in ("Seismoscope", "WindCrow", "Sundial", "Armillary"):
        for tier in range(1, 4):
            prefix = f"Divination.{instrument}.Lv"
            building = buildings[prefix + str(tier)]
            expected = None if tier == 1 else prefix + str(tier - 1)
            require(building.get("BuildingToUpgrade") == expected, f"{prefix}{tier}: upgrade")
            require(building["Builder"] == ("Wizard" if tier == 3 else "Robin"), "Wrong builder")
            require(building["DefaultAction"] == "ChineseDivination.FourOmens.Read", "Tile action")
            require(all(m["ItemId"] and m["Amount"] > 0 for m in building["BuildMaterials"]),
                    "Invalid materials")
            require(textures[building["Texture"]].name == f"{instrument}{tier}.png", "Wrong sprite")
    for path in textures.values():
        with Image.open(path) as image:
            size = (16, 16) if path.stem == "OmenIcon" else (32, 48)
            require(image.size == size and image.mode == "RGBA", f"{path}: dimensions or mode")
            require(image.getchannel("A").getextrema() == (0, 255), f"{path}: alpha range")
            image.load()
    require(len(cues) == 3, "Expected three sound cues")
    for key, cue in cues.items():
        require(key == cue["ID"], f"Cue ID mismatch: {key}")
        for token in cue["FilePaths"]:
            match = re.fullmatch(r"{{AbsoluteFilePath:\s*(.+?)\s*}}", token)
            require(match is not None, f"Invalid audio path {token}")
            with wave.open(str(PACK / match[1])) as wav:
                require(wav.getsampwidth() == 2 and wav.getnchannels() == 1 and wav.getnframes() > 0,
                        f"{key}: expected mono PCM16")
    return len(patches)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stamp-repository", metavar="OWNER/REPO",
                        help="Set both manifests' GitHub update keys in this checkout.")
    args = parser.parse_args()
    paths = [p for p in ROOT.rglob("*.json")
             if not set(p.relative_to(ROOT).parts) & {"bin", "obj", ".git"}]
    for path in paths:
        read(path)
    project = ElementTree.parse(CORE / "ChineseDivination.csproj")
    require(project.findtext(".//TargetFramework") == "net6.0", "Target must be net6.0")
    version = project.findtext(".//Version")
    for folder in (CORE, PACK):
        require(read(folder / "manifest.json")["Version"] == version, "Manifest version mismatch")
    require(read(CORE / "manifest.json")["EntryDll"] ==
            project.findtext(".//AssemblyName") + ".dll", "Entry DLL name mismatch")
    translations(CORE)
    count = check_pack()
    if args.stamp_repository:
        require(re.fullmatch(r"[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+", args.stamp_repository),
                "Expected a GitHub owner/repo")
        for folder in (CORE, PACK):
            path = folder / "manifest.json"
            data = read(path)
            data["UpdateKeys"] = ["GitHub:" + args.stamp_repository]
            path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Checked {len(paths)} JSON files and {count} resolved Content Patcher patches.")


if __name__ == "__main__":
    main()
