"""End-to-end photo tests in Chrome: no model, teach-from-photo, trained model.
Run with the site served at http://localhost:8765 (cd web && python -m http.server 8765)."""
import asyncio, glob, json, os, sys
from playwright.async_api import async_playwright
IM = sorted(glob.glob(os.path.join(os.path.dirname(__file__), "images", "*.jpg")))
MODEL = sys.argv[1] if len(sys.argv) > 1 else "work/smoke2/model.json"

async def photo(pg, path):
    await pg.evaluate("document.querySelector('#nowEn').textContent=''")
    await pg.set_input_files("#imgIn", path)
    for _ in range(60):
        await pg.wait_for_timeout(500)
        t = (await pg.inner_text("#nowEn")).strip()
        if t and not t.startswith("Reading"): break
    sent = (await pg.inner_text("#outBn")).strip()
    return dict(img=os.path.basename(path), shown=(await pg.inner_text("#nowBn")).strip(), msg=t, sentence=sent)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":1280,"height":900}); errs=[]
        pg.on("pageerror", lambda e: errs.append("PAGEERROR "+str(e)))
        await pg.route("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js", lambda r: r.fulfill(path="/home/claude/npm/three/package/build/three.min.js", content_type="application/javascript"))
        await pg.goto("http://localhost:8765/index.html#studio"); await pg.wait_for_timeout(1000)
        await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.click("[data-src=img]")
        out = {"A_no_model_no_samples": [], "B_taught_palm_as_ma": [], "C_trained_model_no_samples": []}
        for im in IM:
            out["A_no_model_no_samples"].append(await photo(pg, im)); await pg.click("#clear")
        # teach: selected word is মা (W20); add the original photo as a sample
        await pg.set_input_files("#tImg", os.path.join(os.path.dirname(__file__), "images", "palm.jpg"))
        for _ in range(40):
            await pg.wait_for_timeout(500)
            if "saved" in (await pg.inner_text("#tStat")): break
        out["teach_status"] = await pg.inner_text("#tStat")
        for im in IM:
            r = await photo(pg, im); out["B_taught_palm_as_ma"].append(r)
            if im.endswith("palm_rot12.jpg"): await pg.screenshot(path="/tmp/suite_taught.png")
            await pg.click("#clear")
        await pg.click("#tClear")
        await pg.set_input_files("#modelIn", MODEL); await pg.wait_for_timeout(1500)
        out["model_status"] = await pg.inner_text("#mdTxt")
        for im in IM:
            r = await photo(pg, im); out["C_trained_model_no_samples"].append(r)
            if im.endswith("/palm.jpg"): await pg.screenshot(path="/tmp/suite_model.png")
            await pg.click("#clear")
        # video of the palm (no body) with the trained model: must not add a word
        await pg.click("[data-src=vid]"); await pg.set_input_files("#vidIn", os.path.join(os.path.dirname(__file__), "palm_video.mp4"))
        for _ in range(120):
            await pg.wait_for_timeout(500)
            if "frames" in (await pg.inner_text("#vidProg")) and (await pg.inner_text("#nowEn")).strip(): break
        out["D_video_palm_with_model"] = dict(progress=await pg.inner_text("#vidProg"), shown=await pg.inner_text("#nowBn"), msg=await pg.inner_text("#nowEn"), sentence=await pg.inner_text("#outBn"), timeline=await pg.inner_text("#seg"))
        out["page_errors"] = errs
        print(json.dumps(out, ensure_ascii=False, indent=1))
        await b.close()
asyncio.run(main())
