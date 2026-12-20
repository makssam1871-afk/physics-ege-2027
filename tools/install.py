import urllib.request,pathlib,tarfile,zipfile,concurrent.futures,json,os,platform
root=pathlib.Path(__file__).resolve().parent;jobs=json.loads((root/'download-jobs.json').read_text());jobs=[j for j in jobs if j['package']!='platforms;android-35' or 'platform-35_r02' in j['url']]
arch='aarch64' if platform.machine().lower() in ('aarch64','arm64') else 'x64'
jobs.append({'package':'jdk17','url':f'https://corretto.aws/downloads/latest/amazon-corretto-17-{arch}-linux-jdk.tar.gz'})
def get(j):
 name=j['url'].split('/')[-1];p=root/name
 if not p.exists():urllib.request.urlretrieve(j['url'],p)
 dest=root/j['package'].replace(';','-');dest.mkdir(exist_ok=True)
 if name.endswith('.zip'):
  with zipfile.ZipFile(p) as z:
   z.extractall(dest)
   for item in z.infolist():
    mode=item.external_attr>>16
    if mode:(dest/item.filename).chmod(mode)
 else:
  with tarfile.open(p) as z:z.extractall(dest,filter='data')
 print('Installed',j['package'],flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:list(pool.map(get,jobs))

