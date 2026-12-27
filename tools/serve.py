# Serve the game on this computer only: py -3 tools/serve.py [port, default 4197]
# then open http://localhost:4197/sw3d/index.html (the address says sw3d whatever this folder is called)
# Plain `python -m http.server` keeps only 5 connections waiting: four test browsers loading about 30 files each were
# refused some of them, the game never started, and the tests failed at random.
import functools
import http.server
import pathlib
import sys

GAME = pathlib.Path(__file__).resolve().parents[1]


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True


class Handler(http.server.SimpleHTTPRequestHandler):
    # without this a browser keeps a file it has seen for a tenth of the file's age: after an edit it ran a mix of old and new code
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    # only the game's own folder is served, under /sw3d/: started from a copy in Downloads it used to serve everything beside it
    def translate_path(self, path):
        at = path.split('?', 1)[0].split('#', 1)[0]
        return super().translate_path(path[5:] or '/') if at == '/sw3d' or at.startswith('/sw3d/') else str(GAME / 'nothing here')

    def do_GET(self):
        if self.path.split('?', 1)[0] in ('/', '/sw3d'):
            self.send_response(302)
            self.send_header('Location', '/sw3d/index.html')
            self.end_headers()
        else:
            super().do_GET()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 4197
print(f'serving {GAME} at http://localhost:{port}/sw3d/index.html', flush=True)
Server(('127.0.0.1', port), functools.partial(Handler, directory=str(GAME))).serve_forever()
