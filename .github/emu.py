import os,re,subprocess,time,sys,threading
os.environ['HOME']='/tmp/h'; os.makedirs('/tmp/h',exist_ok=True); sys.path.insert(0,'tonal')
import app
def sh(*a): return subprocess.run(['adb','shell',*a],capture_output=True,text=True,errors='replace').stdout
def dump(): sh('uiautomator','dump','/sdcard/u.xml'); return sh('cat','/sdcard/u.xml')
def texts(): return [t for t in re.findall(r'text="([^"]+)"',dump())]
def tap(t,pre=False):
    for _ in range(6):
        m=re.search(r'text="%s%s"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"'%(re.escape(t),'[^"]*' if pre else ''),dump())
        if m: a=list(map(int,m.groups())); sh('input','tap',str((a[0]+a[2])//2),str((a[1]+a[3])//2)); time.sleep(1.5); return True
        time.sleep(1.5)
    print('NEMA',t,flush=True)
def P(*a): print('E>',*a,flush=True)
M='/tmp/m'; app.SETTINGS['music_dir']=M; os.makedirs(M+'/Folk',exist_ok=True)
for i,(e,c) in enumerate((('mp3','libmp3lame'),('opus','libopus'),('flac','flac'),('m4a','aac'))):
    f=f'Halid - Pjesma {i}.{e}'; subprocess.run(['ffmpeg','-y','-v','error','-f','lavfi','-i',f'sine=f={300+i*150}:d=24','-ac','2','-ar','48000','-c:a',c,f'{M}/Folk/{f}'],check=True)
    app.write_index_entry(M+'/Folk',f,{'title':f'Pjesma {i}','artist':'Halid','duration':'0:24','source':f'https://www.youtube.com/watch?v=abcdefghij{i}','added':i})
import shutil; shutil.copy(M+'/Folk/Halid - Pjesma 0.mp3',M+'/Halid - Pjesma 0 kopija.mp3'); app.write_index_entry(M,'Halid - Pjesma 0 kopija.mp3',{'title':'Pjesma 0 (Official Video)','artist':'Halid','duration':'0:25','added':9})
app.probe_seconds=lambda p:24
r=app.share_start('Sve pjesme',[t['file'] for t in app.library()['tracks']],'10.0.2.2'); P('server',r['count'])
subprocess.run(['adb','root'],capture_output=True); time.sleep(4)
sh('settings','put','global','hide_error_dialogs','1'); time.sleep(20)
P(subprocess.run(['adb','install','-g','BashTonal.apk'],capture_output=True,text=True).stdout.split())
sh('logcat','-c')
L="am start -a android.intent.action.VIEW -d '%s'"
P('tudja adresa',sh(L%'bashtonal://prenos?h=8.8.8.8\\&p=5000\\&t=abcdefghijkl')[:0]); time.sleep(10); P(texts()[:6])
sh("am start -a android.intent.action.VIEW -d 'bashtonal://prenos?h=10.0.2.2&p=%d&t=%s'"%(app.SHARE.port,app.SHARE.token)); time.sleep(6); P('PRENOS',texts()[:22])
tap('Prebaci',True); time.sleep(6); P('POSLIJE',texts()[:8]); P(app.share_info()['done'],sh('find /sdcard/Music -type f -size +1k'))
tap('Otvori biblioteku'); P('BIBLIOTEKA',texts())
tap('Pusti sve'); time.sleep(2)
def sess():
    d=sh('dumpsys','media_session'); m=re.search(r'description=([^\n]*)',d); s=re.search(r'state=PlaybackState \{state=(\w+)',d); return (m and m[1][:30]),(s and s[1])
def started(): return len(re.findall(r'com\.basa|u/pid:\d+/\d+ state:started',sh('dumpsys audio | grep "state:started" | grep USAGE_MEDIA')))
P('svira',sess(),started())
seq=[]
t=time.time()
while time.time()-t<30: seq.append((round(time.time()-t,1),sess()[0],started())); time.sleep(.3)
P('PRETAPANJE',seq[::2])
tap('Postavke'); 
for _ in range(6):
    if 'Ekvilajzer i pretapanje' in texts(): break
    sh('input','swipe','500','1500','500','900','300'); time.sleep(1)
tap('Ekvilajzer i pretapanje'); tap('Jači bas'); P('ZVUK',texts()[:30],sess()); time.sleep(3); P('jos svira',sess())
sh('input','keyevent','4'); tap('Biblioteka'); time.sleep(20); P('PAMETNE',[x for x in texts() if '·' in x][:8])
tap('Najslušanije',True); P('NAJ',texts()[:8]); sh('input','keyevent','4'); time.sleep(1)
y=[int(m) for m in re.findall(r'text="Najslušanije[^"]*"[^>]*bounds="\[\d+,(\d+)\]',dump())]; P('y',y)
sh('input','swipe','950',str(y[0]+20),'100',str(y[0]+20),'250'); time.sleep(1); tap('Duple pjesme',True); P('DUPLE',texts()[:9])
m=re.findall(r'content-desc="Obriši"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',dump()); P('kante',m)
for _ in range(2): sh('input','tap',str((int(m[0][0])+int(m[0][2]))//2),str((int(m[0][1])+int(m[0][3]))//2)); time.sleep(1.2); P('brisanje',texts()[:7])
sh('input','keyevent','4'); time.sleep(1); sh('input','swipe','500','1700','500','700','300'); time.sleep(1); tap('Folk'); P('PLAYLISTA',texts()[:8]); sh('input','keyevent','4'); time.sleep(1)
P('widget',sh('dumpsys appwidget | grep -c TonalWidget').strip()); sh('am broadcast -a com.basa.bashtonal.widget.play -n com.basa.bashtonal/.play.TonalWidget'); time.sleep(2); a=sess(); P('w1',sh('am broadcast -a com.basa.bashtonal.widget.next -n com.basa.bashtonal/.play.TonalWidget')[-40:].strip()); time.sleep(2); P('w next',a,sess()); sh('am broadcast -a com.basa.bashtonal.widget.play -n com.basa.bashtonal/.play.TonalWidget'); time.sleep(1); P('w pauza',sess())
sh('am force-stop com.basa.bashtonal'); time.sleep(2); sh('am broadcast -f 32 -a com.basa.bashtonal.widget.play -n com.basa.bashtonal/.play.TonalWidget'); time.sleep(8); P('w iz ugasenog',sess(),re.findall(r'package=(\S+)',sh('dumpsys media_session')),sh('logcat -d | grep -iE "bashtonal|ForegroundService" | tail -12'))
sh("am start -n com.basa.bashtonal/.MainActivity -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'https://www.youtube.com/playlist?list=PLrEnWoR732-BHrPp_Pm8_VleD68f9s14-'"); time.sleep(20); tap('Sačuvaj'); tap('Biblioteka'); time.sleep(1); sh('input','swipe','500','1600','500','700','300'); time.sleep(1); tap('Popular Right Now'); time.sleep(1); sh('input','tap','991','217'); time.sleep(2); P('MENI',texts()[-6:]); tap('Prati playlistu'); time.sleep(2); P('PRATIS',[x for x in texts() if 'Pratiš' in x]); P('posao',sh('dumpsys jobscheduler | grep -c "com.basa.bashtonal/.data.FollowJob"').strip(), sh('cmd jobscheduler run -f com.basa.bashtonal 7').strip()); time.sleep(5)
P('proces',sh('pidof','com.basa.bashtonal').strip()); log=sh('logcat','-d')
P('PADOVI',[l for l in log.splitlines() if 'E AndroidRuntime' in l][:30])
