import os
import json, html, shutil
from PIL import Image
SRC='/home/user/portfolio/build/i/'
OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
def sz(k):
    return Image.open(SRC+k+'.webp').size
# groups: id, rows of (key, width, label, alt, href)
G=[
 ('ig','On Instagram',[
   [('reel1-a',900,'z0d1ak teaser reel','Stone letters spelling z0d1ak on the seabed, with a turtle and a seahorse as two of the letters','https://www.instagram.com/reel/DbtSFvFS3mr/'),
    ('reel2-a',900,'z0d1ak wrap-up reel','The z0d1ak CTF finals on stage at VIT, with the title on the hall screen','https://www.instagram.com/reel/De9rYEhSb7f/')],
   [('pub-logs',900,'LOGS posts, as published','Three LOGS blog posts as published on ACM-VIT\'s Instagram',None),
    ('pub-dsp',900,'Distinguished Speaker posts, as published','Three published posts for the Distinguished Speaker session with Dr. Mehdi Bahrami',None)]]),
 ('c2c','Code2Create',[
   [('c2c-landing',1400,'RSVP site / landing','Code2Create website landing: a blossoming cherry tree at night, lanterns, the wordmark and a Register Now button',None),
    ('c2c-teaser',482,'Story / teaser','Code2Create teaser story with the cherry tree',None),
    ('c2c-post',560,'Post / what is Code2Create','Instagram post: What is Code2Create, framed between two cherry trees',None)]]),
 ('zod','z0d1ak CTF',[
   [('z-post7',620,'Post / competition structure','Instagram post: z0d1ak CTF Competition Structure',None),
    ('z-post-prize',500,'Post / prize sponsor','Post: prize sponsor Dataflow Security, with divers, a shark and a school of fish',None),
    ('z-post-sponsors1',500,'Post / sponsors 1','Post: sponsors on the stone slab',None),
    ('z-post-sponsors2',500,'Post / sponsors 2','Post: more sponsors on the stone slab',None)],
   [('z-story',410,'Story / sponsor teaser','Story: prize sponsor coming soon, with sharks and seahorses',None),
    ('z-aftermovie',410,'Story / aftermovie','Aftermovie story: the sea surface with dolphins jumping',None)]]),
 ('ocs','OCS, the board',[
   [('ocs-l-board',1000,'Home / board','OCS home: a board-game layout with domain tiles along the top, projects and events down the sides, dice and a music player',None),
    ('ocs-l-design',1000,'Landed on / Design','The board tilted in 3D toward the Design tile, with the Design card beside it',None)],
   [('ocs-l-events1',1000,'Landed on / Events','The Events rail in 3D with a fan of event cards, Code2Create in front',None),
    ('ocs-l-faq2',1000,'Landed on / FAQ','The FAQ tile in 3D with a deck of question cards, one pulled out to show its answer',None)]]),
 ('ocsd','OCS, Design domain',[
   [('ocs-design-welcome',1000,'Design / welcome','Welcome To ACM\'s DESIGN, with DESIGN spelled in tangram pieces',None),
    ('ocs-design-landing',1000,'Design / landing','DESIGN in tangram letters above the seven tangram pieces fitted together as one square',None)],
   [('ocs-design-aoi',1000,'Design / areas of interest','Areas of interest page with a tangram camera for video editing',None),
    ('ocs-design-flow',1000,'Design / applicant flow','The Design domain flow from landing to interview scheduler',None)]]),
 ('acm','ACM Connect',[
   [('acm-final-system-overview',1600,'Final app, grouped by flow','The final ACM Connect app grouped by flow',None)],
   [('acm-splash',300,'Splash','Splash screen',None),('acm-login',300,'Log in','Log in screen',None),('acm-signup',300,'Finish your account','Finish your account screen',None),
    ('acm-events',300,'Events','Events screen',None),('acm-calendar',300,'Calendar','Calendar screen',None),('acm-error',300,'Error','Error screen with a snow globe',None)],
   [('acm-engraving-library',1000,'Engraving library','Library of engraved objects used across the app',None)]]),
 ('dsp','DSP 2026',[
   [('dsp-landing',1300,'Event site / home','DSP session website: a dark wireframe mesh behind the workshop title',None),
    ('dsp-story',520,'Story / join','DSP story: ACM Distinguished Speaker Program, Join now',None)]]),
 ('logs','LOGS',[
   [('logs-jiya',720,'Post / e-reader','LOGS post: an e-reader showing an article title, author and blog link',None)]]),
]
GAPX,GAPY,PAD,LBLH=56,110,90,0
groups={}
for gid,name,rows in G:
    y=0;items=[];w_max=0
    for row in rows:
        x=0;hmax=0
        for k,w,lab,alt,href in row:
            iw,ih=sz(k);h=round(w*ih/iw)
            items.append(dict(k=k,x=x,y=y,w=w,h=h,lab=lab,alt=alt,href=href));x+=w+GAPX;hmax=max(hmax,h)
        w_max=max(w_max,x-GAPX);y+=hmax+GAPY
    groups[gid]=dict(name=name,items=items,w=w_max,h=y-GAPY)
# placement: rows of groups
layout=[['ig','c2c','zod'],['ocs','ocsd'],['acm','dsp','logs']]
SG=520
gy=0
for row in layout:
    gx=0;hm=0
    for gid in row:
        g=groups[gid];g['x']=gx;g['y']=gy;gx+=g['w']+2*PAD+SG;hm=max(hm,g['h']+2*PAD)
    gy+=hm+SG
# center rows horizontally relative to widest
widths=[sum(groups[g]['w']+2*PAD for g in row)+SG*(len(row)-1) for row in layout]
W=max(widths)
for row,wd in zip(layout,widths):
    off=(W-wd)/2
    for gid in row: groups[gid]['x']+=off
TOTH=gy-SG
world=[]
for gid,g in groups.items():
    sx,sy=g['x'],g['y']
    world.append(f'<div class="sec" data-g="{gid}" style="left:{sx}px;top:{sy}px;width:{g["w"]+2*PAD}px;height:{g["h"]+2*PAD}px"><span class="sl">{html.escape(g["name"])}</span></div>')
    for it in g['items']:
        x=sx+PAD+it['x'];y=sy+PAD+it['y']
        lab=html.escape(it['lab']);alt=html.escape(it['alt'],quote=True)
        img=f'<img src="i/{it["k"]}.webp" alt="{alt}" decoding="async" draggable="false">'
        if it['href']:
            inner=f'<a class="reel" href="{it["href"]}" target="_blank" rel="noopener" aria-label="{lab}, opens on Instagram">{img}<span class="play"><svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z"/></svg></span></a>'
            lab+=' <em>plays on Instagram</em>'
        else:
            inner=f'<button class="shot" type="button" aria-label="Open {lab}">{img}</button>'
        world.append(f'<figure class="fr" style="left:{x}px;top:{y}px;width:{it["w"]}px;height:{it["h"]}px"><figcaption class="fl">{lab}</figcaption>{inner}</figure>')
        shutil.copy(SRC+it['k']+'.webp',OUT+'i/'+it['k']+'.webp')
bbox={gid:[g['x'],g['y'],g['w']+2*PAD,g['h']+2*PAD] for gid,g in groups.items()}
bbox['all']=[0,0,W,TOTH]
open(OUT+'tools/world.html','w').write('\n'.join(world))
open(OUT+'tools/bbox.json','w').write(json.dumps(bbox))
print(W,TOTH);print(json.dumps(bbox))
