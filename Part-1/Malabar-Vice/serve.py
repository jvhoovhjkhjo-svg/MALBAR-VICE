from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parent)
class Server(ThreadingHTTPServer): request_queue_size=128; daemon_threads=True
Server(('0.0.0.0',5186),SimpleHTTPRequestHandler).serve_forever()
