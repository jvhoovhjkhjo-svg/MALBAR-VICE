"""10-player guest-room signaling + static preview. Gameplay uses WebRTC, not WebSockets.
Install: pip install -r requirements-multiplayer.txt
Run: python multiplayer-server.py --root ../malabar-vice-light --port 5187
"""
import argparse, asyncio, json, os, re, time, uuid, secrets
from pathlib import Path
from aiohttp import web, WSMsgType
rooms = {}
MAX_ROOMS = 100

def roster(room):
    return {'type':'roster','room':room['id'],'host':next(iter(room['peers']),None),'peers':[{'id':p['id'],'slot':p['slot'],'name':p['name']} for p in room['peers'].values()]}
async def broadcast(room):
    msg=roster(room)
    for p in list(room['peers'].values()):
        if not p['ws'].closed:
            try: await p['ws'].send_json(msg)
            except ConnectionError: pass
async def signal(request):
    # Browsers may connect only from the same hostname or explicitly allowed static origins.
    origin=request.headers.get('Origin','')
    from urllib.parse import urlsplit
    allowed=set(filter(None,os.getenv('ALLOWED_ORIGINS','').split(',')))
    if origin and urlsplit(origin).netloc != request.host and origin not in allowed:
        raise web.HTTPForbidden(text='Origin is not allowed')
    ws=web.WebSocketResponse(heartbeat=20,max_msg_size=131072)
    await ws.prepare(request)
    room=None;pid=uuid.uuid4().hex[:16];bucket=[]
    try:
        msg=await asyncio.wait_for(ws.receive_json(),10)
        if not isinstance(msg,dict) or msg.get('type')!='join':
            await ws.close(code=1008,message=b'Join first');return ws
        name=re.sub(r'[^\w .-]','',str(msg.get('name','Driver')))[:18].strip() or 'Driver'
        action=msg.get('action','host')
        if action=='host':
            if len(rooms)>=MAX_ROOMS:
                await ws.send_json({'type':'error','message':'Rooms busy. Try later.'});await ws.close(code=1013);return ws
            while True:
                rid=''.join(secrets.choice('ABCDEFGHJKLMNPQRSTUVWXYZ23456789') for _ in range(6))
                if rid not in rooms:break
            room={'id':rid,'peers':{}};rooms[rid]=room
        elif action=='join':
            code=str(msg.get('code','')).strip().upper()
            room=rooms.get(code)
            if not room or len(room['peers'])>=10:
                await ws.send_json({'type':'error','message':'Room not found or full. Check the code.'});await ws.close(code=1008);room=None;return ws
        else:
            await ws.send_json({'type':'error','message':'Choose Host or Join with code.'});await ws.close(code=1008);return ws
        slot=next(i for i in range(10) if i not in [p['slot'] for p in room['peers'].values()])
        room['peers'][pid]={'id':pid,'slot':slot,'name':name,'ws':ws}
        await ws.send_json({'type':'welcome','id':pid,**{k:v for k,v in roster(room).items() if k!='type'}})
        await broadcast(room)
        async for message in ws:
            if message.type!=WSMsgType.TEXT:continue
            now=time.monotonic();bucket[:]=[t for t in bucket if now-t<1];bucket.append(now)
            if len(bucket)>80:
                await ws.close(code=1008,message=b'Signaling rate exceeded');break
            try: data=json.loads(message.data)
            except (ValueError,TypeError):continue
            if not isinstance(data,dict) or data.get('type')!='signal':continue
            dest=room['peers'].get(data.get('to'));payload=data.get('data')
            if not dest or dest['id']==pid or not isinstance(payload,dict):continue
            # Star topology: signaling only between host and a guest.
            host=next(iter(room['peers']),None)
            if pid!=host and dest['id']!=host:continue
            if not any(k in payload for k in ['description','candidate']):continue
            if not dest['ws'].closed:
                await dest['ws'].send_json({'type':'signal','from':pid,'data':payload})
    except (asyncio.TimeoutError,ValueError,TypeError,ConnectionError):pass
    finally:
        if room:
            room['peers'].pop(pid,None)
            if not room['peers']:rooms.pop(room['id'],None)
            else:await broadcast(room)
        await ws.close()
    return ws
async def config(request):
    ice=[{'urls':'stun:stun.l.google.com:19302'}]
    if os.getenv('TURN_URL'):
        ice.append({'urls':os.environ['TURN_URL'],'username':os.getenv('TURN_USERNAME',''),'credential':os.getenv('TURN_CREDENTIAL','')})
    origin=request.headers.get('Origin','')
    headers={'Vary':'Origin'}
    if origin in set(filter(None,os.getenv('ALLOWED_ORIGINS','').split(','))):headers['Access-Control-Allow-Origin']=origin
    return web.json_response({'iceServers':ice},headers=headers)
async def main():
    parser=argparse.ArgumentParser();parser.add_argument('--root',default=str(Path(__file__).resolve().parent));parser.add_argument('--port',type=int,default=5187);args=parser.parse_args();root=Path(args.root).resolve()
    app=web.Application(client_max_size=50*1024*1024)
    from live_world_server import install_live_world
    install_live_world(app,root)
    app.router.add_get('/signal',signal);app.router.add_get('/net-config',config)
    app.router.add_get('/health',lambda r:web.json_response({'ok':True,'rooms':len(rooms),'capacity':10}))
    async def static(request):
        rel=request.match_info['path'] or 'index.html';p=(root/rel).resolve()
        if not p.is_relative_to(root) or not p.is_file() or any(x.startswith('.') for x in Path(rel).parts) or p.suffix in {'.py','.rs','.toml','.lock'}:
            raise web.HTTPNotFound()
        # .gz is an opaque body: the browser loader decompresses it explicitly.
        return web.FileResponse(p,headers={'Cache-Control':'no-cache'})
    app.router.add_get('/{path:.*}',static)
    runner=web.AppRunner(app);await runner.setup();site=web.TCPSite(runner,'0.0.0.0',args.port);await site.start();print(f'Multiplayer preview listening on {args.port}',flush=True)
    await asyncio.Event().wait()
if __name__=='__main__':asyncio.run(main())
