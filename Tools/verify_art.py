"""Verify evaluated loops, morphs, fauna and scenic props with the repository's blender-skills scripts."""
import json
from pathlib import Path
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = Path(__file__).resolve().parents[1]
SKILLS = ROOT / ".agents/skills"
BLENDER = os.environ.get("BLENDER_EXE") or (
    "/snap/blender/current/blender" if Path("/snap/blender/current/blender").exists() else "blender"
)


BATCH = """
import json, runpy, sys
for script, args in json.loads(sys.argv[-1]):
    sys.argv = ["blender", "--", *args]
    try:
        runpy.run_path(script, run_name="__main__")
    except SystemExit:
        pass
"""


def invoke(calls, blend=None):
    """Run several blender-skills checks in one Blender process; every one must pass."""
    cmd = [BLENDER, "-b", "--factory-startup"] + ([str(blend)] if blend else [])
    result = subprocess.run(cmd + ["--python-expr", BATCH, "--", json.dumps([(str(s), a) for s, a in calls])],
                            text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    records = [json.loads(line.removeprefix("@@JSON@@")) for line in result.stdout.splitlines()
               if line.startswith("@@JSON@@")]
    failed = [r for r in records if not r.get("pass")]
    if failed or len(records) != len(calls):
        raise RuntimeError(f"{blend}: {json.dumps(failed)[:1500]}" if failed else result.stdout[-1500:])
    return records


def adapt_legacy(loop, export):
    s = loop.read_text().replace("original.action_slot if original else None",
                                 'getattr(original, "action_slot", None)')
    start = s.index("        if ad.action_slot is None:")
    end = s.index("    if ad is None", start)
    loop.write_text((s[:start] + s[end:]).replace("not ad.action_slot or act.is_empty",
                                                 "not act.fcurves"))
    s = export.read_text()
    start = s.index("    actions = [a for a in bpy.data.actions")
    end = s.index("    clips = sorted", start)
    export.write_text(s[:start] + "    actions = [a for a in bpy.data.actions if a.fcurves]\n" + s[end:])


with tempfile.TemporaryDirectory() as folder:
    path = Path(folder)
    for tool in ("animation", "export-pipelines"):
        shutil.copytree(SKILLS / ("blender-" + tool) / "scripts", path / tool)
    loop = path / "animation/loop_check.py"
    export = path / "export-pipelines/check_export.py"
    if subprocess.check_output([BLENDER, "-v"], text=True).startswith("Blender 4.3."):
        adapt_legacy(loop, export)

    HUMANS = {"JobAnciano": ("Share",), "Job": ("Share","Kiss", "Feed", "Rise", "Tear"), "JobDuelo": ("Bow", "Feed"), "JobLlagas": ("Feed","Scrape", "Shaken"), "Esposa": ("Kiss","Share"),
              "Mensajero": ("Share","Report", "Search", "Point", "Scoop"), "Infante": (), "Siervo": ("Serve", "Fall", "Struck", "Quarry", "Torch", "Snared", "Drink", "Ache", "Offer", "Receive", "Supplication", "Sleep"), "Saqueador": ("Attack", "Guard"), "Corte": ("Shear",), "Satanas": ("Accuse", "Tempt", "Strike", "Shield"), "Elifaz": ("Mourn",), "Bildad": ("Mourn",), "Zofar": ("Mourn",),
              "Eliu": (), "Hijo": (), "Hija": ()}
    COMMON = ("Idle", "Walk", "Run", "Jump", "Contemplate", "Speak", "Sit", "SitSpeak", "Lament", "Worship", "Pray")
    LOOPS = {"Job": ("Idle", "Walk", "SitSpeak", "Worship", "Feed"), "Siervo": ("Idle", "Torch"), "Satanas": ("Accuse", "Tempt", "Shield"), "Mensajero": ("Report", "Search", "Point"), "Saqueador": ("Guard", "Run")}
    BEASTS = {n: ("Graze", "Idle", "Nuzzle", "Walk") for n in
              ("Oveja", "Camello", "Buey", "Asna", "Leon", "Leona", "Cachorro", "Caballo", "Behemot", "Ibice")}
    BEASTS |= {"Avestruz": ("Graze",), "Aguila": ("Flight", "Stoop", "Feed"), "Cuervo": ("Flight",)}

    for cat in ("Leon", "Leona", "Cachorro"):
        BEASTS[cat] += ("Roar",)

    def character(name, clips, loops, parts, tris):
        files = (ROOT / "Web" / f"{name}.glb", ROOT / "Art" / f"{name}.fbx")
        calls = [(loop, ["--object", name + "_Rig", "--action", clip]) for clip in loops]
        calls += [(export, ["--file", str(f), "--require", *parts, "--max-tris", str(tris)]) for f in files]
        out = []
        for file, rep in zip(files, invoke(calls, ROOT / "Art" / f"{name}.blend")[-2:]):
            rep = rep["imported"]
            missing = [c for c in clips if not any(c in own for own in rep["clips"])]
            if missing:
                raise RuntimeError(f"{file}: faltan {missing}")
            out.append(f"{file.name} {rep['tris']} tris, {len(rep['clips'])} clips")
        return " · ".join(out + [f"bucles {', '.join(loops)}"])

    def scenery():
        names = ("Corral", "Altar", "Arado", "CasaBanquete", "CasaRuina", "Cenizas", "PuertaCiudad", "Mina",
                 "SaucesCana", "TelarAlfar", "Tienda", "Mesa", "Cesto")
        rep = invoke([(export, ["--file", str(ROOT / "Web/Escenarios.glb"), "--require", "materials",
                                "--max-tris", "25000", "--names", *names])])[0]["imported"]
        return f"Escenarios.glb {rep['meshes']} mallas, {rep['tris']} tris"

    skin = ["skin", "materials", "animation"]
    jobs = {n: (lambda n=n, own=own: character(n, COMMON + own, LOOPS.get(n, ("Idle",)), skin + ["morphs"] * (n != "Saqueador"),
                                                  43000 if n in ("JobDuelo", "JobLlagas", "Corte", "Elifaz", "Bildad", "Zofar") else 36000))  # robes that tear
            for n, own in HUMANS.items()}
    jobs["Gloria"] = lambda: character("Gloria", ("Presence", "Summon"), ("Summon",), skin, 36000)
    jobs |= {n: (lambda n=n, own=own: character(n, own + (("Collapse",) if n == "Leon" else ()), own, skin, 12500)) for n, own in BEASTS.items()}
    def leviathan():
        rep = invoke([(export, ["--file", str(ROOT / "Web/Leviatan.glb"), "--require", "skin", "materials",
                                "--max-tris", "70000", "--names", "Leviatan", "Leviatan_Rig"])])[0]["imported"]
        return f"Leviatan.glb {rep['meshes']} meshes, {rep['tris']} tris"

    def herd():
        names = [f"{n}_{d}" for n in ("Oveja", "Camello") for d in ("Cerca", "Lejos")]
        rep = invoke([(export, ["--file", str(ROOT / "Web/Rebano.glb"), "--require", "materials", "morphs",
                                "--max-tris", "3600", "--names", *names])])[0]["imported"]
        return f"Rebano.glb {rep['meshes']} mallas, {rep['tris']} tris"

    jobs["Leviatan"] = leviathan
    jobs["Rebano"] = herd
    jobs["Escenarios"] = scenery
    wanted = sys.argv[1:] or list(jobs)
    # Each asset is independent: three Blender processes at a time
    problems = 0
    with ThreadPoolExecutor(3) as pool:
        for done in as_completed([pool.submit(jobs[n]) for n in wanted]):
            problems += bool(done.exception())
            print(f"FALLO {done.exception()}" if done.exception() else done.result(), flush=True)
    sys.exit(bool(problems))
