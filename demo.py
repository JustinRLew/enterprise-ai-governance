"""Exercise a fictional governance lifecycle and capture the public demo."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import os
import subprocess
import tempfile
from threading import Thread
from playwright.sync_api import sync_playwright, expect

site=Path("site")
server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(site)))
Thread(target=server.serve_forever,daemon=True).start()

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROME"))
    page=browser.new_page(viewport={"width":1360,"height":960})
    page.set_default_timeout(5000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    captions=[]

    def capture(caption):
        page.screenshot(path=Path(tmp)/f"scene{len(captions)}.png")
        captions.append(caption)

    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    def choose(name):
        page.locator(".entry").filter(has_text=name).click()

    def fill(name,value):
        page.locator(f'[name="{name}"]').fill(value)

    expect(page.locator(".entry")).to_have_count(6)
    expect(page.locator("#intro")).to_contain_text("Approved")
    page.screenshot(path=site/"overview.png")
    capture("An internal case summarizer has approval for one specific purpose.")
    click("Preview customer use")
    expect(page.locator("#fields")).to_contain_text("Low → High")
    capture("Drafting customer emails with an external provider raises inherent risk from Low to High.")
    click("Submit for reassessment")
    expect(page.locator("#intro")).to_contain_text("VERSION 2")
    expect(page.locator("#intro")).to_contain_text("In review")
    page.screenshot(path=site/"change.png")
    capture("Version 2 records exactly what changed. The earlier approval no longer applies.")
    click("Controls")
    expect(page.locator("#body")).to_contain_text("6 missing")
    expect(page.locator("#body")).to_contain_text("Approval blocked")
    capture("The new review requires privacy, human oversight and vendor evidence alongside existing checks.")
    click("History")
    expect(page.locator("#body")).to_contain_text("approve · v1")
    capture("The original approval remains visible in the decision history.")
    choose("Service reply drafts")
    click("Advance 14 days")
    expect(page.locator("#intro")).to_contain_text("Reassess")
    click("Committee report")
    expect(page.locator("pre")).to_contain_text("0 conditional")
    capture("A temporary exception expires. The committee report now flags another reassessment.")
    with page.expect_download() as brief:
        click("Download report")
    click("Close")
    with page.expect_download() as packet:
        click("Export history")
    path=packet.value.path()
    replay=subprocess.check_output(["node","verify.mjs",str(path)],text=True)
    assert replay==brief.value.path().read_text(encoding="utf8")
    choose("Case summarizer")
    click("Controls")
    for i in range(6):
        page.get_by_role("button",name="Add evidence").first.click()
        fill("note",f"Test reference {i}")
        click("Save record")
    click("Record independent approval")
    fill("actor","Morgan Lee")
    fill("note","Synthetic review")
    click("Save record")
    expect(page.locator("#problem")).to_contain_text("owner")
    fill("actor","Pat Reviewer")
    click("Save record")
    expect(page.locator("#intro")).to_contain_text("Approved")
    click("Monitoring")
    click("Report incident")
    fill("actor","Operations")
    fill("note","Incorrect recipient flagged")
    click("Save record")
    expect(page.locator("#intro")).to_contain_text("Paused")
    click("+ New use case")
    for k,v in dict(name="Staff search",owner="Ravi",description="Staff handbook search",
                    model="Search v1",actor="Ravi",note="Initial record").items():
        fill(k,v)
    click("Register")
    expect(page.locator(".entry")).to_have_count(7)
    page.on("dialog",lambda d:d.accept())
    page.set_input_files("#load",{"name":"history.json","mimeType":"application/json","buffer":path.read_bytes()})
    expect(page.locator(".entry")).to_have_count(6)
    page.set_viewport_size({"width":375,"height":812})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    player=browser.new_page(viewport={"width":1360,"height":1060})
    for i,caption in enumerate(captions):
        html=Path(tmp)/"frame.html"
        html.write_text(f"""<!doctype html><meta charset="utf-8"><style>
        body{{margin:0;background:#1e2143;color:white;font:600 25px/1.25 Arial,sans-serif}}
        img{{display:block}}div{{height:100px;display:flex;align-items:center;padding:0 36px;gap:28px}}
        b{{color:#bcb4ff;white-space:nowrap}}</style><img src="scene{i}.png">
        <div><b>0{i+1} / 06</b>{caption}</div>""",encoding="utf8")
        player.goto(html.as_uri())
        player.screenshot(path=Path(tmp)/f"frame{i}.png")
    browser.close()
    subprocess.run([os.environ.get("FFMPEG","ffmpeg"),"-loglevel","error","-y","-framerate","1/6",
                    "-i",str(Path(tmp)/"frame%d.png"),"-vf","fps=24","-c:v","libx264",
                    "-crf","16","-pix_fmt","yuv420p","-movflags","+faststart",
                    str(site/"walkthrough.mp4")],check=True)
server.shutdown()
