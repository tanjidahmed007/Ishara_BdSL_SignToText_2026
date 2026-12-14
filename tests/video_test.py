import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":1280,"height":900}); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.route("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js", lambda r: r.fulfill(path="/home/claude/npm/three/package/build/three.min.js", content_type="application/javascript"))
        await pg.goto("http://localhost:8765/index.html#studio"); await pg.wait_for_timeout(1500)
        await pg.evaluate("localStorage.clear()")
        await pg.set_input_files("#modelIn", "work/smoke2/model.json"); await pg.wait_for_timeout(1000)
        await pg.click("[data-src=vid]"); await pg.set_input_files("#vidIn", sys.argv[1])
        for _ in range(180):
            await pg.wait_for_timeout(500)
            if "frames" in (await pg.inner_text("#vidProg")) and (await pg.inner_text("#nowEn")).strip(): break
        print(dict(progress=await pg.inner_text("#vidProg"), shown=await pg.inner_text("#nowBn"), msg=await pg.inner_text("#nowEn"), sentence=await pg.inner_text("#outBn"), timeline=await pg.inner_text("#seg"), errors=errs))
        await b.close()
asyncio.run(main())
