import os
import html, shutil, json
from PIL import Image
SRC='/home/user/portfolio2/i/'
OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
E='vaidant.tyagi2007@gmail.com'
def esc(s): return html.escape(s, quote=True)
def sz(k): return Image.open(SRC+k+'.webp').size

# room: id, plan label, grid cell (col,row), wall, ink, sub, title, credit, paragraphs, rows of works
# work: (key, weight, title, medium, alt, href)
R=[
 dict(id='screen',specs=[('Made','Both z0d1ak reels, start to finish, and the posts below'),('Where','ACM&#8209;VIT&#8217;s Instagram')],sw=[],plan='Instagram',cell=(1,2),wall='#141414',ink='#EFEFEF',sub='#A3A3A3',
  title='On ACM&#8209;VIT&#8217;s Instagram',credit='Reels and posts that went out on the chapter&#8217;s own account',
  text=['Before the case studies, here&#8217;s some of my work that actually went out. I made both z0d1ak reels myself, from the first frame to the last.',
        'The posts for LOGS and for Dr. Mehdi Bahrami&#8217;s Distinguished Speaker session went out on the same account.'],
  rows=[[('reel1-a',1,'z0d1ak CTF teaser','Instagram reel, plays on Instagram','Stone letters spelling z0d1ak on the seabed, with a turtle and a seahorse as two of the letters','https://www.instagram.com/reel/DbtSFvFS3mr/'),
         ('reel2-a',1,'z0d1ak CTF wrap-up','Instagram reel, plays on Instagram','The z0d1ak CTF finals on stage at VIT, with the title on the hall screen','https://www.instagram.com/reel/De9rYEhSb7f/')],
        [('pub-logs',1,'LOGS posts','On the feed, as published','Three LOGS blog posts as published on ACM-VIT\'s Instagram',None)],
        [('pub-dsp',1,'Distinguished Speaker posts','On the feed, as published','Three published posts for the Distinguished Speaker session with Dr. Mehdi Bahrami',None)]]),
 dict(id='c2c',specs=[('Role','RSVP site, every post and story'),('For','ACM and ACM&#8209;W, graVITas&#8217;26'),('When','September 2026')],sw=['#000000','#49290D','#6A4359','#B44E75','#E38AAB'],plan='Code2Create',cell=(2,2),wall='#B44E75',ink='#FFFFFF',sub='#FFEDF3',
  title='Code2Create',credit='Hackathon by ACM and ACM&#8209;W at graVITas&#8217;26, 6 to 8 September 2026. I designed the RSVP site and every Instagram post and story.',
  text=['The whole event lives in one night scene: a cherry tree in full bloom, petals drifting down and paper lanterns hanging in the dark. Even the wordmark joins in, with a blossom for the second &#8220;o&#8221; and a petal for the &#8220;e&#8221;.',
        'I carried that scene from the site where students signed up through every post and story, so wherever someone came across Code2Create, it felt like the same event. The tagline sums it up: &#8220;Don&#8217;t just code for the vibes, Code2Create.&#8221;'],
  rows=[[('c2c-landing',1,'RSVP site','Landing page, designed in Figma','Code2Create website landing: a blossoming cherry tree at night, lanterns, the wordmark and a Register Now button',None)],
        [('c2c-teaser',482,'Teaser','Instagram story','Code2Create teaser story with the cherry tree',None),
         ('c2c-post',560,'What is Code2Create?','Instagram post','Instagram post: What is Code2Create, framed between two cherry trees',None)]]),
 dict(id='zod',specs=[('Role','Every Instagram post and story'),('For','graVITas&#8217;26'),('Reels','Both, made by me')],sw=['#002654','#005A7D','#2395C7','#87C9E7','#D6D1C6'],plan='z0d1ak CTF',cell=(2,1),wall='#87C9E7',ink='#002654',sub='#1E4E78',
  title='z0d1ak CTF',credit='Capture-the-flag contest at graVITas&#8217;26, set at the bottom of the sea. I designed its Instagram posts and stories.',
  text=['Every post is built from the same few pieces: the logo, where a turtle and a seahorse stand in for two of the letters, a slab of mossy, sand-coloured stone that holds the message, and sea life drifting through deep blue water.',
        'Since the slab can carry anything, from a headline to a row of sponsor logos to a simple &#8220;Coming soon&#8221;, each new post still feels like part of the same world. The reels at the start come from this campaign too.'],
  rows=[[('z-post7',1,'Competition structure','Instagram post','Instagram post: z0d1ak CTF Competition Structure',None),
         ('z-post-prize',1,'Prize sponsor','Instagram post','Post: prize sponsor Dataflow Security, with divers, a shark and a school of fish',None)],
        [('z-post-sponsors1',1,'Sponsors','Instagram post','Post: sponsors on the stone slab',None),
         ('z-post-sponsors2',1,'More sponsors','Instagram post','Post: more sponsors on the stone slab',None),
         ('z-story',1,'Sponsor teaser','Instagram story','Story: prize sponsor coming soon, with sharks and seahorses',None),
         ('z-aftermovie',1,'Aftermovie','Instagram story','Aftermovie story: the sea surface with dolphins jumping',None)]]),
 dict(id='ocs',specs=[('Role','Home and landing pages'),('For','ACM&#8209;VIT&#8217;s next organizing committee'),('When','Being built now')],sw=[],plan='OCS board',cell=(1,1),wall='#655B4F',ink='#FFFFFF',sub='#DCD6CC',
  title='OCS 2027&#8209;28',credit='Application site for ACM&#8209;VIT&#8217;s next organizing committee, still being built. I designed the home and landing pages.',
  text=['The home page is a board game. The five domains sit along the top as tiles, events and projects run down the sides, and there are dice and a corner for meets.',
        'When you land on a tile, the board tips into 3D and leans toward it. The tile lights up in its domain&#8217;s colour, and its card comes up beside it.'],
  rows=[[('ocs-l-board',1,'The board','Home page, before anyone rolls','OCS home: a board-game layout with domain tiles along the top, projects and events down the sides, dice and a music player',None),
         ('ocs-l-design',1,'Landed on Design','Home page, tilted toward the tile','The board tilted in 3D toward the Design tile, with the Design card beside it',None)],
        [('ocs-l-events1',1,'Landed on Events','Home page, tilted toward the tile','The Events rail in 3D with a fan of event cards, Code2Create in front',None),
         ('ocs-l-faq2',1,'Landed on FAQ','Home page, tilted toward the tile','The FAQ tile in 3D with a deck of question cards, one pulled out to show its answer',None)]]),
 dict(id='ocsd',specs=[('Role','The whole Design domain'),('For','Applicants to the design team'),('Pages','Welcome to interview booking')],sw=['#501E20','#FF793E','#F0A3C2','#5AA635','#FFD82E'],plan='OCS Design',cell=(0,1),wall='#501E20',ink='#FFFFFF',sub='#F0A3C2',
  title='OCS, the Design domain',credit='The part of the same site where people apply to the design team. I designed the whole domain.',
  text=['Every domain on the site gets its own game, with its own colours and type, so no two feel alike. For Design I picked tangram, and every page is put together from the same seven pieces.',
        'Applicants arrive at the welcome page, read the story and the instructions, pick their areas of interest, answer a few questions and book an interview, all without leaving that tangram world.'],
  rows=[[('ocs-design-welcome',1,'Welcome','Figma frame','Welcome To ACM\'s DESIGN, with DESIGN spelled in tangram pieces',None),
         ('ocs-design-landing',1,'Landing page','Figma frame','DESIGN in tangram letters above the seven tangram pieces fitted together as one square',None)],
        [('ocs-design-aoi',1,'Areas of interest','Figma frame','Areas of interest page with a tangram camera for video editing',None),
         ('ocs-design-flow',1,'From landing to interview','The applicant flow, start to finish','The Design domain flow from landing to interview scheduler',None)]]),
 dict(id='acm',specs=[('Role','Screens across the app, and its look'),('For','ACM&#8209;VIT members'),('Size','30 screens')],sw=['#22201E','#555248','#979488','#C4C4B6','#DDD9C8'],plan='ACM Connect',cell=(0,0),wall='#22201E',ink='#EEEBE2',sub='#A9A598',
  title='ACM Connect',credit='An app that helps chapter members keep up with events, meetings, resources and each other, across 30 screens.',
  text=['Members sign in with their VIT registration number and reset their password through their VTOP email, so there&#8217;s no new account to remember.',
        'I designed screens all over the app and pitched its look: stone-coloured paper, a classic serif and old engravings of an hourglass, a key, a ticket, a pocket watch and a snow globe, all joined by a dashed line. Members liked it when we tested it, so it stayed.'],
  rows=[[('acm-final-system-overview',1,'The final app','Every screen, grouped by flow','The final ACM Connect app grouped by flow',None)],
        [('acm-splash',1,'Splash','App screen','Splash screen',None),('acm-login',1,'Log in','App screen','Log in screen',None),('acm-signup',1,'Finish your account','App screen','Finish your account screen',None),
         ('acm-events',1,'Events','App screen','Events screen',None),('acm-calendar',1,'Calendar','App screen','Calendar screen',None),('acm-error',1,'Error','App screen','Error screen with a snow globe',None)],
        [('acm-engraving-library',1,'Engravings','The library of objects used across the app','Library of engraved objects used across the app',None)]]),
 dict(id='dsp',specs=[('Role','Event site and story'),('For','ACM Distinguished Speaker Program'),('When','30 July 2026')],sw=['#000000','#27201C','#334349','#6F8197','#CECFCF'],plan='DSP 2026',cell=(1,0),wall='#CECFCF',ink='#101418',sub='#3F4A53',
  title='DSP 2026',credit='ACM Distinguished Speaker session with Dr. Mehdi Bahrami, held online on 30 July 2026. I designed the event site, which stayed live while the event ran.',
  text=['The session was a one-hour workshop called &#8220;Building Advanced AI Applications and Agents in One Hour&#8221;. The site walked people through the session, the speaker and the event details, all set against a dark wireframe mesh.'],
  rows=[[('dsp-landing',1300,'Event site','Landing page, designed in Figma','DSP session website: a dark wireframe mesh behind the workshop title',None),
         ('dsp-story',520,'Join now','Instagram story','DSP story: ACM Distinguished Speaker Program, Join now',None)]]),
 dict(id='logs',specs=[('Role','Every post and LinkedIn banner'),('For','ACM&#8209;VIT&#8217;s blog'),('Authors','Six')],sw=['#172119','#414141','#80716A','#B5ADA7','#FFFFFF'],plan='LOGS',cell=(2,0),wall='#B5ADA7',ink='#172119',sub='#414141',
  title='LOGS',credit='ACM&#8209;VIT&#8217;s blog series, where chapter members write long pieces that get shared on Instagram and LinkedIn.',
  text=['The topics wander from Kolmogorov complexity to brain-computer interfaces. Each post puts the article&#8217;s title, author and blog link on the screen of an e-reader, and every one of the six authors got a LinkedIn banner to match.',
        'The e-reader was my idea, and I designed every post and banner in the series.'],
  rows=[[('logs-jiya',1,'LOGS post','Instagram post','LOGS post: an e-reader showing an article title, author and blog link',None)]]),
]
ENT=dict(id='top',plan='Entrance',cell=(0,2),wall='#ECEDEE',ink='#121212',sub='#55585C')

# ---------- floor plan ----------
CW,CH=100,72
def plan(big):
    order=[ENT]+R
    cells={r['cell']:r for r in order}
    out=[]
    for r in order:
        c,rw=r['cell'];x,y=c*CW,rw*CH
        fill=r['wall'] if big else '#FFFFFF'
        out.append(f'<a href="#{r["id"]}" class="pr" data-id="{r["id"]}" aria-label="{esc(html.unescape(r["plan"]))}"><rect x="{x}" y="{y}" width="{CW}" height="{CH}" fill="{fill}" data-wall="{r["wall"]}"/>')
        if big: out.append(f'<text x="{x+8}" y="{y+CH-9}" fill="{r["ink"]}">{"You are here" if r is ENT else r["plan"]}</text>')
        out.append('</a>')
    path=[ENT]+R
    doors=set()
    for a,b in zip(path,path[1:]):
        doors.add(frozenset([a['cell'],b['cell']]))
    L=[]
    G=22
    def seg(x1,y1,x2,y2,door):
        if not door: L.append((x1,y1,x2,y2));return
        if x1==x2:
            m=(y1+y2)/2;L.append((x1,y1,x1,m-G/2));L.append((x1,m+G/2,x1,y2))
        else:
            m=(x1+x2)/2;L.append((x1,y1,m-G/2,y1));L.append((m+G/2,y1,x2,y1))
    for rw in range(3):
        for c in range(1,3):
            seg(c*CW,rw*CH,c*CW,(rw+1)*CH,frozenset([(c-1,rw),(c,rw)]) in doors)
    for c in range(3):
        for rw in range(1,3):
            seg(c*CW,rw*CH,(c+1)*CW,rw*CH,frozenset([(c,rw-1),(c,rw)]) in doors)
    # outer walls, front door at bottom of entrance
    seg(0,0,3*CW,0,False);seg(0,0,0,3*CH,False);seg(3*CW,0,3*CW,3*CH,False)
    seg(0,3*CH,CW,3*CH,True);seg(CW,3*CH,3*CW,3*CH,False)
    walls=''.join(f'<line x1="{a}" y1="{b}" x2="{c}" y2="{d}"/>' for a,b,c,d in L)
    return f'<svg class="plan{" big" if big else ""}" viewBox="-3 -3 {3*CW+6} {3*CH+6}" role="img" aria-label="Map of the rooms">{"".join(out)}<g class="walls">{walls}</g></svg>'

# ---------- rooms ----------
def work(k,wt,title,med,alt,href,room):
    shutil.copy(SRC+k+'.webp',OUT+'i/'+k+'.webp')
    w,h=sz(k)
    img=f'<img src="i/{k}.webp" width="{w}" height="{h}" alt="{esc(alt)}" decoding="async">'
    lab=f'<figcaption><b>{title}</b><span>{med}</span></figcaption>'
    if href:
        inner=f'<a class="pic reel" href="{href}" target="_blank" rel="noopener" aria-label="{esc(title)}, opens on Instagram">{img}<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z"/></svg></span></a>'
    else:
        inner=f'<button class="pic" type="button" data-room="{room}" aria-label="See {esc(title)} bigger">{img}</button>'
    return f'<figure class="work" style="--ar:{w/h:.4f};--wt:{wt}">{inner}{lab}</figure>'

def rows_html(r):
    out=[]
    for row in r['rows']:
        # equal-height rows when weights are 1; otherwise weights scale widths
        items=[]
        for k,wt,ti,me,al,hr in row:
            w,h=sz(k)
            grow = (w/h) if wt==1 else (wt/1000)
            items.append((k,grow,ti,me,al,hr))
        rar=sum(sz(k)[0]/sz(k)[1] for k,*_ in row)
        out.append(f'<div class="row n{len(row)}" style="--rar:{rar:.3f};--n:{len(row)}">'+''.join(work(k,f'{g:.4f}',t,m,a,h_,r['id']) for k,g,t,m,a,h_ in items)+'</div>')
    return ''.join(out)

rooms=''
for r in R:
    paras=''.join(f'<p>{p}</p>' for p in r['text'])
    paras+='<dl class="specs">'+''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a,b in r['specs'])+'</dl>'
    if r['sw']: paras+='<div class="sw" aria-label="Colours used">'+''.join(f'<span style="background:{c}" title="{c}"></span>' for c in r['sw'])+'</div>'
    rooms+=f'''
<section class="room" id="{r["id"]}" data-wall="{r["wall"]}" data-ink="{r["ink"]}" data-sub="{r["sub"]}" data-name="{esc(html.unescape(r["plan"]))}" style="--wall:{r["wall"]};--ink:{r["ink"]};--sub:{r["sub"]}">
  <div class="walltext"><div class="wt-in"><h2>{r["title"]}</h2><p class="credit">{r["credit"]}</p>{paras}</div></div>
  <div class="hang">{rows_html(r)}</div>
</section>'''

tpl=open(OUT+'tools/template.html').read()
out=(tpl.replace('%%PLANBIG%%',plan(True)).replace('%%PLANMINI%%',plan(False)).replace('%%ROOMS%%',rooms)
     .replace('%%E%%',E).replace('%%ENT%%',f'data-wall="{ENT["wall"]}" data-ink="{ENT["ink"]}" data-sub="{ENT["sub"]}" style="--wall:{ENT["wall"]};--ink:{ENT["ink"]};--sub:{ENT["sub"]}"'))
open(OUT+'index.html','w').write(out)
json.dump(R,open(OUT+'tools/rooms.json','w'),indent=0)
print(len(out))
