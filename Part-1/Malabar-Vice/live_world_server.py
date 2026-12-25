"""Persistent live-world documents. Deploy beside multiplayer-server.py, NOT on static-only hosting.
Set LIVE_ADMIN_TOKEN (at least 24 characters), LIVE_WORLD_DB (outside public root).
No default/embedded admin password. Session cookies never enter client JS storage.
"""
import asyncio, hmac, json, math, os, re, secrets, sqlite3, time
from pathlib import Path
from urllib.parse import urlsplit
from aiohttp import web

def install_live_world(app, root):
    dbpath=Path(os.getenv('LIVE_WORLD_DB',str(Path.home()/'malabar-live-data'/'world.sqlite3'))).resolve()
    if dbpath.is_relative_to(root):raise RuntimeError('LIVE_WORLD_DB must be outside public root')
    dbpath.parent.mkdir(parents=True,exist_ok=True)
    db=sqlite3.connect(dbpath)
    db.execute('CREATE TABLE IF NOT EXISTS documents(kind TEXT PRIMARY KEY, revision INTEGER NOT NULL, payload TEXT NOT NULL)');db.commit()
    token=os.getenv('LIVE_ADMIN_TOKEN','')
    tokenfile=os.getenv('LIVE_ADMIN_TOKEN_FILE','')
    if tokenfile:
        path=Path(tokenfile).resolve()
        if path.is_relative_to(root):raise RuntimeError('Admin token file must be outside public root')
        token=path.read_text().strip()
    writable=len(token)>=24
    sessions={};attempts={};sockets=set();lock=asyncio.Lock()
    def origin_ok(request):
        origin=request.headers.get('Origin','')
        if not origin:return False
        return urlsplit(origin).netloc==request.host and urlsplit(origin).scheme in ('http','https')
    def authorized(request):
        session=request.cookies.get('mv_live_admin','');expiry=sessions.get(session,0)
        return expiry>time.time()
    def row(kind):
        r=db.execute('SELECT revision,payload FROM documents WHERE kind=?',(kind,)).fetchone()
        return {'kind':kind,'revision':r[0],'document':json.loads(r[1])} if r else {'kind':kind,'revision':0,'document':None}
    def finite(v):return isinstance(v,(int,float)) and not isinstance(v,bool) and math.isfinite(v)
    def validate(kind,d):
        if not isinstance(d,dict) or d.get('version')!=1:raise ValueError('Invalid document version')
        if kind=='scene':
            if d.get('format')!='malabar-vice-admin-v1' or not isinstance(d.get('world'),str) or not re.fullmatch(r'\d+-[0-9a-f]+',d['world']):raise ValueError('Invalid world signature')
            body=d.get('body');edits=d.get('edits')
            if not isinstance(body,list) or len(body)!=10 or any(not finite(v) or not .5<=v<=(4 if i==0 else 2.5) for i,v in enumerate(body)):raise ValueError('Invalid body')
            if not isinstance(edits,list) or len(edits)>30000:raise ValueError('Invalid edits')
            seen=set()
            for e in edits:
                if not isinstance(e,dict) or type(e.get('id')) is not int or not 0<=e['id']<=100000 or e['id'] in seen or not isinstance(e.get('name'),str) or len(e['name'])>240:raise ValueError('Invalid object')
                seen.add(e['id']);t=e.get('t')
                if not isinstance(t,list) or len(t)!=10 or not all(finite(v) for v in t) or any(abs(v)>15000 for v in t[:3]) or any(not .1<=v<=8 for v in t[6:9]) or t[9] not in (0,1):raise ValueError('Invalid transform')
            surfaces=d.get('surfaceEdits',[])
            if not isinstance(surfaces,list) or len(surfaces)>2000:raise ValueError('Invalid surface edits')
            for row in surfaces:
                if not isinstance(row,list) or len(row)!=11 or not all(finite(v) for v in row) or any(v<0 or v!=int(v) or v>100000000 for v in row[:5]) or any(not 0<=v<=1 for v in row[5:8]) or any(not 0<=v<=2 for v in row[8:]):raise ValueError('Invalid surface material')
        elif kind=='billboards':
            if d.get('format')!='malabar-vice-billboards-v1' or not isinstance(d.get('boards'),list) or len(d['boards'])>32:raise ValueError('Invalid billboards')
            seen=set()
            for b in d['boards']:
                if not isinstance(b,dict) or type(b.get('id')) is not int or not 0<=b['id']<32 or b['id'] in seen or not isinstance(b.get('name'),str) or len(b['name'])>100:raise ValueError('Invalid board')
                seen.add(b['id']);t=b.get('t');png=b.get('png')
                if not isinstance(t,list) or len(t)!=8 or not all(finite(v) for v in t) or abs(t[0])>15000 or abs(t[2])>15000 or not 0<=t[1]<=2000 or not 1<=t[4]<=40 or not 1<=t[5]<=20 or not 1<=t[6]<=25 or t[7] not in (0,1) or b.get('fit') not in ('contain','cover'):raise ValueError('Invalid board transform')
                if png is not None and (not isinstance(png,str) or not re.fullmatch(r'data:image/png;base64,[A-Za-z0-9+/]+={0,2}',png)):raise ValueError('Invalid PNG data URI')
    async def config(request):
        return web.json_response({'enabled':True,'writable':writable,'authenticated':authorized(request)},headers={'Cache-Control':'no-store'})
    async def login(request):
        if not origin_ok(request):raise web.HTTPForbidden(text='Same-origin login required')
        key=request.remote or 'unknown';now=time.time();recent=[t for t in attempts.get(key,[]) if now-t<60];attempts[key]=recent
        if len(recent)>=6:raise web.HTTPTooManyRequests(text='Try again in a minute')
        recent.append(now)
        if not writable:raise web.HTTPServiceUnavailable(text='Owner must configure LIVE_ADMIN_TOKEN on the server')
        if request.content_length is None or request.content_length>4096:raise web.HTTPBadRequest(text='Invalid login')
        data=await request.json();supplied=data.get('token','') if isinstance(data,dict) else ''
        if not isinstance(supplied,str) or not hmac.compare_digest(supplied.encode(),token.encode()):raise web.HTTPUnauthorized(text='Incorrect admin credential')
        attempts.pop(key,None);sid=secrets.token_urlsafe(32);sessions[sid]=now+8*3600
        for s,t in list(sessions.items()):
            if t<now:sessions.pop(s,None)
        response=web.json_response({'ok':True});response.set_cookie('mv_live_admin',sid,httponly=True,samesite='Strict',secure=request.headers.get('X-Forwarded-Proto',request.scheme)=='https',max_age=8*3600,path='/live');response.headers['Cache-Control']='no-store';return response
    async def logout(request):
        if not origin_ok(request):raise web.HTTPForbidden()
        sessions.pop(request.cookies.get('mv_live_admin',''),None);r=web.json_response({'ok':True});r.del_cookie('mv_live_admin',path='/live');return r
    async def getdoc(request):return web.json_response(row(request.match_info['kind']),headers={'Cache-Control':'no-store'})
    async def putdoc(request):
        if not origin_ok(request) or not authorized(request):raise web.HTTPUnauthorized(text='Live admin login required')
        kind=request.match_info['kind'];raw=await request.read()
        if len(raw)>(2*1024*1024 if kind=='scene' else 48*1024*1024):raise web.HTTPRequestEntityTooLarge(max_size=2*1024*1024 if kind=='scene' else 48*1024*1024,actual_size=len(raw))
        try:
            body=json.loads(raw);base=body.get('revision');document=body.get('document');validate(kind,document)
        except (ValueError,TypeError,AttributeError) as e:raise web.HTTPBadRequest(text=str(e))
        async with lock:
            old=row(kind)
            if type(base) is not int or base!=old['revision']:return web.json_response({'error':'conflict',**old},status=409)
            revision=base+1;payload=json.dumps(document,separators=(',',':'),allow_nan=False)
            db.execute('INSERT OR REPLACE INTO documents VALUES (?,?,?)',(kind,revision,payload));db.commit()
        event={'kind':kind,'revision':revision}
        for ws in list(sockets):
            try:await ws.send_json(event)
            except ConnectionError:sockets.discard(ws)
        return web.json_response(event,headers={'Cache-Control':'no-store'})
    async def subscribe(request):
        if request.headers.get('Origin') and not origin_ok(request):raise web.HTTPForbidden()
        if len(sockets)>=200:raise web.HTTPServiceUnavailable(text='Live subscriber limit')
        ws=web.WebSocketResponse(heartbeat=25,max_msg_size=1024);await ws.prepare(request);sockets.add(ws)
        await ws.send_json({'kind':'ready','scene':row('scene')['revision'],'billboards':row('billboards')['revision']})
        try:
            async for _ in ws:pass
        finally:sockets.discard(ws)
        return ws
    async def cleanup(_):
        for ws in list(sockets):await ws.close(code=1001)
        db.close()
    app.on_cleanup.append(cleanup)
    app.router.add_get('/live/config',config);app.router.add_post('/live/login',login);app.router.add_post('/live/logout',logout)
    app.router.add_get('/live/events',subscribe)
    app.router.add_get('/live/doc/{kind:scene|billboards}',getdoc);app.router.add_put('/live/doc/{kind:scene|billboards}',putdoc)
