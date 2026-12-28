from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import os,subprocess,socket,time,json,base64,urllib.request,urllib.error
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
base='http://127.0.0.1:8877/v1/projects/demo-petquest/databases/(default)/documents'
http=urllib.request.build_opener(urllib.request.ProxyHandler({}))
path='projects/demo-petquest/databases/(default)/documents/'
def val(x):
 if isinstance(x,bool):return {'booleanValue':x}
 if isinstance(x,str):return {'stringValue':x}
 if isinstance(x,int):return {'integerValue':str(x)}
 if isinstance(x,list):return {'arrayValue':{'values':[val(v) for v in x]}}
 return {'mapValue':{'fields':{k:val(v) for k,v in x.items()}}}
def write(p,d):return {'update':{'name':path+p,'fields':{k:val(v) for k,v in d.items()}}}
def request(url,body=None,token='owner',method=None):
 r=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'},method=method)
 try:
  with http.open(r,timeout=20) as response:return response.status,response.read()
 except urllib.error.HTTPError as e:return e.code,e.read()
def enc(d):return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
def token(uid):return enc({'alg':'none','typ':'JWT'})+'.'+enc(dict(sub=uid,user_id=uid,iat=int(time.time()),exp=int(time.time())+3600,aud='demo-petquest',iss='https://securetoken.google.com/demo-petquest',email=uid+'@example.com',email_verified=True,firebase={'sign_in_provider':'password'}))+'.'
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
log=(root/'validacao/reset-e2e-emulator.log').open('w')
emu=subprocess.Popen([str(Path(os.environ['JAVA_HOME'])/'bin/java'),'-Xmx512m','-jar',os.environ['FIRESTORE_JAR'],'--host','127.0.0.1','--port','8877','--project_id','demo-petquest','--rules',str(root/'firestore.rules')],stdout=log,stderr=subprocess.STDOUT)
try:
 for _ in range(100):
  try:socket.create_connection(('127.0.0.1',8877),timeout=.5).close();break
  except OSError:time.sleep(.2)
 else:raise RuntimeError('Emulator failed')
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--no-zygote','--single-process'])
  page=browser.new_page();page.set_default_timeout(10000)
  bundle=json.loads((root/'conteudo/2027-01/pacote.json').read_text())
  for case in ['basic','metadata','empty','resume','catalog','fault']:
   extra=case in ['metadata','resume','empty','fault'];uid='reset'+case;profile='families/'+uid+'/profiles/child';t=token(uid)
   catalog={**bundle['catalogPatch'],'ideas':[]}
   catalog['labels']['item_draft']='Item de teste';catalog['images']['item_draft']=catalog['images']['item_oculos_sol'];catalog['prices']['item_draft']=0
   docs=[write('panelAdmins/'+uid,{'enabled':True}),write('families/'+uid,{'ownerUid':uid,'schemaVersion':1}),write(profile,dict(name='Teste',**({'legacyField':'preserve'} if extra else {}),**({'deleting':2} if case=='resume' else {}))),write('public/game',catalog),write('seasons/2027-01',bundle['season']),write('journey/testdraft',dict(title='Teste',kind='medal',metric='owned',target=1,reference='',items=['item_draft'],month='',secret=False,enabled=True,coins=0,xp=0,item='',message='',image=''))]
   for section in ['game','quests','milestones','album','discoveries','arcadeClaims','hints','inventory','careHistory','achievements']:
    if case!='empty':docs.append(write(profile+'/'+section+'/example',{'name':'synthetic'}))
   for i in range(0 if case=='empty' else 2):docs.append(write('deviceLinks/'+uid+str(i),dict(owner=uid,child='child')))
   for i in range(0 if case=='empty' else 7):docs.append(write('invites/'+uid+str(i),dict(owner=uid,child='child')))
   assert request(base+':commit',{'writes':docs})[0]==200
   page.unroute('https://firestore.googleapis.com/**');denied=[];calls=[];faultAttempted=False
   def route(r):
    global faultAttempted
    suffix=r.request.url.split('/documents',1)[1]
    bodyData=json.loads(r.request.post_data) if r.request.post_data else None
    if case=='fault' and not faultAttempted and suffix==':commit' and any(w.get('updateMask',{}).get('fieldPaths')==['deleting'] and not w.get('update',{}).get('fields') for w in (bodyData or {}).get('writes',[])):
     faultAttempted=True;r.fulfill(status=403,json={'error':{'status':'PERMISSION_DENIED'}});return
    status,body=request(base+suffix,bodyData,t,r.request.method)
    calls.append((r.request.method,suffix,status))
    if status>=400 and status!=404:denied.append((suffix,status,body.decode()[:400],r.request.post_data))
    r.fulfill(status=status,body=body,content_type='application/json')
   page.route('https://firestore.googleapis.com/**',route)
   page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
   page.evaluate('''({uid,t})=>{session={project:'demo-petquest',uid,role:'admin',auth:{currentUser:{uid,getIdToken:async()=>t}}};draw();}''',dict(uid=uid,t=t))
   page.get_by_role('button',name='Jornada',exact=True).click()
   page.get_by_role('button',name='Preparar início do zero',exact=True).click()
   page.get_by_role('button',name='Preparar revisão',exact=True).click()
   page.locator('#reset-item-item_draft').wait_for(state='visible')
   assert page.locator('#reset-item-item_draft').count()==1
   assert page.locator('#reset-item-item_medal_sol').count()==0
   assert page.locator('#reset-item-item_prancha_mares').count()==0
   if case=='catalog':page.locator('#reset-item-item_draft').check()
   page.locator('#reset-name').fill('Teste')
   page.get_by_role('button',name='Zerar tudo e retirar itens selecionados',exact=True).click()
   page.wait_for_function('()=>!document.querySelector("#ok")?.disabled')
   if case=='fault':
    assert faultAttempted
    assert 'concluir o reinício preservando o cadastro' in page.locator('#error').inner_text()
    assert 'pode ter removido dados' in page.locator('#error').inner_text()
    assert json.loads(request(base+'/'+profile)[1])['fields']['deleting']['integerValue']=='2'
    page.get_by_role('button',name='Cancelar',exact=True).click()
    page.get_by_role('button',name='Preparar início do zero',exact=True).click()
    page.get_by_role('button',name='Preparar revisão',exact=True).click()
    page.locator('#reset-name').fill('Teste')
    page.get_by_role('button',name='Zerar tudo e retirar itens selecionados',exact=True).click()
    page.wait_for_function('()=>!document.querySelector("#ok")?.disabled')
   assert not denied,(case,denied)
   assert not page.locator('dialog').is_visible(),(case,page.locator('#error').inner_text())
   status,raw=request(base+'/'+profile);fields=json.loads(raw)['fields'];assert status==200
   assert fields.get('name',{}).get('stringValue')=='Teste'
   assert 'deleting' not in fields
   if extra:assert fields['legacyField']['stringValue']=='preserve'
   if case=='empty':assert not any(method=='POST' and suffix==':commit' for method,suffix,code in calls)
   for section in ['game','quests','milestones','album','discoveries','arcadeClaims','hints','inventory','careHistory','achievements']:
    status,raw=request(base+'/'+profile+'/'+section);assert status==200 and not json.loads(raw).get('documents')
   status,raw=request(base+'/public/game');finalCatalog=json.loads(raw)['fields']['labels']['mapValue']['fields']
   assert 'item_medal_sol' in finalCatalog and 'item_prancha_mares' in finalCatalog
   assert ('item_draft' in finalCatalog)==(case!='catalog')
   if case=='catalog':
    status,raw=request(base+'/journey/testdraft');assert json.loads(raw)['fields']['enabled']['booleanValue'] is False
   print('PASS reset end-to-end:',case,'— profile preserved, all sections empty, approved items retained',flush=True)
  page.close()
  browser.close()
finally:
 emu.terminate();emu.wait(timeout=20);log.close();server.shutdown()
