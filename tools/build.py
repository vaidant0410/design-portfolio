import os
import json, html
from PIL import Image
OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
R=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'data','rooms.json')))
C4=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'data','copy4.json')))
for r in R: r.update(C4.get(r['id'],{}))
# film page only: the Instagram scene shows the two reels; DSP and LOGS have their own scenes
FILM={'screen':{'credit':'Reels that went out on the chapter&#8217;s account.','text':['I made both z0d1ak reels on my own, from start to finish: the teaser before the event and the wrap-up after it.'],'specs':[['Made','Two reels'],['Where','ACM&#8209;VIT&#8217;s Instagram']]}}
for r in R: r.update(FILM.get(r['id'],{}))
E='vaidant.tyagi2007@gmail.com'
def un(s): return html.unescape(s)
NAV={'screen':'Instagram','c2c':'Code2Create','zod':'z0d1ak','ocs':'OCS','ocsd':'OCS Design','acm':'ACM Connect','dsp':'DSP','logs':'LOGS'}
PICK={
 'screen':('reel1-a',['reel2-a']),
 'c2c':('c2c-landing',['c2c-teaser','c2c-post']),
 'zod':('z-post7',['z-post-prize','z-story','z-post-sponsors1','z-aftermovie']),
 'ocs':('ocs-l-design',['ocs-l-board','ocs-l-events1','ocs-l-faq2']),
 'ocsd':('ocs-design-welcome',['ocs-design-landing','ocs-design-aoi','ocs-design-flow']),
 'acm':('acm-final-system-overview',['acm-splash','acm-events','acm-login','acm-calendar']),
 'dsp':('dsp-landing',['dsp-story']),
 'logs':('logs-jiya',[]),
}
# background top, bottom, accent ink, second ink (sRGB hex)
PAL={
 'intro':['#17161a','#060607','#f2f2f2','#8f8f95'],
 'screen':['#2a1830','#0b0710','#f3a5c4','#8f6cf0'],
 'c2c':['#3a1c2e','#050304','#E38AAB','#B44E75'],
 'zod':['#0a6a8f','#001a3d','#87C9E7','#2395C7'],
 'ocs':['#5a5046','#1a1612','#f2c14e','#e5533d'],
 'ocsd':['#6a2628','#1e0a0b','#FF793E','#F0A3C2'],
 'acm':['#5d5a50','#1c1a18','#DDD9C8','#979488'],
 'dsp':['#2b3b42','#020304','#CECFCF','#6F8197'],
 'logs':['#24342a','#070b08','#FFFFFF','#80716A'],
 'end':['#141317','#030304','#f2f2f2','#8f8f95'],
}
works={}
for r in R:
    for row in r['rows']:
        for k,wt,t,m,a,h in row:
            w,hh=Image.open(OUT+'i/'+k+'.webp').size
            import hashlib; v=hashlib.sha1(open(OUT+'i/'+k+'.webp','rb').read()).hexdigest()[:8]
            works[k]=dict(t=un(t),m=un(m),a=un(a),h=h,w=w,h2=hh,v=v)
if 'z-aftermovie' in works: works['z-aftermovie'].update(t='Aftermovie', m='A frame from the aftermovie reel', a='Aftermovie frame: total prize pool of 18,000+ USD, with photos of the winning teams on stage')
scenes=[]
for r in R:
    key,secs=PICK[r['id']]
    allk=[k for row in r['rows'] for k,*_ in row]
    scenes.append(dict(id=r['id'],nav=NAV[r['id']],title=un(r['title']),credit=un(r['credit']),
      text=[un(p) for p in r['text']],specs=[[un(a),un(b)] for a,b in r['specs']],
      key=key,secs=secs,all=allk,order=[key]+secs+([] if r['id']=='screen' else [k for k in allk if k!=key and k not in secs]),pal=PAL[r['id']],sw=r['sw']))
data=dict(scenes=scenes,works=works,pal={'intro':PAL['intro'],'end':PAL['end']})
def esc(s): return html.escape(s,quote=True)
# captions + accessible text
caps=''; txt=''
for i,s in enumerate(scenes):
    paras=''.join(f'<p class="t t{j+1}"><span class="m"><span>{esc(p)}</span></span></p>' for j,p in enumerate(s['text']))
    specs='<dl class="specs">'+''.join(f'<div><dt>{esc(a)}</dt><dd>{esc(b)}</dd></div>' for a,b in s['specs'])+'</dl>'
    extra=''
    if s['id']=='screen':
        extra='<p class="watch"><a href="https://www.instagram.com/reel/DbtSFvFS3mr/" target="_blank" rel="noopener">Watch the teaser</a><a href="https://www.instagram.com/reel/De9rYEhSb7f/" target="_blank" rel="noopener">Watch the wrap-up</a></p>'
    FI='<svg class="fi" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 1.5v13M10.5 1.5v13M1.5 5.5h13M1.5 10.5h13"/></svg>'
    pieces=''.join(f'<li><button type="button" class="pc{" sel" if k==s["key"] else ""}" data-k="{k}">{FI}<span>{esc(works[k]["t"])}</span></button></li>' for k in s['order'])
    # contrast of the caption text on the sky, filled in on the page (it depends on where the caption sits)
    wc='<p class="wc"><span>Text on sky</span><code>&#8211;</code><b></b></p>'
    cs='<div class="cs"><span class="lbl">Contrast</span>'+wc+'</div>'
    if s['sw']:
        cs='<div class="cs"><span class="lbl">Colour styles</span><ul>'+''.join(f'<li><span class="swc" style="background:{c}"></span><code>{c.upper()}</code></li>' for c in s['sw'])+'</ul>'+wc+'</div>'
    thumbs='<div class="thumbs" role="group" aria-label="Pieces">'+''.join(f'<button type="button" class="th" data-k="{k}" data-i="{i}" aria-label="{esc(works[k]["t"])}"><img src="i/{k}.webp?v={works[k]["v"]}" alt="" loading="lazy" decoding="async" width="{works[k]["w"]}" height="{works[k]["h2"]}"><i class="pp"></i></button>' for i,k in enumerate(s['order']))+'</div>' if len(s['order'])>1 else ''
    t=esc(s['title'])
    caps+=f'''
<section class="cap" data-s="{i+1}" aria-label="{t}">
 <h2 class="riso"><span class="m"><span class="a">{t}</span><span class="b">{t}</span></span></h2>
 <p class="credit"><span class="m"><span>{esc(s['credit'])}</span></span></p>
 <div class="tx">{paras}</div>
 {thumbs}<div class="more">{extra}{specs}<button type="button" class="allp">See It Full Size</button><div class="pnl"><div class="lyr"><span class="lbl">Layers</span><ul>{pieces}</ul></div>{cs}</div></div>
</section>'''
    alts=''.join(f'<li>{esc(works[k]["t"])}: {esc(works[k]["a"])}</li>' for k in s['order'])
    txt+=f'<section><h2>{t}</h2><p>{esc(s["credit"])}</p>'+''.join(f'<p>{esc(p)}</p>' for p in s['text'])+specs+extra+f'<ul>{alts}</ul></section>'
NAVB=''.join(f'<button type="button" class="tk" data-s="{i+1}">{esc(s["nav"])}</button>' for i,s in enumerate(scenes))
IDX=''.join(f'<li><button type="button" data-s="{i+1}"><span class="n">{esc(s["nav"])}</span><span class="d">{esc(s["specs"][0][1])}</span></button></li>' for i,s in enumerate(scenes))
tpl=open(OUT+'tools/template.html').read()
import hashlib, re as _re
_sh=hashlib.sha1(open(OUT+'shaders.js','rb').read()).hexdigest()[:8]
_f=open(OUT+'film.js').read(); _f2=_re.sub(r"import \* as SH from './shaders\.js(\?v=[0-9a-f]+)?';", "import * as SH from './shaders.js?v="+_sh+"';", _f, count=1)
if _f2!=_f: open(OUT+'film.js','w').write(_f2)
FV=hashlib.sha1(_f2.encode()).hexdigest()[:8]
out=(tpl.replace('%%CAPS%%',caps).replace('%%TXT%%',txt).replace('%%NAVB%%',NAVB).replace('%%IDX%%',IDX)
     .replace('%%E%%',E).replace('%%FV%%',FV).replace('%%DATA%%',json.dumps(data,ensure_ascii=False).replace('</','<\\/')))
assert '%%' not in out
open(OUT+'index.html','w').write(out)
print(len(out))
