import asyncio, sys, json
from playwright.async_api import async_playwright
IMG = sys.argv[1] if len(sys.argv) > 1 else "/tmp/palm.jpg"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":1280,"height":900}); errs=[]
        pg.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type in ("error","warning","log") else None)
        pg.on("pageerror", lambda e: errs.append("PAGEERROR "+str(e)))
        await pg.route("https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js", lambda r: r.fulfill(path="/home/claude/npm/three/package/build/three.min.js", content_type="application/javascript"))
        await pg.goto("http://localhost:8765/index.html#studio"); await pg.wait_for_timeout(1500)
        await pg.click("[data-src=img]")
        await pg.set_input_files("#imgIn", IMG)
        for _ in range(40):
            await pg.wait_for_timeout(1000)
            t = await pg.inner_text("#nowEn")
            if t.strip() and not t.startswith("Reading"): break
        print("NOW:", await pg.inner_text("#nowBn"), "|", t, "|", await pg.inner_text("#mpTxt"))
        await pg.screenshot(path="/tmp/photo_flow.png")
        print("\n".join(e for e in errs if "accounts.google" not in e)[:1500]); await b.close()
asyncio.run(main())
