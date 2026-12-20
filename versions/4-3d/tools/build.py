import os
import json, html
from PIL import Image
OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
R=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'data','rooms.json')))
C4=json.load(open(OUT+'tools/copy4.json'))
for r in R:
    r.update(C4.get(r['id'],{}))
E='vaidant.tyagi2007@gmail.com'
def esc(s): return html.escape(s,quote=True)
works={}
for r in R:
    for row in r['rows']:
        for k,wt,t,m,a,h in row:
            w,hh=Image.open(OUT+'i/'+k+'.webp').size
            works[k]=dict(t=html.unescape(t),m=html.unescape(m),a=a,h=h,room=r['id'],w=w,hh=hh)
NAV={'screen':'Instagram','c2c':'Code2Create','zod':'z0d1ak','ocs':'OCS','ocsd':'OCS Design','acm':'ACM Connect','dsp':'DSP','logs':'LOGS'}
nav=''.join(f'<a href="#{r["id"]}" data-id="{r["id"]}">{NAV[r["id"]]}</a>' for r in R)
secs=''
for i,r in enumerate(R):
    keys=[k for row in r['rows'] for k,*_ in row]
    paras=''.join(f'<p>{p}</p>' for p in r['text'])
    specs='<dl class="specs">'+''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a,b in r['specs'])+'</dl>'
    sw=('<div class="sw" aria-label="Colours used">'+''.join(f'<span style="background:{c}" title="{c}"></span>' for c in r['sw'])+'</div>') if r['sw'] else ''
    pieces=''.join(f'<button type="button" class="piece" data-k="{k}">{esc(works[k]["t"])}</button>' for k in keys)
    extra=''
    if r['id']=='screen':
        extra='<p class="watch"><a href="https://www.instagram.com/reel/DbtSFvFS3mr/" target="_blank" rel="noopener">Watch the teaser on Instagram</a><a href="https://www.instagram.com/reel/De9rYEhSb7f/" target="_blank" rel="noopener">Watch the wrap-up on Instagram</a></p>'
    cls=' flip' if i%2 else ''
    secs+=f'''
<section class="proj{cls}" id="{r["id"]}">
  <div class="txt"><div class="lead"><h2>{r["title"]}</h2><p class="credit">{r["credit"]}</p></div><div class="body">{paras}{extra}{specs}{sw}</div></div>
  <div class="side"><div class="stage" data-scene="{r["id"]}" aria-label="3D view of {esc(html.unescape(r['title']))}" role="img"></div>
  <div class="pieces"><span>Pieces</span>{pieces}</div></div>
</section>'''
    if r['id']=='ocs': secs+='\n<div class="strip" id="strip" aria-hidden="true"></div>'
IDX=''.join(f'<li><a href="#{r["id"]}" data-id="{r["id"]}" data-name="{NAV[r["id"]]}"><span class="n">{NAV[r["id"]]}</span><span class="d">{r["specs"][0][1]}</span></a></li>' for r in R)
NAVL=''.join(f'<li><a href="#{r["id"]}">{NAV[r["id"]]}</a></li>' for r in R)
tpl=open(OUT+'tools/template.html').read()
out=tpl.replace('%%IDX%%',IDX).replace('%%NAVL%%',NAVL).replace('%%NAV%%',nav).replace('%%SECS%%',secs).replace('%%E%%',E).replace('%%WORKS%%',json.dumps(works).replace('</','<\\/'))
open(OUT+'index.html','w').write(out)
print(len(out))
