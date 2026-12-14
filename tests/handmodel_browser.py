"""Browser check of the photo hand-sign model: load a handsign.json, run test photos."""
import asyncio, glob, os, sys, json
from playwright.async_api import async_playwright
URL = os.environ.get("ISHARA_URL", "http://localhost:8765")
MODEL = sys.argv[1]
IM = sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "images", "*.jpg")))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":1280,"height":900}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.route("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js", lambda r: r.fulfill(path="/home/claude/npm/three/package/build/three.min.js", content_type="application/javascript"))
        await pg.goto(URL + "/index.html#studio"); await pg.wait_for_timeout(1500)
        await pg.evaluate("localStorage.clear()")
        await pg.set_input_files("#modelIn", MODEL); await pg.wait_for_timeout(800)
        out = {"status": await pg.inner_text("#mdTxt"), "photos": []}
        await pg.click("[data-src=img]")
        for im in IM:
            await pg.evaluate("document.querySelector('#nowEn').textContent=''")
            await pg.set_input_files("#imgIn", im)
            for _ in range(60):
                await pg.wait_for_timeout(500)
                t = (await pg.inner_text("#nowEn")).strip()
                if t and not t.startswith("Reading"): break
            out["photos"].append(dict(img=os.path.basename(im), shown=(await pg.inner_text("#nowBn")).strip(), msg=t, sentence=(await pg.inner_text("#outBn")).strip()))
            if im.endswith("vsign.jpg"): await pg.screenshot(path="/tmp/handmodel_v.png")
            await pg.click("#clear")
        out["errors"] = errs; print(json.dumps(out, ensure_ascii=False)); await b.close()
asyncio.run(main())
