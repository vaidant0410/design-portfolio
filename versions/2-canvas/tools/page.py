import json
world=open('tools/world.html').read()
bbox=json.load(open('tools/bbox.json'))
E='vaidant.tyagi2007@gmail.com'
def fills(*h): return '<div class="fills"><p class="k">Fill</p>'+''.join(f'<button class="fill" type="button" data-hex="{x}"><i style="background:{x}"></i><span>{x}</span><b>100%</b></button>' for x in h)+'</div>'
STOPS=[
 ('all','Vaidant Tyagi',None,'''<h1>Vaidant Tyagi</h1>
<p class="lede">I design for ACM&#8209;VIT, mostly for its events: the site people sign up on, and everything they see about the event on Instagram after that.</p>
<p>I&#8217;m a computer science student at VIT Vellore, looking for a design or product internship. This page is laid out like one of my Figma files. Scroll, and the canvas will move from one project to the next.</p>
<p class="mute">Click any screen to see it bigger.</p>'''),
 ('ig','On Instagram','Reels and posts on the chapter&#8217;s account','''<h2>On ACM&#8209;VIT&#8217;s Instagram</h2>
<p class="meta">Reels and posts on the chapter&#8217;s own account</p>
<p>Before the case studies, here&#8217;s some of my work that actually went out. I made both z0d1ak reels myself, from the first frame to the last.</p>
<p>The posts for LOGS and for Dr. Mehdi Bahrami&#8217;s Distinguished Speaker session went out on the same account.</p>
<p class="links"><a href="https://www.instagram.com/reel/DbtSFvFS3mr/" target="_blank" rel="noopener">Watch the z0d1ak teaser</a><a href="https://www.instagram.com/reel/De9rYEhSb7f/" target="_blank" rel="noopener">Watch the z0d1ak wrap-up</a></p>'''),
 ('c2c','Code2Create',None,'''<h2>Code2Create</h2>
<p class="meta">Hackathon by ACM and ACM&#8209;W at graVITas&#8217;26, 6 to 8 September 2026. I designed the RSVP site and every Instagram post and story.</p>
<p>The whole event lives in one night scene: a cherry tree in full bloom, petals drifting down and paper lanterns hanging in the dark. Even the wordmark joins in, with a blossom for the second &#8220;o&#8221; and a petal for the &#8220;e&#8221;.</p>
<p>I carried that scene from the site where students signed up through every post and story, so wherever someone came across Code2Create, it felt like the same event. The tagline sums it up: &#8220;Don&#8217;t just code for the vibes, Code2Create.&#8221;</p>'''+fills('#000000','#49290D','#6A4359','#B44E75','#E38AAB')),
 ('zod','z0d1ak CTF',None,'''<h2>z0d1ak CTF</h2>
<p class="meta">Capture-the-flag contest at graVITas&#8217;26, set at the bottom of the sea. I designed its Instagram posts and stories.</p>
<p>Every post is built from the same few pieces: the logo, where a turtle and a seahorse stand in for two of the letters, a slab of mossy, sand-coloured stone that holds the message, and sea life drifting through deep blue water.</p>
<p>Since the slab can carry anything, from a headline to a row of sponsor logos to a simple &#8220;Coming soon&#8221;, each new post still feels like part of the same world. The reels you saw earlier come from this campaign too.</p>'''+fills('#002654','#005A7D','#2395C7','#87C9E7','#D6D1C6')),
 ('ocs','OCS, the board',None,'''<h2>OCS 2027&#8209;28</h2>
<p class="meta">Application site for ACM&#8209;VIT&#8217;s next organizing committee, still being built. I designed the home and landing pages.</p>
<p>The home page is a board game. The five domains sit along the top as tiles, events and projects run down the sides, and there are dice and a corner for meets.</p>
<p>When you land on a tile, the board tips into 3D and leans toward it. The tile lights up in its domain&#8217;s colour, and its card comes up beside it.</p>'''),
 ('ocsd','OCS, Design domain',None,'''<h2>OCS, the Design domain</h2>
<p class="meta">The part of the same site where people apply to the design team. I designed the whole domain.</p>
<p>Every domain on the site gets its own game, with its own colours and type, so no two feel alike. For Design I picked tangram, and every page is put together from the same seven pieces.</p>
<p>Applicants arrive at the welcome page, read the story and the instructions, pick their areas of interest, answer a few questions and book an interview, all without leaving that tangram world.</p>'''+fills('#501E20','#FF793E','#F0A3C2','#5AA635','#FFD82E')),
 ('acm','ACM Connect',None,'''<h2>ACM Connect</h2>
<p class="meta">An app that helps chapter members keep up with events, meetings, resources and each other, across 30 screens.</p>
<p>Members sign in with their VIT registration number and reset their password through their VTOP email, so there&#8217;s no new account to remember.</p>
<p>I designed screens all over the app and pitched its look: stone-coloured paper, a classic serif and old engravings of an hourglass, a key, a ticket, a pocket watch and a snow globe, all joined by a dashed line. Members liked it when we tested it, so it stayed.</p>'''+fills('#22201E','#555248','#979488','#C4C4B6','#DDD9C8')),
 ('dsp','DSP 2026',None,'''<h2>DSP 2026</h2>
<p class="meta">ACM Distinguished Speaker session with Dr. Mehdi Bahrami, held online on 30 July 2026. I designed the event site, which stayed live while the event ran.</p>
<p>The session was a one-hour workshop called &#8220;Building Advanced AI Applications and Agents in One Hour&#8221;. The site walked people through the session, the speaker and the event details, all set against a dark wireframe mesh.</p>'''+fills('#000000','#27201C','#334349','#6F8197','#CECFCF')),
 ('logs','LOGS',None,'''<h2>LOGS</h2>
<p class="meta">ACM&#8209;VIT&#8217;s blog series, where chapter members write long pieces that get shared on Instagram and LinkedIn.</p>
<p>The topics wander from Kolmogorov complexity to brain-computer interfaces. Each post puts the article&#8217;s title, author and blog link on the screen of an e-reader, and every one of the six authors got a LinkedIn banner to match.</p>
<p>The e-reader was my idea, and I designed every post and banner in the series.</p>'''+fills('#172119','#414141','#80716A','#B5ADA7','#FFFFFF')),
 ('all','Let&#8217;s talk',None,f'''<h2>Let&#8217;s talk</h2>
<p>That&#8217;s the whole file. I also work in web development, machine learning and hardware, so when I design something, I usually know how it would get built.</p>
<div class="contact"><button class="mail" type="button" id="mail" data-v="{E}"><span>{E}</span><b id="mailTag">Copy</b></button>
<a class="hf" href="https://huggingface.co/Vaidant0410" target="_blank" rel="noopener"><span>Hugging Face</span><b>Vaidant0410</b></a></div>'''),
]
layers=''.join(f'<li><button type="button" data-i="{i}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2v12M11 2v12M2 5h12M2 11h12"/></svg>{lab}</button></li>' for i,(g,lab,_,_) in enumerate(STOPS))
panels=''.join(f'<template id="t{i}">{body}</template>' for i,(g,lab,_,body) in enumerate(STOPS))
stopdata=json.dumps([[g,lab.replace('&#8217;',"'")] for g,lab,_,_ in STOPS])
tpl=open('tools/template.html').read()
out=tpl.replace('%%WORLD%%',world).replace('%%LAYERS%%',layers).replace('%%PANELS%%',panels).replace('%%STOPS%%',stopdata).replace('%%BBOX%%',json.dumps(bbox)).replace('%%N%%',str(len(STOPS)))
open('index.html','w').write(out)
print(len(out))
