import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ai_local_server as app


class StaticServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), app.Handler)
        cls.old_port = app.PORT
        app.PORT = cls.server.server_port
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()
        app.PORT = cls.old_port

    def test_only_web_assets_are_served(self):
        base = f'http://127.0.0.1:{app.PORT}'
        for path, expected in [('/', 200), ('/app.js', 200),
                               ('/streamline.js', 200), ('/streamline.css', 200),
                               ('/vendor/build/pdf.min.js', 200),
                               ('/.git/config', 404),
                               ('/desktop/desktop_app.py', 404),
                               ('/vendor/%2e%2e/desktop/desktop_app.py', 404)]:
            for method in ('GET', 'HEAD'):
                with self.subTest(path=path, method=method):
                    try:
                        with urllib.request.urlopen(urllib.request.Request(base + path, method=method)) as response:
                            status = response.status
                    except urllib.error.HTTPError as exc:
                        status = exc.code
                    self.assertEqual(status, expected)


if __name__ == '__main__':
    unittest.main()
