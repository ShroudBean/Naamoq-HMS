import http.client, subprocess, sys, time, webbrowser
from pathlib import Path
root=Path(__file__).resolve().parent
def ready():
    connection=http.client.HTTPConnection("127.0.0.1",5270,timeout=1)
    try:
        connection.request("GET","/")
        return connection.getresponse().read(8192)==(root/"compare.html").read_bytes()
    except OSError:
        return False
    finally:
        connection.close()
if __name__=="__main__":
    if not ready():
        process=subprocess.Popen([sys.executable, str(root/"serve.py")],cwd=root,creationflags=subprocess.CREATE_NO_WINDOW)
        for _ in range(50):
            if ready():break
            if process.poll() is not None:break
            time.sleep(.1)
    if not ready():sys.exit("Could not start comparison. Check that ports 5270 to 5272 are free.")
    webbrowser.open("http://127.0.0.1:5270/")
