"""Build a read-only snapshot using only the isolated, bundled fictional hotel."""
from html import escape
from playwright.sync_api import sync_playwright, expect
from urllib.parse import urlsplit

def render(files):
    origin="https://practice.invalid"
    def respond(route):
        req=route.request
        path=urlsplit(req.url).path.lstrip('/')
        if not req.url.startswith(origin+'/') or path not in files or req.method!='GET':
            route.abort()
            return
        kind={'js':'text/javascript','css':'text/css','html':'text/html'}[path.split('.')[-1]]
        route.fulfill(body=files[path],content_type=kind+'; charset=utf-8')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='msedge')
        def capture(w,h,scale=1):
            page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=scale,
                                  service_workers='block',reduced_motion='reduce')
            page.route("**/*",respond)
            page.goto(origin+'/redesign/index.html')
            expect(page.locator('.fdTile')).to_have_count(12)
            page.evaluate('document.fonts.ready')
            page.mouse.move(0,0)
            assert page.locator('.fdTile[data-number="101"] span').inner_text()=='Anish Rai'
            assert page.locator('.fdTile[data-number="204"] span').inner_text()=='Rina Basnet'
            assert not page.locator("dialog,canvas,form,img,textarea").count()
            return page
        desktop=capture(1440,900)
        phone=capture(375,812,2)
        files['redesign/desktop.png']=desktop.screenshot(animations='disabled')
        files['redesign/mobile.png']=phone.screenshot(animations='disabled')
        # Retain the real app's CSS and hierarchy. Remove live selectors, focus
        # targets and editor attributes before embedding the inert first frame.
        fragment=desktop.locator('.app').evaluate("""(el,phoneHeader)=>{
          const copy=el.cloneNode(true)
          copy.querySelector('main').insertAdjacentHTML('afterbegin',phoneHeader)
          copy.querySelectorAll('[data-route]').forEach(x=>x.removeAttribute('data-route'))
          for(const control of copy.querySelectorAll('button,input,select')){
            control.disabled=true
            control.tabIndex=-1
          }
          copy.querySelector('details')?.removeAttribute('open')
          for(const svg of copy.querySelectorAll('svg'))svg.setAttribute('aria-hidden','true')
          return copy.outerHTML
        }""",phone.locator('.phoneHead').evaluate('el=>el.outerHTML'))
        assert '<script' not in fragment and 'data-route=' not in fragment
        rows=desktop.locator('.fdTile').evaluate_all("""tiles=>tiles.map(b=>[
          b.closest('.fdFloor').querySelector('h3').textContent,b.dataset.number,
          b.querySelector('span').textContent,b.querySelector('small').textContent])""")
        tasks=desktop.locator('.fdTask').all_inner_texts()
        detail=desktop.locator('#detail').inner_text().splitlines()
        date=escape(desktop.locator('.fdHead time').inner_text())
        counts=' · '.join(' '.join(line.split()) for line in desktop.locator('.fdSummary > span').all_inner_texts())
        browser.close()

    links='<a href="/redesign/desktop.png">Desktop image (1440 × 900)</a> · <a href="/redesign/mobile.png">Phone image (375 × 812)</a>'
    intro=f'<strong>Front desk</strong> · Read-only practice snapshot · <a href="/redesign/review/">Layout and room list</a> · {links}'
    styles="""<style>
#snapshot-note{padding:8px 12px;background:#f1f6ff;color:#29364a;text-align:center;font:13px/1.6 system-ui,sans-serif}
#snapshot-note a{color:#164fa8;text-decoration:underline}
#snapshot .app :is(button,input,select):disabled{opacity:1;cursor:default;-webkit-text-fill-color:currentColor}
#snapshot .app :is(button,input,select){pointer-events:none}
@media (min-width:801px){#snapshot .phoneHead{display:none}}
@media (max-width:800px){#snapshot .app>aside nav button:nth-of-type(-n+4){display:flex;margin:0}#snapshot .app .deskHeader,#snapshot .app .fdPanel,#snapshot .app .navGroup,#snapshot .app .navFooter{display:none}
#snapshot .app nav button:nth-of-type(n+5):not(.more){display:none}}
</style>"""
    note=f'<div id="snapshot-note">{intro}</div>'
    root='<div id="root"><div id="snapshot">'+note+fragment+'</div></div>'
    html=files['redesign/index.html'].decode()
    assert '<div id="root"></div>' in html
    html=html.replace('<div id="root"></div>',root).replace('</head>',styles+'</head>')
    html=html.replace('<title>Practice only · Naamoq • Hotel desk · redesign</title>','<title>Naamoq Front desk · Interactive practice preview</title>')
    files['redesign/index.html']=html.encode()
    table=''.join('<tr>'+''.join('<td>'+escape(c)+'</td>' for c in row)+'</tr>' for row in rows)
    work=''.join('<li>'+escape(' · '.join(line.splitlines()))+'</li>' for line in tasks)
    review=f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Naamoq Front desk · Desktop and mobile review</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#f6f8fb;color:#172238;font:16px/1.5 system-ui,sans-serif}}
main{{max-width:1512px;margin:auto;padding:clamp(12px,3vw,36px)}}a{{color:#134da6}}h1,h2,p{{margin:0 0 12px}}
h1{{font-size:28px}}h2{{font-size:20px;margin-top:24px}}img{{width:100%;height:auto;display:block;border:1px solid #d5deec;border-radius:8px}}
table{{background:white;width:100%;border-collapse:collapse;text-align:left;font-size:14px}}th,td{{padding:10px;border-bottom:1px solid #d5deec}}
figure{{margin:16px 0}}figcaption{{font-size:14px;color:#485970;margin:8px 0}}.row{{display:grid;grid-template-columns:minmax(0,1fr) 375px;gap:40px}}
@media(max-width:820px){{.row{{display:block}}th,td{{padding:6px;font-size:12px}}.phone{{max-width:375px}}}}
</style></head><body><main>
<h1>Naamoq Front desk</h1>
<p>Read-only design review · Ilam Heights · Fictional practice records · {date}</p>
<p><a href="/redesign/">Interactive Front desk</a> · {links}</p>
<h2>Desktop layout</h2>
<p>The left sidebar groups Desk, Operations and Management. At the top right, New reservation is outlined and Check in is solid blue. Today appears above the room filters and search. Room 101 is selected in the right panel with a blue Check out button.</p>
<figure><a href="/redesign/desktop.png"><img width="1440" height="900" src="/redesign/desktop.png" alt="Desktop Front desk with the Today list above three floors of rooms and the selected room balance on the right"></a>
<figcaption>Desktop at 1440 × 900. All {len(rows)} practice rooms are visible.</figcaption></figure>
<div class="row"><div><h2>Today</h2><p>{escape(counts)}</p><ul>{work}</ul>
<h2>Rooms · {len(rows)}</h2><p>Available rooms are white, occupied rooms blue, cleaning amber and reserved purple. Each room includes a text label.</p>
<table><thead><tr><th>Floor</th><th>Room</th><th>Guest or type</th><th>Status</th></tr></thead><tbody>{table}</tbody></table>
<h2>Selected room</h2><p>{escape(' · '.join(detail))}</p></div>
<div><h2>Mobile layout</h2><p>The phone view places Check in beside New reservation, then Today, search and two columns of rooms. Selecting a room opens a bottom sheet.</p>
<figure class="phone"><a href="/redesign/mobile.png"><img width="375" height="812" src="/redesign/mobile.png" alt="Phone Front desk showing check-in, today's tasks, filters, floor one and bottom navigation"></a><figcaption>Phone viewport at 375 × 812. Scroll to see the remaining rooms.</figcaption></figure>
</div></div></main></body></html>"""
    files['redesign/review/index.html']=review.encode()

