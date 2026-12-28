"""Run three local pages with separate browser storage and no hotel API."""
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from threading import Thread, Event
from urllib.parse import urlsplit
from contextlib import ExitStack

root=Path(__file__).resolve().parent
host='127.0.0.1'
origins=[f'http://{host}:{p}' for p in range(5270,5273)]
def assets(key):
    folder=root/key
    return {'/':folder/'index.html','/desk.js':root/'desk.js',
            **{'/assets/'+a.name:a for a in (folder/'assets').iterdir() if a.suffix in ('.js','.css')}}
pages=[{'/':root/'compare.html','/ui.js':root/'ui.js'}, assets('previous'),assets('redesign')]
types={'.js':'text/javascript','.css':'text/css','.html':'text/html'}
class Preview(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        idx=self.server.server_port-5270
        if self.headers.get('Host')!=origins[idx].split('//')[1]:
            return self.send_error(403)
        file=pages[idx].get(urlsplit(self.path).path)
        if not file:return self.send_error(404)
        body=file.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type',types[file.suffix]+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(body)))
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Security-Policy',
            "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src data:; img-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; "+
            ("frame-ancestors 'none'; frame-src "+' '.join(origins[1:]) if not idx else "frame-ancestors "+origins[0]))
        self.end_headers()
        self.wfile.write(body)
if __name__=='__main__':
    with ExitStack() as stack:
        servers=[stack.enter_context(ThreadingHTTPServer((host,p),Preview)) for p in range(5270,5273)]
        for server in servers:
            Thread(target=server.serve_forever,daemon=True).start()
        print(origins[0],flush=True)
        try:Event().wait()
        except KeyboardInterrupt:pass
        for server in servers:server.shutdown()

