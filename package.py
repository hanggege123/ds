"""Build a self-contained offline release and an editable source archive."""
from pathlib import Path
import base64, re, zipfile, subprocess, shutil, json
root=Path(__file__).resolve().parent
dist=root/'dist'
def embed(name):
    typ='svg+xml' if name.endswith('.svg') else 'png'
    return 'data:image/'+typ+';base64,'+base64.b64encode((dist/'art'/name).read_bytes()).decode()
bundled=[]
for mod,exports in [
    ('catalog','DURATION,BOSS_AT,STAMP,DASH,foes,waves,weapons,relics,catalog,techniques,mate,evolved,clock,types,category'),
    ('progress','heroes,branches,slots,arsenal,grades,gradeColors,forging,gearLine,items,rareKeys,timedKeys,TRIAL,MERIT,earned,points,unlocked,profile,learn,wear,bonus,mergeGear,settle'),
    ('rules','difficulties,omens,rollOmens,lootTables,quality'),
    ('inventory','PACK_SIZE,initPack,collectGear,inspectPickup,decideGear,manageGear'),
    ('feedback','CHAIN_WINDOW,chainWindow,feats,initFeedback,onSlay,onSeal,onAwakeHit,onDodge'),
    ('traversal','rooftops,roofAt,initTraversal,rise,fall,obstacleHeight,clears,poseIndex'),('district','paintDistrict'),
    ('action','MID_AT,isChief,contains,outline,initAction,strikeRoll,melee,encounters,eliteAttack,resolveMark'),('camera','Camera,placeLabel'),
    ('awakening','AWAKEN_LEVEL,ENERGY,awakenings,beginAwakening,advanceAwakening'),('icons','icon'),('audio','Sound'),('sim','Run,inside,dist,step'),('view','View,ready,portrait,battleArt'),('lobby','lobbyContent'),('praise','Praise,honors,nextGoal'),('packview','pickupView,packView'),('app','')
]:
    code=(dist/'js'/(mod+'.mjs')).read_text(encoding='utf-8')
    code=re.sub('^import .*?;$','',code,flags=re.M).replace('export ','')
    if mod=='view':
        code=code.replace("img.src='art/'+path+'.png'", "img.src=images[path]")
    prefix='const {'+exports+'}=' if exports else ''
    bundled.append(prefix+'(()=>{\n'+code+'\nreturn {'+exports+'};})();\n')
images={n:embed(n+'.png') for n in ['cast','duo','rain','gear','arms','duel','fiends','city','runlu','runshen','runyue','roofart']}
script="'use strict';\nconst images="+json.dumps(images)+";\n"+"""
const offlineCSS=document.createElement('style');
offlineCSS.textContent='.monster{background-image:url('+images.cast+')}';
document.head.appendChild(offlineCSS);
"""+'\n'.join(bundled)
if shutil.which('node'):
    subprocess.run(['node','--check','-'],input=script.encode(),check=True)
css=(dist/'ink.css').read_text(encoding='utf-8')
css=css.replace('url(art/cast.png)','none').replace('url(art/night.png)','none').replace('url(art/stroke.svg)','url('+embed('stroke.svg')+')')
css=css.replace('url(art/medals.png)','url('+embed('medals.png')+')')
css=css.replace('url(art/awake.png)','url('+embed('awake.png')+')')
css+='\n.painting,#title:before{background-image:url('+embed('night.png')+')}'
html=(dist/'index.html').read_text(encoding='utf-8')
html=html.replace('href="art/seal.svg"','href="'+embed('seal.svg')+'"').replace('<link rel="preload" as="image" href="art/night.png">','')
html=html.replace('<link rel="stylesheet" href="ink.css">','<style>'+css+'</style>')
html=html.replace('<script type="module" src="js/app.mjs"></script>','<script>'+script+'</script>')
assert 'type="module"' not in html and "from './" not in script and 'art/' not in re.sub(r'data:image/[a-z+]+;base64,[a-zA-Z0-9+/=]+','',html) and 'src="' not in html and 'https://' not in html
entry=root/'开始巡夜.html'
entry.write_text(html,encoding='utf-8')
paths=[root/'README.md',root/'package.py',dist/'index.html',dist/'ink.css']
for group in [dist/'art',dist/'js',root/'tests']: paths.extend(sorted(group.glob('*.*')))
with zipfile.ZipFile(dist/'Nightward-v0.8.zip','w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for path in paths: z.write(path, 'Nightward/'+path.relative_to(root).as_posix())
