# Serve bon3d on this computer only: py -3 bon3d/sw3d/tools/serve.py [port, default 4197]
# then open http://localhost:4197/sw3d/index.html
# Plain `python -m http.server` keeps only 5 connections waiting: four test browsers loading about 30 files each were
# refused some of them, the game never started, and the tests failed at random.
import functools
import http.server
import pathlib
import sys


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True


class Handler(http.server.SimpleHTTPRequestHandler):
    # without this a browser keeps a file it has seen for a tenth of the file's age: after an edit it ran a mix of old and new code
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 4197
root = pathlib.Path(__file__).resolve().parents[2]
print(f'serving {root} at http://localhost:{port}/sw3d/index.html', flush=True)
Server(('127.0.0.1', port), functools.partial(Handler, directory=str(root))).serve_forever()
