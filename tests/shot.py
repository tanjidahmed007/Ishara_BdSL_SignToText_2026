import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":1280,"height":860}, device_scale_factor=1)
        errs=[]
        pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type in ("error","warning") else None)
        pg.on("pageerror", lambda e: errs.append("PAGEERROR "+str(e)))
        await pg.route("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js", lambda r: r.fulfill(path="/home/claude/npm/three/package/build/three.min.js", content_type="application/javascript"))
        await pg.goto("http://localhost:8765/index.html")
        await pg.wait_for_timeout(3500)
        await pg.screenshot(path="/tmp/s1.png")
        await pg.evaluate("document.querySelector('#insights').scrollIntoView()")
        await pg.wait_for_timeout(800); await pg.screenshot(path="/tmp/s3.png", full_page=False)
        await pg.evaluate("document.querySelector('#studio').scrollIntoView()")
        await pg.click("[data-src=img]")
        await pg.set_input_files("#imgIn", "/tmp/blank.jpg")
        await pg.wait_for_timeout(15000)
        await pg.screenshot(path="/tmp/s2.png")
        print(await pg.inner_text("#mpTxt"), "|", await pg.inner_text("#nowEn"), "|", await pg.inner_text("#mdTxt"))
        await pg.click("#lgBn"); await pg.wait_for_timeout(500)
        await pg.evaluate("window.scrollTo(0,0)"); await pg.wait_for_timeout(500)
        await pg.screenshot(path="/tmp/s4.png")
        print("\n".join(errs[:20]))
        await b.close()
if len(sys.argv) == 1: asyncio.run(main())

async def model_test():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = await b.new_page(viewport={"width":390,"height":844})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.route("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js", lambda r: r.fulfill(path="/home/claude/npm/three/package/build/three.min.js", content_type="application/javascript"))
        await pg.goto("http://localhost:8765/index.html#studio"); await pg.wait_for_timeout(1500)
        await pg.set_input_files("#modelIn", "/home/claude/bdsl/work/smoke/model.json"); await pg.wait_for_timeout(1500)
        print(await pg.inner_text("#mdTxt"))
        await pg.screenshot(path="/tmp/m1.png")
        await pg.evaluate("document.querySelector('#insights').scrollIntoView()"); await pg.wait_for_timeout(500)
        await pg.screenshot(path="/tmp/m2.png", full_page=False)
        print(errs); await b.close()
if len(sys.argv) > 1: asyncio.run(model_test())
